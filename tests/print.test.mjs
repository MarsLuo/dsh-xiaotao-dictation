import assert from 'node:assert/strict'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { apply } from '../index.js'
import { exportState, validateImportedState } from '../core.js'
import { DictationStore, UserError } from '../store.js'
import { autoPinyin, checkMeaningZh, checkPinyinOverride, meaningRepeatsWord } from '../prompts.js'
import { buildTranslationInput, parseTranslationResponse } from '../translate.js'

const TZ = 'Asia/Shanghai'
const at = (date = '2026-01-05', time = '19:00:00') => `${date}T${time}+08:00`
let passed = 0
async function run(name, fn) {
  try { await fn(); passed += 1; console.log(`PASS ${name}`) } catch (error) { console.error(`FAIL ${name}`); throw error }
}
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'dictation-print-test-'))

await run('打印提示：带声调拼音、手动校对校验与原词防泄漏', () => {
  assert.equal(autoPinyin('春天'), 'chūn tiān')
  assert.equal(autoPinyin('银行'), 'yín háng')
  assert.equal(autoPinyin('长大了'), 'zhǎng dà le')
  assert.equal(autoPinyin('音乐'), 'yīn yuè')
  assert.equal(autoPinyin(''), '')
  assert.equal(checkPinyinOverride('chūn tiān').ok, true)
  assert.equal(checkPinyinOverride('chūn tiān').value, 'chūn tiān')
  assert.deepEqual(checkPinyinOverride(null), { ok: true, value: null })
  assert.equal(checkPinyinOverride('').ok, false)
  assert.equal(checkPinyinOverride('春天').ok, false)
  assert.equal(checkPinyinOverride('a'.repeat(161)).ok, false)
  assert.equal(checkPinyinOverride('chūn\u0000tiān').ok, false)
  assert.equal(checkMeaningZh('苹果；苹果树', 'apple').ok, true)
  assert.equal(meaningRepeatsWord('一（个）', 'apple'), false)
  assert.equal(meaningRepeatsWord('一个 apple', 'apple'), true)
  assert.equal(meaningRepeatsWord('菠萝 pineapple', 'apple'), false)
  assert.equal(checkMeaningZh('苹果 apple', 'apple').ok, false)
  assert.equal(checkMeaningZh('菠萝（pineapple）', 'apple').ok, false)
  assert.equal(checkMeaningZh('菠萝', 'apple').ok, true)
  assert.equal(checkMeaningZh('', 'apple').ok, false)
})

await run('打印版式：仿宋字体且不加粗', () => {
  const source = fs.readFileSync(new URL('../client.js', import.meta.url), 'utf8')
  const start = source.indexOf('@page { size: A4 portrait')
  const end = source.indexOf('</style>', start)
  assert.ok(start >= 0 && end > start, '未找到打印单样式')
  const css = source.slice(start, end)
  assert.match(css, /font-family:\s*"FangSong", "仿宋", "STFangsong", "FangSong_GB2312", serif/)
  assert.doesNotMatch(css, /Microsoft YaHei|PingFang SC|Noto Sans SC|Songti SC|SimSun|sans-serif/)
  const weights = [...css.matchAll(/font-weight:\s*([^;}\s]+)/g)]
  assert.ok(weights.length > 0, '打印单应明确设置字重')
  assert.ok(weights.every((match) => match[1] === '400'), '打印单所有文字应使用常规字重')
  assert.equal(source.includes('class="sheet-check"'), false, '打印单不应显示作答小方格')
  assert.doesNotMatch(css, /\.sheet-check\b/)
})

await run('打印校对：客户端接口路径不重复拼接 API 前缀', () => {
  const source = fs.readFileSync(new URL('../client.js', import.meta.url), 'utf8')
  assert.match(source, /apiFetch\('\/print\/meanings'/)
  assert.match(source, /apiFetch\('\/print\/prompts'/)
  assert.match(source, /apiFetch\('\/print\/preview'/)
  // apiFetch() already prepends API; a second `${API}` produces a 404.
  assert.doesNotMatch(source, /apiFetch\(\s*`\$\{API\}/)
  // The Electron print dialog cannot show a preview; printing goes through
  // the browser preview endpoint rather than calling window.print() in DSH.
  assert.doesNotMatch(source, /printHtmlDocument|\.print\(\)/)
})

await run('打印提示：保存、恢复自动拼音、持久化且不影响复习计划', () => {
  const dir = tmp()
  const store = new DictationStore({ dataDir: dir, timeZone: TZ, now: () => new Date(at()) })
  store.addEntries('zh', ['春天', '银行'])
  store.addEntries('en', ['apple', 'library'])
  let state = store.publicState()
  const spring = state.subjects.zh.items.find((x) => x.text === '春天')
  const bank = state.subjects.zh.items.find((x) => x.text === '银行')
  const apple = state.subjects.en.items.find((x) => x.text === 'apple')
  const library = state.subjects.en.items.find((x) => x.text === 'library')
  assert.equal(spring.printPinyin, 'chūn tiān')
  assert.equal(spring.printPinyinAuto, 'chūn tiān')
  assert.equal(spring.printPinyinIsCustom, false)
  assert.equal(apple.printMeaning, '')
  assert.equal(apple.printMeaningMissing, true)
  const beforeDays = structuredClone(state.subjects.zh.days)

  // One bad row rejects the whole batch so the preview never half-saves.
  assert.throws(() => store.updatePrintPrompts([
    { subject: 'zh', id: bank.id, field: 'pinyin', value: 'yín háng' },
    { subject: 'zh', id: spring.id, field: 'pinyin', value: '春 chūn tiān' },
  ]), (error) => error instanceof UserError && error.status === 400)
  assert.equal(store.findItem('zh', bank.id).pinyinOverride, undefined)
  assert.throws(() => store.updatePrintPrompts([
    { subject: 'zh', id: bank.id, field: 'pinyin', value: 'yín háng（银行）' },
  ]), (error) => error instanceof UserError && error.status === 400)
  assert.equal(store.findItem('zh', bank.id).pinyinOverride, undefined)

  let updated = store.updatePrintPrompts([
    { subject: 'zh', id: bank.id, field: 'pinyin', value: 'yín háng' },
    { subject: 'en', id: apple.id, field: 'meaning', value: '苹果' },
    { subject: 'en', id: library.id, field: 'meaning', value: '图书馆；藏书' },
  ])
  assert.equal(updated.length, 3)
  state = store.publicState()
  assert.equal(state.subjects.zh.items.find((x) => x.id === bank.id).printPinyinIsCustom, true)
  assert.equal(state.subjects.zh.items.find((x) => x.id === bank.id).printPinyin, 'yín háng')
  assert.equal(state.subjects.en.items.find((x) => x.id === apple.id).printMeaning, '苹果')
  assert.equal(state.subjects.en.items.find((x) => x.id === library.id).printMeaning, '图书馆;藏书')
  assert.deepEqual(state.subjects.zh.days, beforeDays)
  const reloaded = new DictationStore({ dataDir: dir, timeZone: TZ, now: () => new Date(at()) })
  assert.equal(reloaded.publicState().subjects.zh.items.find((x) => x.id === bank.id).printPinyin, 'yín háng')
  assert.equal(reloaded.findItem('en', library.id).meaningZh, '图书馆;藏书')
  // null removes a manual override and goes back to freshly generated pinyin.
  updated = store.updatePrintPrompts([{ subject: 'zh', id: bank.id, field: 'pinyin', value: null }])
  assert.equal(updated.length, 1)
  state = store.publicState()
  assert.equal(state.subjects.zh.items.find((x) => x.id === bank.id).printPinyin, 'yín háng')
  assert.equal(state.subjects.zh.items.find((x) => x.id === bank.id).printPinyinIsCustom, false)
  assert.equal(store.findItem('zh', bank.id).pinyinOverride, undefined)
})

await run('打印提示：只在缺失时填充模型释义并保留人工覆盖', () => {
  const dir = tmp()
  const store = new DictationStore({ dataDir: dir, timeZone: TZ, now: () => new Date(at()) })
  store.addEntries('en', ['apple', 'library'])
  const items = store.publicState().subjects.en.items
  const apple = items.find((x) => x.text === 'apple')
  const library = items.find((x) => x.text === 'library')
  store.updatePrintPrompts([{ subject: 'en', id: apple.id, field: 'meaning', value: '苹果' }])
  const filled = store.fillGeneratedMeanings(new Map([
    [apple.id, '苹果公司'], // Should not overwrite a human proofread value.
    [library.id, '图书馆；藏书'],
    ['not-an-id', '不存在'],
  ]))
  assert.deepEqual(filled, [library.id])
  const after = store.publicState()
  const a = after.subjects.en.items.find((x) => x.id === apple.id)
  const l = after.subjects.en.items.find((x) => x.id === library.id)
  assert.equal(a.printMeaning, '苹果')
  assert.equal(l.printMeaning, '图书馆;藏书')
  assert.equal(l.printMeaningMissing, false)
  // Legacy stored value with Latin letters is ignored when building public state.
  const onDisk = JSON.parse(fs.readFileSync(path.join(dir, 'state.json'), 'utf8'))
  onDisk.subjects.en.items.find((x) => x.id === library.id).meaningZh = 'library'
  fs.writeFileSync(path.join(dir, 'state.json'), JSON.stringify(onDisk))
  const reloaded = new DictationStore({ dataDir: dir, timeZone: TZ, now: () => new Date(at()) })
  assert.equal(reloaded.findItem('en', library.id).meaningZh, undefined)
})

await run('打印提示：备份保留合法校对字段并丢弃泄漏原词的值', () => {
  const dir = tmp()
  const store = new DictationStore({ dataDir: dir, timeZone: TZ, now: () => new Date(at()) })
  store.addEntries('zh', ['春天', '银行'])
  store.addEntries('en', ['apple', 'library'])
  const zh = store.publicState().subjects.zh.items
  const en = store.publicState().subjects.en.items
  const spring = zh.find((x) => x.text === '春天')
  const bank = zh.find((x) => x.text === '银行')
  const apple = en.find((x) => x.text === 'apple')
  const library = en.find((x) => x.text === 'library')
  store.updatePrintPrompts([
    { subject: 'zh', id: bank.id, field: 'pinyin', value: 'yín háng' },
    { subject: 'en', id: apple.id, field: 'meaning', value: '苹果' },
    { subject: 'en', id: library.id, field: 'meaning', value: '图书馆' },
  ])
  const backup = exportState(store.state, TZ)
  const rawSpring = backup.subjects.zh.items.find((x) => x.text === '春天')
  const rawApple = backup.subjects.en.items.find((x) => x.text === 'apple')
  rawSpring.pinyinOverride = '春天 chūn tiān'
  rawApple.meaningZh = 'apple'
  const { state: restored } = validateImportedState(backup, TZ)
  assert.equal(restored.subjects.zh.items.find((x) => x.text === '银行').pinyinOverride, 'yín háng')
  assert.equal(restored.subjects.zh.items.find((x) => x.text === '春天').pinyinOverride, undefined)
  assert.equal(restored.subjects.en.items.find((x) => x.text === 'library').meaningZh, '图书馆')
  assert.equal(restored.subjects.en.items.find((x) => x.text === 'apple').meaningZh, undefined)
  // Existing exported backup fields remain intact.
  assert.equal(backup.subjects.en.items.length, 2)
})

await run('自动释义：解析代码围栏 JSON、忽略非法索引并校验中文', () => {
  const items = [{ id: 'a', text: 'apple' }, { id: 'b', text: 'library' }]
  const reply = '```json\n[{"index":1,"meaning":"苹果"},{"index":2,"meaning":"library"},{"index":9,"meaning":"不存在"}]\n```'
  const parsed = parseTranslationResponse(reply, items)
  assert.deepEqual([...parsed.entries()], [['a', '苹果']])
  assert.equal(buildTranslationInput(items), '1. apple\n2. library')
  assert.equal(parseTranslationResponse('1. 苹果\n2. 图书馆', items).get('b'), '图书馆')
})

// ---------- HTTP / model integration ----------
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dictation-print-api-test-'))
const previous = process.env.DSH_DICTATION_DATA_DIR
process.env.DSH_DICTATION_DATA_DIR = dir
process.env.DSH_DICTATION_TZ = TZ

const model = {
  calls: 0,
  options: null,
  reply: '',
  finish: { kind: 'stop' },
  selection: { provider: 'fake-provider', model: 'fake-chat', reasoningEffort: 'low' },
}
let handler = null
const ctx = {
  effect(fn) { fn() },
  webServer: { register(route) { handler = route.handler } },
  get(key) {
    if (key === 'agentDefaultModel') return { currentSelection: () => model.selection }
    if (key === 'llm') return {
      async *stream(options) {
        model.calls += 1
        model.options = options
        yield { type: 'reasoning-delta', text: '先想一想。' }
        yield { type: 'text-delta', text: model.reply }
        yield { type: 'finish', reason: model.finish }
      },
    }
    return undefined
  },
}
apply(ctx)
assert.equal(typeof handler, 'function')
const server = http.createServer((req, res) => handler(req, res))
let port = 0
for (let attempt = 0; attempt < 10; attempt += 1) {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  port = server.address().port
  // fetch() refuses a few browser-blocked ports (e.g. 6000) that an OS may
  // occasionally hand out for an ephemeral listener.
  if (port !== 6000 && port !== 10080) break
  await new Promise((resolve) => server.close(resolve))
}
const base = `http://127.0.0.1:${port}/api/dictation-review`
async function call(pathname, options = {}) {
  const headers = { ...(options.headers || {}) }
  let body = options.body
  if (body !== undefined && typeof body !== 'string') {
    headers['content-type'] = 'application/json'
    body = JSON.stringify(body)
  }
  const response = await fetch(`${base}${pathname}`, { method: options.method || 'GET', headers, body })
  const text = await response.text()
  let data = null
  try { data = JSON.parse(text) } catch { data = text }
  return { status: response.status, data }
}

try {
  await run('打印提示 API：校对拼音/释义、错误输入和旧标签页保护', async () => {
    let r = await call('/entries', { method: 'POST', body: { subject: 'zh', entries: ['春天'] } })
    assert.equal(r.status, 200)
    r = await call('/entries', { method: 'POST', body: { subject: 'en', entries: ['apple', 'library'] } })
    assert.equal(r.status, 200)
    const zh = (await call('/state')).data.subjects.zh.items[0]
    const en = (await call('/state')).data.subjects.en.items
    const apple = en.find((x) => x.text === 'apple')
    const library = en.find((x) => x.text === 'library')
    assert.equal(zh.printPinyin, 'chūn tiān')
    assert.equal(apple.printMeaningMissing, true)
    r = await call('/print/prompts', { method: 'PATCH', body: { updates: [
      { subject: 'zh', id: zh.id, field: 'pinyin', value: 'chūn tiān' },
      { subject: 'en', id: apple.id, field: 'meaning', value: '苹果' },
    ] } })
    assert.equal(r.status, 200)
    assert.equal(r.data.updated.length, 2)
    assert.equal(r.data.state.subjects.en.items.find((x) => x.id === apple.id).printMeaning, '苹果')
    assert.equal(r.data.state.subjects.zh.items[0].printPinyinIsCustom, true)
    r = await call('/print/prompts', { method: 'PATCH', body: { updates: [
      { subject: 'en', id: library.id, field: 'meaning', value: 'books 图书馆' },
    ] } })
    assert.equal(r.status, 400)
    assert.match(r.data.error, /不能出现英语字母/)
    r = await call('/print/prompts', { method: 'PATCH', body: { updates: [
      { subject: 'en', id: library.id, field: 'pinyin', value: 'x' },
    ] } })
    assert.equal(r.status, 400)
    r = await call('/print/prompts', { headers: { 'x-dictation-child': 'stale-child' }, method: 'PATCH', body: { updates: [] } })
    assert.equal(r.status, 409)
    assert.equal((await call('/print/prompts')).status, 405)
  })

  await run('打印提示 API：默认模型翻译、缺失项返回与已人工校对项不覆盖', async () => {
    const en = (await call('/state')).data.subjects.en.items
    const library = en.find((x) => x.text === 'library')
    model.reply = '```json\n[{"index":1,"meaning":"图书馆；藏书"}]\n```'
    let r = await call('/print/meanings', { method: 'POST', body: { ids: en.map((x) => x.id) } })
    assert.equal(r.status, 200)
    assert.equal(model.calls, 1)
    assert.deepEqual(r.data.updated, [library.id])
    assert.deepEqual(r.data.missing, [])
    assert.equal(r.data.requested, 1)
    assert.equal(r.data.state.subjects.en.items.find((x) => x.id === library.id).printMeaning, '图书馆;藏书')
    assert.equal(r.data.state.subjects.en.items.find((x) => x.text === 'apple').printMeaning, '苹果')
    assert.equal(model.options.provider, 'fake-provider')
    assert.equal(model.options.model, 'fake-chat')
    assert.equal(model.options.reasoningEffort, 'low')
    assert.equal(model.options.temperature, 0)
    assert.equal(model.options.system.includes('JSON'), true)
    assert.equal(model.options.messages[0].content[0].text.includes('library'), true)
    r = await call('/print/meanings', { method: 'POST', body: {} })
    assert.equal(r.status, 200)
    assert.equal(r.data.requested, 0)
    assert.equal(model.calls, 1)
  })

  await run('打印提示 API：模型漏译、非法输出、未完成与缺少默认模型均给出可读错误', async () => {
    let r = await call('/entries', { method: 'POST', body: { subject: 'en', entries: ['orange', 'pear'] } })
    assert.equal(r.status, 200)
    const items = r.data.state.subjects.en.items.filter((x) => x.printMeaningMissing)
    assert.deepEqual(items.map((x) => x.text), ['orange', 'pear'])
    model.reply = '抱歉，我无法完成。'
    r = await call('/print/meanings', { method: 'POST', body: { ids: items.map((x) => x.id) } })
    assert.equal(r.status, 502)
    assert.match(r.data.error, /没有得到可用的中文释义/)
    model.reply = '[{"index":1,"meaning":"橙子"},{"index":2,"meaning":"pear"}]'
    r = await call('/print/meanings', { method: 'POST', body: { ids: items.map((x) => x.id) } })
    assert.equal(r.status, 200)
    assert.deepEqual(r.data.missing, [items[1].id])
    assert.equal(r.data.state.subjects.en.items.find((x) => x.id === items[0].id).printMeaning, '橙子')
    model.reply = '[{"index":1,"meaning":"梨"}]'
    model.finish = { kind: 'max-tokens', failure: { message: 'length' } }
    r = await call('/print/meanings', { method: 'POST', body: { ids: [items[1].id] } })
    assert.equal(r.status, 502)
    assert.match(r.data.error, /被截断/)
    model.finish = { kind: 'stop' }
    const kept = model.selection
    model.selection = null
    r = await call('/print/meanings', { method: 'POST', body: { ids: [items[1].id] } })
    assert.equal(r.status, 502)
    assert.match(r.data.error, /默认模型/)
    model.selection = kept
    // A failure never destroys the last saved state.
    const state = (await call('/state')).data
    assert.equal(state.subjects.en.items.find((x) => x.id === items[1].id).printMeaning, '')
  })
} finally {
  await new Promise((resolve) => server.close(resolve))
  if (previous === undefined) delete process.env.DSH_DICTATION_DATA_DIR
  else process.env.DSH_DICTATION_DATA_DIR = previous
}

console.log(`print tests done (${passed} passed)`)
