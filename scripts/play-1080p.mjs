import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { preview } from 'vite'

const local = process.env.LOCALAPPDATA
const chrome = [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], local]
  .filter(Boolean)
  .map(root => join(root, 'Google', 'Chrome', 'Application', 'chrome.exe'))
  .find(path => existsSync(path))
if (!local || !chrome) throw new Error('The 1080p launcher requires Windows and Google Chrome.')

// A separate profile makes Chrome start a new GPU process even if a regular
// browser window is already using integrated graphics. Keep the origin stable.
const port = 4175
const server = await preview({ preview: { host: '127.0.0.1', port, strictPort: true, open: false } })
try {
  const browser = spawn(chrome, [
    '--user-data-dir=' + join(local, 'Archipelago', 'Chrome'),
    '--force_high_performance_gpu', '--use-angle=d3d11',
    '--no-first-run', '--no-default-browser-check', '--disable-background-mode',
    '--window-size=1920,1080', '--start-fullscreen',
    '--app=http://127.0.0.1:' + port + '/sea/',
  ], { stdio: 'ignore' })
  const [code] = await once(browser, 'exit')
  if (code) process.exitCode = code
} finally {
  await server.close()
}
