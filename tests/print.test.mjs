import assert from 'node:assert/strict'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import vm from 'node:vm'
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

// Run the real browser module just far enough to reach its pure print
// builders and the Page component. A tiny hooks runtime lets us exercise the
// actual print-button wiring without a browser or frontend build step.
function loadClientPrintApi() {
  const source = fs.readFileSync(new URL('../client.js', import.meta.url), 'utf8')
  const marker = "    return {\n      inject: ['slots', 'locale'],"
  assert.equal(source.split(marker).length, 2, '应能在客户端模块末尾注入测试导出')
  const instrumented = source.replace(marker, "    window.__TEST_EXPORTS__ = { buildPrintDocument, ZH, EN, Page, PrintDialog, PLUGIN_VERSION };\n" + marker)
  const requests = []
  const sandbox = {
    window: { __ModuleLoader__: { load(definition) { sandbox.definition = definition } } },
    fetch: async (url, init) => {
      requests.push({ url, init })
      return { ok: true, text: async () => JSON.stringify({ ok: true }) }
    },
  }
  vm.runInNewContext(instrumented, sandbox, { filename: 'client.js' })
  assert.equal(sandbox.definition && sandbox.definition.id, 'dsh-xiaotao-dictation')
  const sameDeps = (previous, next) => Array.isArray(previous) && Array.isArray(next)
    && previous.length === next.length && previous.every((value, index) => Object.is(value, next[index]))
  const hooks = { slots: [], cursor: 0 }
  function slot(kind, initial) {
    const index = hooks.cursor++
    if (!hooks.slots[index]) {
      const value = typeof initial === 'function' ? initial() : initial
      hooks.slots[index] = kind === 'ref' ? { kind, value: { current: value } } : { kind, value }
    }
    assert.equal(hooks.slots[index].kind, kind, '测试运行时的 Hook 顺序发生了变化')
    return hooks.slots[index]
  }
  const fakeReact = new Proxy({
    Fragment: Symbol('Fragment'),
    createElement(type, props, ...children) {
      const value = children.length === 0 ? (props && props.children) : (children.length === 1 ? children[0] : children)
      return {
        type,
        key: props && props.key != null ? props.key : null,
        props: Object.assign({}, props || {}, { children: value }),
      }
    },
    useState(initial) {
      const entry = slot('state', initial)
      return [entry.value, (next) => { entry.value = typeof next === 'function' ? next(entry.value) : next }]
    },
    useRef(initial) { return slot('ref', initial).value },
    useMemo(factory, deps) {
      const entry = slot('memo', null)
      if (!Object.prototype.hasOwnProperty.call(entry, 'value') || !sameDeps(entry.deps, deps)) {
        entry.value = factory()
        entry.deps = deps
      }
      return entry.value
    },
    useCallback(fn, deps) {
      const entry = slot('callback', null)
      if (!Object.prototype.hasOwnProperty.call(entry, 'value') || !sameDeps(entry.deps, deps)) {
        entry.value = fn
        entry.deps = deps
      }
      return entry.value
    },
    useEffect() {},
    useLayoutEffect() {},
  }, {
    get(target, key) { return Object.prototype.hasOwnProperty.call(target, key) ? target[key] : () => null },
  })
  const plugin = sandbox.definition.factory((name) => {
    if (name === 'react') return fakeReact
    throw new Error(`unexpected client require: ${name}`)
  })
  assert.equal(typeof plugin.apply, 'function')
  const exported = sandbox.window.__TEST_EXPORTS__
  assert.equal(typeof exported.buildPrintDocument, 'function')
  assert.equal(typeof exported.Page, 'function')
  assert.ok(exported.ZH && exported.EN)
  return {
    ...exported,
    requests,
    // Mount the real dialog with a fresh hooks runtime. Its button handlers
    // close over these state entries and still call the real save/print path.
    renderDialog(props) {
      const pageSlots = hooks.slots
      hooks.slots = []
      hooks.cursor = 0
      try { return exported.PrintDialog(props) } finally { hooks.slots = pageSlots; hooks.cursor = 0 }
    },
    // Render Page with the same hook slots on every pass. Effects are not
    // needed here: this test covers button -> request -> PrintDialog props.
    renderPage(t, state) {
      const props = { t }
      hooks.cursor = 0
      exported.Page(props)
      const stateSlots = hooks.slots.slice(0, 15)
      assert.ok(stateSlots.every((entry) => entry.kind === 'state'), 'Page 的初始 Hook 布局发生变化')
      stateSlots[0].value = state
      stateSlots[1].value = false
      stateSlots[4].value = state.today
      stateSlots[5].value = state.today.slice(0, 7)
      hooks.cursor = 0
      return exported.Page(props)
    },
    // Render the loading or load-error branches with fresh state. Effects are
    // no-ops in this tiny runtime, so no network request is dispatched.
    renderInitial(t, options = {}) {
      const pageSlots = hooks.slots
      hooks.slots = []
      hooks.cursor = 0
      try {
        exported.Page({ t })
        const stateSlots = hooks.slots.slice(0, 16)
        assert.equal(stateSlots.length, 16)
        assert.ok(stateSlots.every((entry) => entry.kind === 'state'), 'Page 的初始状态 Hook 布局发生变化')
        stateSlots[0].value = null
        stateSlots[1].value = options.loading !== false
        stateSlots[2].value = options.loadError || ''
        hooks.cursor = 0
        return exported.Page({ t })
      } finally {
        hooks.slots = pageSlots
        hooks.cursor = 0
      }
    },
  }
}

function clientTranslator(dict) {
  return (key, vars) => String(dict[key] ?? key).replace(/\{(\w+)\}/g, (match, name) => (
    vars && Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : match
  ))
}

const printApi = loadClientPrintApi()
const clientText = { zh: clientTranslator(printApi.ZH), en: clientTranslator(printApi.EN) }
const printDay = '2026-01-05'
const printState = {
  today: printDay,
  activeChildId: 'child-1',
  children: [{ id: 'child-1', name: '小桃 & <测试>' }],
  subjects: {
    en: {
      items: [
        { id: 'en-1', text: 'apple', printMeaning: '苹果' },
        { id: 'en-2', text: 'Tom & Jerry', printMeaning: '汤姆<与>杰瑞' },
      ],
      days: { [printDay]: { tasks: [{ id: 'en-1' }, { id: 'en-2' }] } },
    },
    zh: {
      items: [
        { id: 'zh-1', text: '春天', printPinyin: 'chūn tiān', printPinyinAuto: 'chūn tiān' },
        { id: 'zh-2', text: '银行', printPinyin: 'yín háng', printPinyinAuto: 'yín háng' },
      ],
      days: { [printDay]: { tasks: [{ id: 'zh-1' }, { id: 'zh-2' }] } },
    },
  },
}
const printBody = (html) => html.slice(html.indexOf('</style>'))

function findElement(node, predicate) {
  if (!node || typeof node !== 'object') return null
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = findElement(child, predicate)
      if (found) return found
    }
    return null
  }
  if (predicate(node)) return node
  return findElement(node.props && node.props.children, predicate)
}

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

await run('打印原文：英文印英文和中文释义，中文印汉字和拼音', () => {
  const { buildPrintDocument } = printApi
  const t = clientText.zh
  const html = buildPrintDocument(t, printState, printDay, undefined, 'original')
  assert.match(html, /<html lang="zh-CN">/)
  assert.ok(html.includes('<main class="sheet sheet-original">'))
  assert.ok(html.includes('<title>听写原文 · 1月5日 · 周一</title>'))
  assert.ok(html.includes('每日听写原文'))
  const body = printBody(html)
  for (const expected of [
    '<span class="sheet-tag is-en">EN</span><span class="sheet-prompt is-original">apple</span>',
    '<span class="sheet-original-label">中文释义</span><span class="sheet-prompt is-meaning">苹果</span>',
    '<span class="sheet-prompt is-original">Tom &amp; Jerry</span>',
    '<span class="sheet-original-label">中文释义</span><span class="sheet-prompt is-meaning">汤姆&lt;与&gt;杰瑞</span>',
    '<span class="sheet-tag is-zh">汉</span><span class="sheet-prompt is-original is-hanzi">春天</span>',
    '<span class="sheet-original-label">拼音</span><span class="sheet-prompt is-pinyin">chūn tiān</span>',
    '<span class="sheet-prompt is-original is-hanzi">银行</span>',
    '<span class="sheet-prompt is-pinyin">yín háng</span>',
    '小桃 &amp; &lt;测试&gt;',
  ]) assert.ok(body.includes(expected), `原文缺少片段：${expected}`)
  assert.ok(body.includes('对照朗读'), '原文应有带读提示')
  assert.equal(body.includes('sheet-line'), false, '原文不应有听写书写横线')
  assert.equal(body.includes('sheet-missing'), false, '提示完整时原文不应有缺项占位')
})

await run('打印原文：使用校对后的拼音和释义，英文界面也能正常输出', () => {
  const { buildPrintDocument } = printApi
  const overrides = new Map([['en:en-1', '苹婆果'], ['zh:zh-2', 'yín xíng']])
  const zhHtml = buildPrintDocument(clientText.zh, printState, printDay, overrides, 'original')
  const zhBody = printBody(zhHtml)
  assert.ok(zhBody.includes('>苹婆果</span>'))
  assert.ok(zhBody.includes('>yín xíng</span>'))
  assert.equal(zhBody.includes('>苹果</span>'), false)
  assert.equal(zhBody.includes('>yín háng</span>'), false)
  // A missing prompt is surfaced instead of silently dropping its pair.
  const missingState = structuredClone(printState)
  missingState.subjects.en.items[0].printMeaning = ''
  const missingBody = printBody(buildPrintDocument(clientText.zh, missingState, printDay, undefined, 'original'))
  assert.ok(missingBody.includes('<span class="sheet-original-label">中文释义</span><span class="sheet-prompt sheet-missing">待填写提示</span>'))

  const enHtml = buildPrintDocument(clientText.en, printState, printDay, undefined, 'original')
  assert.match(enHtml, /<html lang="en">/)
  assert.ok(enHtml.includes('Daily Dictation Originals'))
  assert.ok(enHtml.includes('<title>Dictation originals · Monday, January 5</title>'))
  const enBody = printBody(enHtml)
  assert.ok(enBody.includes('<span class="sheet-original-label">Meaning</span><span class="sheet-prompt is-meaning">苹果</span>'))
  assert.ok(enBody.includes('<span class="sheet-original-label">Pinyin</span><span class="sheet-prompt is-pinyin">chūn tiān</span>'))
  assert.equal(enBody.includes('中文释义'), false)
})

await run('打印听写单：仍只印提示和横线，不显示原词', () => {
  const { buildPrintDocument } = printApi
  const html = buildPrintDocument(clientText.zh, printState, printDay)
  assert.ok(html.includes('<main class="sheet">'))
  const body = printBody(html)
  assert.equal(body.includes('sheet-original'), false)
  for (const hidden of ['>apple<', '>Tom &amp; Jerry<', '>春天<', '>银行<']) {
    assert.equal(body.includes(hidden), false, `听写单不应出现原词：${hidden}`)
  }
  assert.ok(body.includes('<span class="sheet-prompt is-meaning">苹果</span>'))
  assert.ok(body.includes('<span class="sheet-prompt is-pinyin">chūn tiān</span>'))
  assert.equal(body.includes('sheet-line'), true)
})

await run('打印入口：点“打印原文”传给弹窗的是原文，普通打印仍是听写单', () => {
  const t = clientText.zh
  const uiState = structuredClone(printState)
  for (const subject of ['en', 'zh']) {
    uiState.subjects[subject].days[printDay] = {
      wrong: [], tasks: uiState.subjects[subject].days[printDay].tasks.map((task) => ({ ...task, status: 'pending' })),
    }
  }
  const render = () => printApi.renderPage(t, uiState)
  let tree = render()
  let panel = findElement(tree, (node) => node.props && typeof node.props.onPrintOriginal === 'function')
  assert.ok(panel, '日期面板应提供打印原文和打印听写单入口')
  assert.equal(typeof panel.props.onPrint, 'function')
  assert.equal(findElement(tree, (node) => node.type && node.type.name === 'PrintDialog'), null)

  panel.props.onPrintOriginal()
  tree = render()
  let dialog = findElement(tree, (node) => node.type && node.type.name === 'PrintDialog')
  assert.ok(dialog, '点“打印原文”应打开打印弹窗')
  assert.equal(dialog.props.mode, 'original')
  assert.equal(dialog.props.selectedDate, printDay)
  assert.equal(dialog.key, `original:${printDay}`)
  const originalHtml = printApi.buildPrintDocument(t, dialog.props.state, dialog.props.selectedDate, undefined, dialog.props.mode)
  assert.ok(originalHtml.includes('<main class="sheet sheet-original">') && originalHtml.includes('每日听写原文'))
  assert.equal(printBody(originalHtml).includes('sheet-line'), false)

  dialog.props.onClose()
  tree = render()
  assert.equal(findElement(tree, (node) => node.type && node.type.name === 'PrintDialog'), null, '关闭后应清空打印请求')

  panel = findElement(tree, (node) => node.props && typeof node.props.onPrintOriginal === 'function')
  panel.props.onPrint()
  tree = render()
  dialog = findElement(tree, (node) => node.type && node.type.name === 'PrintDialog')
  assert.ok(dialog)
  assert.equal(dialog.props.mode, 'sheet')
  assert.equal(dialog.props.selectedDate, printDay)
  assert.equal(dialog.key, `sheet:${printDay}`)

  // Each paper has its own request state and its own dialog with a literal
  // paper type. Opening the answer key swaps out the sheet dialog entirely;
  // no shared mode value can make the answer key render dictation prompts.
  panel = findElement(tree, (node) => node.props && typeof node.props.onPrintOriginal === 'function')
  panel.props.onPrintOriginal()
  tree = render()
  dialog = findElement(tree, (node) => node.type && node.type.name === 'PrintDialog')
  assert.equal(dialog.props.mode, 'original')
  assert.equal(dialog.props.selectedDate, printDay)
  assert.equal(findElement(tree, (node) => node.type && node.type.name === 'PrintDialog' && node.props.mode === 'sheet'), null)
  const source = fs.readFileSync(new URL('../client.js', import.meta.url), 'utf8')
  assert.equal(source.includes("key: `original:${originalPrintDate}`"), true)
  assert.equal(source.includes("selectedDate: originalPrintDate, t, mode: 'original'"), true)
  assert.equal(source.includes("selectedDate: sheetPrintDate, t, mode: 'sheet'"), true)
})

await run('打印操作：点“保存并打印原文”提交的是原文，普通打印提交的仍是听写单', async () => {
  const t = clientText.zh
  const uiState = structuredClone(printState)
  for (const subject of ['en', 'zh']) {
    uiState.subjects[subject].days[printDay] = {
      wrong: [], tasks: uiState.subjects[subject].days[printDay].tasks.map((task) => ({ ...task, status: 'pending' })),
    }
  }
  let tree = printApi.renderPage(t, uiState)
  let panel = findElement(tree, (node) => node.props && typeof node.props.onPrintOriginal === 'function')
  panel.props.onPrintOriginal()
  let dialog = findElement(printApi.renderPage(t, uiState), (node) => node.type && node.type.name === 'PrintDialog')
  assert.equal(dialog.props.mode, 'original')

  // Regression: handleSave used to pass the boolean `isOriginal` where the
  // document builder expects the string mode, so the printed HTML was a sheet.
  let rendered = printApi.renderDialog(dialog.props)
  let printButton = findElement(rendered, (node) => node.type === 'button' && node.props['data-autofocus'] === 'true')
  assert.ok(printButton, '原文弹窗应提供主打印按钮')
  assert.equal(printButton.props.disabled, false, '提示齐全时原文应可直接打印')
  await printButton.props.onClick()
  assert.equal(printApi.requests.length, 1, '点击打印应提交一次页面')
  let request = printApi.requests[0]
  assert.match(request.url, /\/print\/preview$/)
  assert.equal(request.init.method, 'POST')
  let html = JSON.parse(request.init.body).html
  assert.ok(html.includes('<main class="sheet sheet-original">'), '保存并打印原文应提交原文HTML')
  assert.ok(html.includes('听写原文'))
  assert.equal(printBody(html).includes('sheet-line'), false, '提交的原文不应有听写横线')
  assert.ok(printBody(html).includes('<span class="sheet-prompt is-original">apple</span>'))

  printApi.requests.length = 0
  tree = printApi.renderPage(t, uiState)
  panel = findElement(tree, (node) => node.props && typeof node.props.onPrint === 'function')
  panel.props.onPrint()
  dialog = findElement(printApi.renderPage(t, uiState), (node) => node.type && node.type.name === 'PrintDialog')
  assert.equal(dialog.props.mode, 'sheet')
  rendered = printApi.renderDialog(dialog.props)
  printButton = findElement(rendered, (node) => node.type === 'button' && node.props['data-autofocus'] === 'true')
  assert.ok(printButton, '听写单弹窗应提供主打印按钮')
  assert.equal(printButton.props.disabled, false, '提示齐全时应可直接打印听写单')
  await printButton.props.onClick()
  assert.equal(printApi.requests.length, 1, '普通打印应提交一次页面')
  request = printApi.requests[0]
  html = JSON.parse(request.init.body).html
  assert.ok(html.includes('<main class="sheet">'), '普通打印仍应提交听写单HTML')
  assert.equal(printBody(html).includes('sheet-original'), false)
  assert.equal(printBody(html).includes('sheet-line'), true)
})

await run('打印字号：听写单和原文全部放大，整体提升约两级', () => {
  const { buildPrintDocument } = printApi
  const sheet = buildPrintDocument(clientText.zh, printState, printDay)
  const original = buildPrintDocument(clientText.zh, printState, printDay, undefined, 'original')
  const cssOf = (html) => html.slice(html.indexOf('<style>') + 7, html.indexOf('</style>'))
  const sheetCss = cssOf(sheet)
  const originalCss = cssOf(original)
  assert.equal(sheetCss, originalCss, '两版应共用同一套放大后的字号')
  const sizes = [...sheetCss.matchAll(/font-size:\s*([\d.]+)pt/g)].map((match) => Number(match[1]))
  assert.deepEqual(sizes, [
    14, 28, 11, 30, 17, 10.5, 12, 17, 12, 13, 10.5, 16, 15, 12.5, 9.8, 11,
    11, 16, 12, 16, 16, 12.5,
  ])
  // Same declaration order as before, up to and including .sheet-foot.
  const before = [10.5, 22, 8.2, 23, 13, 8.3, 9, 13, 9, 9.6, 8, 12.2, 11.3, 9.6, 7.3, 8.4]
  const after = sizes.slice(0, before.length)
  for (let index = 0; index < before.length; index += 1) {
    assert.ok(after[index] > before[index], `字号应调大：${before[index]}pt -> ${after[index]}pt`)
  }
  assert.ok(sizes.slice(before.length).every((size) => size >= 11), '原文标签和答案字号也不应小于放大后的正文级别')
})

await run('打印版面：收紧页边距和留白，保留放大字号与作答横线', () => {
  const { buildPrintDocument } = printApi
  const html = buildPrintDocument(clientText.zh, printState, printDay, undefined, 'original')
  const css = html.slice(html.indexOf('<style>') + 7, html.indexOf('</style>'))
  assert.match(css, /@page \{ size: A4 portrait; margin: 8mm 9mm; \}/, '页边距应比旧版 12–13mm 更紧凑')
  assert.match(css, /\.sheet-head \{[^}]*gap: 5mm; padding-bottom: 2\.6mm;/)
  assert.match(css, /\.sheet-tip \{[^}]*margin: 0 0 2\.6mm; padding: 1\.7mm 3mm;[^}]*line-height: 1\.4;/)
  assert.match(css, /\.sheet-grid \{[^}]*column-gap: 4\.2mm; row-gap: \.6mm;/)
  assert.match(css, /\.sheet-item \{[^}]*min-height: 17\.8mm; padding: 1\.15mm 0 1\.35mm;/)
  assert.match(css, /\.sheet-line \{[^}]*height: 6\.5mm; margin-top: \.8mm;/, '留白可以收紧，孩子的作答横线高度不应缩水')
  assert.match(css, /\.sheet-original \.sheet-grid \{[^}]*column-gap: 5mm; row-gap: \.4mm;/)
  assert.match(css, /\.sheet-original \.sheet-item \{[^}]*padding: \.9mm 0;/)
  assert.match(css, /\.sheet-foot \{[^}]*margin-top: 3mm; padding-top: 1\.5mm;/)
  assert.match(css, /html\[lang="en"\] \.sheet-head \{ flex-wrap: wrap; gap: \.2mm 6mm; \}/, '英文标题栏应让日期与标记同行，减少整页浪费')
  assert.match(css, /@media print \{\s*body \{ padding: 0; background: #fff; \}\s*\.sheet \{ max-width: none; padding: 0; \}/)
})

await run('插件版本：标题旁、页脚以及加载和失败页面都显示当前版本号', () => {
  const pkg = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
  const version = pkg.version
  assert.match(version, /^\d+\.\d+\.\d+$/)
  assert.equal(printApi.PLUGIN_VERSION, version, '页面显示的版本必须和 package.json 一致')

  const uiState = structuredClone(printState)
  for (const subject of ['en', 'zh']) {
    uiState.subjects[subject].days[printDay] = {
      wrong: [],
      tasks: uiState.subjects[subject].days[printDay].tasks.map((task) => ({ ...task, status: 'pending' })),
    }
  }
  const expected = {
    zh: { badge: `v${version}`, label: `插件版本 v${version}`, hint: `当前插件版本 v${version}` },
    en: { badge: `v${version}`, label: `Plugin version v${version}`, hint: `Current plugin version: v${version}` },
  }

  for (const lang of ['zh', 'en']) {
    const t = clientText[lang]
    const copy = expected[lang]
    const tree = printApi.renderPage(t, uiState)
    const badge = findElement(tree, (node) => node.props && node.props.className === 'dr-version-badge')
    assert.ok(badge, `${lang} 标题旁应显示版本徽标`)
    assert.equal(badge.props.children, copy.badge)
    assert.ok(String(badge.props['aria-label']).includes(copy.label))
    assert.ok(String(badge.props.title).includes(copy.hint))
    const footer = findElement(tree, (node) => node.props && node.props.className === 'dr-version-foot')
    assert.ok(footer, `${lang} 页脚应显示版本号`)
    assert.equal(footer.props.children, copy.badge)
    assert.ok(String(footer.props.title).includes(copy.hint))

    for (const options of [{ loading: true }, { loading: false, loadError: lang === 'zh' ? '无法连接，请重试' : 'Unable to connect. Try again.' }]) {
      const stateTree = printApi.renderInitial(t, options)
      const stateVersion = findElement(stateTree, (node) => node.props && node.props.className === 'dr-state-version')
      assert.ok(stateVersion, `${lang} 的加载/失败页面也应显示版本号`)
      assert.equal(stateVersion.props.children, copy.label)
    }
  }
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
