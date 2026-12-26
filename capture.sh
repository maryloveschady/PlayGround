#!/usr/bin/env bash
set -euo pipefail
run_timed() { /usr/bin/time -p "$@"; }
run_timed test -n "${CAPTURE_URL:-}"
run_timed test -n "${CAPTURE_DIR:-}"
run_timed test -n "${RUNTIME_DIR:-}"
export CAPTURE_URL CAPTURE_DIR RUNTIME_DIR
run_timed mkdir -p "$CAPTURE_DIR"
run_timed node --input-type=module <<'NODE'
import { createRequire } from 'node:module'
import { mkdir, stat } from 'node:fs/promises'
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { readFile } from 'node:fs/promises'
import { performance } from 'node:perf_hooks'

const projectDir = resolve(dirname(new URL(import.meta.url).pathname))
const outputDir = resolve(process.env.CAPTURE_DIR)
const targetUrl = process.env.CAPTURE_URL
const runtimeDir = process.env.RUNTIME_DIR || join(process.env.HOME, '.local/share/omgithub-playwright')
if (!isAbsolute(process.env.CAPTURE_DIR)) {
  console.error('CAPTURE_DIR must be an absolute directory outside the project source.')
  process.exit(1)
}
const rel = relative(projectDir, outputDir)
if (rel === '' || (!rel.startsWith(`..${sep}`) && rel !== '..')) {
  console.error('CAPTURE_DIR must be outside the project source.')
  process.exit(1)
}

async function timed(label, operation) {
  const start = performance.now()
  try { return await operation() }
  finally { console.log(`${label}: real ${((performance.now() - start) / 1000).toFixed(2)}`) }
}
let browser
let exitCode = 0
try {
  await timed('prepare capture directory', () => mkdir(outputDir, { recursive: true }))
  let chromium
  try {
    const playwrightDir = join(process.env.HOME, '.local/share/omgithub-playwright')
    const require = createRequire(join(playwrightDir, 'package.json'))
    ;({ chromium } = require('playwright'))
  } catch (error) {
    console.error(`Browser automation is unavailable: ${error.message}`)
    process.exitCode = 75
    throw error
  }
  let launchOptions = { headless: true }
  try {
    const config = await readFile(join(process.env.HOME, '.local/share/omgithub-playwright/linux.json'), 'utf8')
    const saved = JSON.parse(config)
    launchOptions = { ...saved.browser.launchOptions, headless: true }
  } catch { /* Use Playwright's installed headless Chromium defaults. */ }
  if (process.platform === 'linux' && launchOptions.headless === false) {
    launchOptions.headless = true
  }
  try {
    browser = await timed('launch browser', () => chromium.launch({ ...launchOptions, timeout: 30000 }))
  } catch (error) {
    console.error(`Temporary browser launch failure: ${error.message}`)
    process.exitCode = 75
    throw error
  }

  for (const view of [
    { name: 'desktop', width: 1440, height: 900, isMobile: false, hasTouch: false },
    { name: 'mobile', width: 390, height: 844, isMobile: true, hasTouch: true }
  ]) {
    let context
    try {
      context = await timed(`${view.name} context`, () => browser.newContext({
        viewport: { width: view.width, height: view.height },
        isMobile: view.isMobile,
        hasTouch: view.hasTouch,
        deviceScaleFactor: 1
      }))
      const page = await context.newPage()
      const pageErrors = []
      page.on('pageerror', error => pageErrors.push(error.message))
      let response
      try {
        response = await timed(`${view.name} navigation`, () => page.goto(targetUrl, { waitUntil: 'load', timeout: 45000 }))
      } catch (error) {
        console.error(`Temporary navigation failure (${view.name}): ${error.message}`)
        process.exitCode = 75
        throw error
      }
      if (!response?.ok()) {
        const status = response?.status()
        console.error(`Preview returned HTTP ${status ?? 'no response'} at ${targetUrl}`)
        process.exitCode = !status || status === 408 || status === 429 || status >= 500 ? 75 : 1
        throw new Error(`Preview navigation failed with status ${status ?? 'unknown'}`)
      }
      try {
        await timed(`${view.name} render readiness`, () => page.waitForFunction(() => {
          const canvas = document.querySelector('canvas')
          const start = document.querySelector('#start')
          return document.readyState === 'complete' && canvas && canvas.width > 0 && canvas.height > 0 && start && getComputedStyle(start).visibility !== 'hidden'
        }, { timeout: 15000 }))
        await page.evaluate(() => document.fonts.ready)
      } catch (error) {
        console.error(`Page loaded but the app did not render (${view.name}): ${error.message}`)
        process.exitCode = 1
        throw error
      }
      await timed(`${view.name} start game`, () => page.locator('#start').click({ timeout: 5000 }))
      await page.waitForTimeout(1300)
      const defects = await page.evaluate(() => {
        const title = document.querySelector('.brand')?.textContent?.trim()
        const start = document.querySelector('#start')
        const message = document.querySelector('#msg')
        const canvas = document.querySelector('canvas')
        return { title, started: message && getComputedStyle(message).display === 'none' && start && getComputedStyle(start).display !== 'grid', canvasRendered: !!canvas && canvas.width >= innerWidth && canvas.height >= innerHeight }
      })
      if (defects.title !== 'DIE//' || !defects.started || !defects.canvasRendered || pageErrors.length) {
        console.error(`Rendering or runtime defect (${view.name}): ${JSON.stringify({ ...defects, pageErrors })}`)
        process.exitCode = 1
        throw new Error(`App failed the ${view.name} render check`)
      }
      await timed(`write ${view.name} screenshot`, () => page.screenshot({ path: join(outputDir, `final-${view.name}.png`), timeout: 30000 }))
      const screenshot = await stat(join(outputDir, `final-${view.name}.png`))
      if (!screenshot.size) throw new Error(`Empty screenshot: final-${view.name}.png`)
      console.log(`Captured ${view.name}: ${screenshot.size} bytes at ${view.width}x${view.height}`)
    } finally {
      if (context) await timed(`close ${view.name} page`, () => context.close())
    }
  }
} catch (error) {
  console.error(error.message)
  exitCode ||= process.exitCode || 1
} finally {
  if (browser) {
    try { await timed('close browser', () => browser.close()) }
    catch (error) { console.error(`Browser cleanup failed: ${error.message}`); exitCode ||= 75 }
  }
}
process.exitCode = exitCode || process.exitCode || 0
NODE
