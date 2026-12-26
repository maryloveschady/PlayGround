import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { resolve, extname, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const project = resolve(process.env.PROJECT_DIR || fileURLToPath(new URL('.', import.meta.url)))
const directory = resolve(project, 'dist')
const port = Number(process.env.PORT || 3000)
const metadataDir = process.env.OPENCODE_WEB_DIR || '/home/runner/work/_temp/omgithub-web'
const mime = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon'
}

await (await import('node:fs/promises')).mkdir(metadataDir, { recursive: true })
await (await import('node:fs/promises')).writeFile(
  resolve(metadataDir, 'deployment-output.json'),
  JSON.stringify({ project, directory })
)

const server = createServer(async (req, res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname)
    let target = resolve(directory, `.${pathname}`)
    if (target !== directory && !target.startsWith(directory + sep)) {
      res.writeHead(403).end('Forbidden')
      return
    }
    if ((await stat(target)).isDirectory()) target = resolve(target, 'index.html')
    const body = await readFile(target)
    res.writeHead(200, { 'Content-Type': mime[extname(target)] || 'application/octet-stream', 'Cache-Control': 'no-cache' })
    res.end(body)
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Not found')
  }
})

server.listen(port, '0.0.0.0', () => console.log(`Flappy House serving ${directory} on port ${port}`))
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => server.close(() => process.exit(0)))
}
