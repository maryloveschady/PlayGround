import { cp, mkdir, rm } from 'node:fs/promises'
import { resolve } from 'node:path'

const projectDir = resolve(import.meta.dirname)
const outputDir = resolve(projectDir, 'dist')
await rm(outputDir, { recursive: true, force: true })
await mkdir(outputDir, { recursive: true })
await cp(resolve(projectDir, 'index.html'), resolve(outputDir, 'index.html'))
console.log(`Built static app at ${outputDir}`)
