import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import crypto from 'node:crypto'
import { spawn } from 'node:child_process'

const MAX_HTML_BYTES = 2 * 1024 * 1024
const KEEP_FILES = 12
const FILE_PATTERN = /^dictation-\d+-[a-f0-9]+\.html$/

// Electron's native print dialog (used by the DSH desktop shell) cannot draw
// a page preview. A regular browser can. The file opened in that browser gets
// this one small addition; the in-app preview keeps using the untouched HTML.
const AUTO_PRINT_SCRIPT = `<script>
(function () {
  function showPrintPreview() {
    window.focus();
    window.setTimeout(function () { window.print(); }, 450);
  }
  if (document.readyState === 'complete') showPrintPreview();
  else window.addEventListener('load', showPrintPreview, { once: true });
})();
</script>`

export function buildBrowserPrintHtml(html) {
  if (typeof html !== 'string' || !html.trim()) throw new Error('打印页面内容无效。')
  if (Buffer.byteLength(html, 'utf8') > MAX_HTML_BYTES) throw new Error('打印页面内容太大，请减少题目后再试。')
  const lower = html.toLowerCase()
  if (!lower.trimStart().startsWith('<!doctype html>') || !/<html[\s>]/.test(lower)
    || !/<body[\s>]/.test(lower) || !/<\/body>\s*<\/html>\s*$/.test(lower)) {
    throw new Error('打印页面内容无效。')
  }
  if (lower.includes('<script')) throw new Error('打印页面包含不支持的脚本，请刷新页面后重试。')
  const end = lower.lastIndexOf('</body>')
  return `${html.slice(0, end)}${AUTO_PRINT_SCRIPT}\n${html.slice(end)}`
}

export function writePrintPreviewFile(html, options = {}) {
  const prepared = buildBrowserPrintHtml(html)
  const dir = options.dir || process.env.DSH_DICTATION_PRINT_DIR
    || path.join(os.tmpdir(), 'dsh-xiaotao-dictation-print')
  fs.mkdirSync(dir, { recursive: true })
  const name = `dictation-${Date.now()}-${crypto.randomBytes(5).toString('hex')}.html`
  const filePath = path.join(dir, name)
  fs.writeFileSync(filePath, prepared, { encoding: 'utf8', flag: 'wx', mode: 0o600 })
  try {
    // Print sheets contain a child's name and prompts. Keep only the newest
    // few temporary copies rather than leaving old sheets in the temp folder.
    const stale = fs.readdirSync(dir, { withFileTypes: true })
      .filter((entry) => entry.isFile() && FILE_PATTERN.test(entry.name))
      .map((entry) => {
        const fullPath = path.join(dir, entry.name)
        return { fullPath, mtimeMs: fs.statSync(fullPath).mtimeMs }
      })
      .sort((a, b) => b.mtimeMs - a.mtimeMs)
      .slice(options.keepFiles || KEEP_FILES)
    for (const entry of stale) {
      try { fs.unlinkSync(entry.fullPath) } catch { /* another preview may already have cleaned it */ }
    }
  } catch { /* opening the new preview is more important than opportunistic cleanup */ }
  return filePath
}

// Fallback for installations where the DSH desktop-file service is not
// available. It hands the local HTML file to the OS's default browser.
export function openWithDefaultApplication(filePath, options = {}) {
  const platform = options.platform || process.platform
  let command
  let args
  if (platform === 'win32') {
    command = path.join(process.env.SystemRoot || 'C:\\Windows', 'explorer.exe')
    args = [filePath]
  } else if (platform === 'darwin') {
    command = 'open'
    args = [filePath]
  } else {
    command = 'xdg-open'
    args = [filePath]
  }
  const launch = options.spawn || spawn
  return new Promise((resolve, reject) => {
    let settled = false
    let child
    try {
      child = launch(command, args, { detached: true, stdio: 'ignore', windowsHide: true })
    } catch (error) {
      reject(error)
      return
    }
    child.once('error', (error) => {
      if (settled) return
      settled = true
      reject(error)
    })
    child.once('spawn', () => {
      if (settled) return
      settled = true
      child.unref()
      resolve(true)
    })
  })
}
