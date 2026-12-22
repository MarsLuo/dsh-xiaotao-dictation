import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { EventEmitter } from 'node:events'
import { buildBrowserPrintHtml, writePrintPreviewFile, openWithDefaultApplication } from '../print-preview.js'

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'dictation-preview-test-'))
const html = '<!DOCTYPE html>\n<html><head><meta charset="utf-8"><title>听写单</title></head><body><main>课堂练习</main></body></html>'

let passed = 0
async function run(name, fn) {
  try { await fn(); passed += 1; console.log(`PASS ${name}`) } catch (error) { console.error(`FAIL ${name}`); throw error }
}

await run('浏览器打印页：在结束标签前注入自动打开预览的脚本', () => {
  const result = buildBrowserPrintHtml(html)
  assert.ok(result.startsWith('<!DOCTYPE html>'))
  assert.ok(result.includes('<main>课堂练习</main>'))
  assert.equal((result.match(/<script>/g) || []).length, 1)
  assert.match(result, /window\.print\(\)/)
  assert.ok(result.indexOf('window.print()') < result.indexOf('</script>'))
  assert.ok(result.lastIndexOf('</body>') < result.lastIndexOf('</html>'))
  assert.match(result, /<\/script>\n<\/body>/)
  assert.equal(html.includes('<script>'), false, '原始站内预览 HTML 不应被修改')
})

await run('浏览器打印页：拒绝空内容、截断页面和已有脚本', () => {
  assert.throws(() => buildBrowserPrintHtml(''), /打印页面内容无效/)
  assert.throws(() => buildBrowserPrintHtml('<html><body>x</body></html>'), /打印页面内容无效/)
  assert.throws(() => buildBrowserPrintHtml(html.replace('</body></html>', '')), /打印页面内容无效/)
  assert.throws(() => buildBrowserPrintHtml(html.replace('<main>', '<script>alert(1)</script><main>')), /不支持的脚本/)
})

await run('浏览器打印页：写入独立临时文件并只保留最新 12 份', () => {
  const dir = tmp()
  const first = writePrintPreviewFile(html, { dir })
  assert.match(path.basename(first), /^dictation-\d+-[a-f0-9]{10}\.html$/)
  assert.match(fs.readFileSync(first, 'utf8'), /window\.print\(\)/)
  const oldFiles = []
  for (let i = 0; i < 14; i += 1) {
    const file = path.join(dir, `dictation-${1000 + i}-${'a'.repeat(10)}.html`)
    fs.writeFileSync(file, `<!DOCTYPE html><html><body>old ${i}</body></html>`)
    const when = new Date(Date.now() - 60000 + i * 1000)
    fs.utimesSync(file, when, when)
    oldFiles.push(file)
  }
  const latest = writePrintPreviewFile(html, { dir })
  assert.notEqual(latest, first)
  const left = fs.readdirSync(dir).filter((name) => name.endsWith('.html')).sort()
  assert.equal(left.length, 12)
  assert.equal(left.includes(path.basename(oldFiles[0])), false)
  assert.equal(left.includes(path.basename(oldFiles[3])), false)
  assert.equal(left.includes(path.basename(oldFiles[4])), true)
  assert.equal(left.includes(path.basename(oldFiles[13])), true)
  assert.equal(left.includes(path.basename(first)), true)
  assert.equal(left.includes(path.basename(latest)), true)
  fs.rmSync(dir, { recursive: true, force: true })
})

await run('浏览器打印页：系统默认打开方式传递本地文件路径', async () => {
  const calls = []
  const spawn = (command, args, opts) => {
    const child = new EventEmitter()
    child.unref = () => { calls.push({ command, args, opts, unref: true }) }
    collect = { child, command, args, opts }
    queueMicrotask(() => child.emit('spawn'))
    return child
  }
  let collect
  await openWithDefaultApplication('C:\\Temp\\听写单.html', { platform: 'win32', spawn })
  assert.match(calls[0].command, /explorer\.exe$/i)
  assert.deepEqual(calls[0].args, ['C:\\Temp\\听写单.html'])
  assert.equal(calls[0].opts.detached, true)
  assert.equal(calls[0].unref, true)
  assert.equal(collect.child.listenerCount('error') > 0, true)
})

console.log(`print preview tests done (${passed} passed)`)
