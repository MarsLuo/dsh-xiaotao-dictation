import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { DictationStore, UserError } from '../store.js'
import {
  BASE_CHILD_NAME, DictationWorkspace, TEST_CHILD_NAME,
} from '../workspace.js'

const TZ = 'Asia/Shanghai'
const at = (date, time = '19:00:00') => `${date}T${time}+08:00`
let passed = 0
async function run(name, fn) {
  try { await fn(); passed += 1; console.log(`PASS ${name}`) } catch (error) { console.error(`FAIL ${name}`); throw error }
}
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'dictation-workspace-test-'))
const wordTexts = (state, subject) => state.subjects[subject].items.map((item) => item.text).sort()

await run('首次启动：旧单孩子数据复制到第一个孩子，并准备独立测试孩子', () => {
  const dir = tmp()
  const clock = at('2026-02-01')
  const legacy = new DictationStore({ dataDir: dir, timeZone: TZ, now: () => new Date(clock) })
  legacy.addEntries('zh', ['春天'])
  const upload = legacy.saveUpload({
    subject: 'zh', filename: '旧照片.png', mime: 'image/png', dataBase64: Buffer.from('old-photo').toString('base64'),
  })
  const ws = new DictationWorkspace({ dataDir: dir, timeZone: TZ, now: () => new Date(clock) })
  let s = ws.publicState()
  assert.equal(s.activeChildId, 'child-main')
  assert.equal(s.activeChildName, BASE_CHILD_NAME)
  assert.deepEqual(s.children.map((c) => [c.name, c.isTest]), [[BASE_CHILD_NAME, false], [TEST_CHILD_NAME, true]])
  assert.deepEqual(wordTexts(s, 'zh'), ['春天'])
  assert.equal(s.uploads[0].id, upload.id)
  assert.equal(fs.readFileSync(ws.store('child-main').getUpload(upload.id).filePath, 'utf8'), 'old-photo')
  assert.deepEqual(wordTexts(ws.store('child-test').publicState(), 'zh'), [])
  // 原文件只复制不移动，迁移不破坏旧版数据。
  assert.ok(fs.existsSync(path.join(dir, 'state.json')))
  assert.ok(fs.existsSync(path.join(dir, 'uploads', `${upload.id}.png`)))
  assert.ok(fs.existsSync(path.join(dir, 'children', 'child-main', 'state.json')))
  assert.ok(fs.existsSync(path.join(dir, 'workspace.json')))
})

await run('多个孩子：词库、听写记录、设置和照片完全隔离并可持久重载', () => {
  let clock = at('2026-02-01')
  const dir = tmp()
  const ws = new DictationWorkspace({ dataDir: dir, timeZone: TZ, now: () => new Date(clock) })
  const mainId = ws.activeChildId()
  ws.store(mainId).addEntries('en', ['apple'])
  ws.store(mainId).updateSettings({ dailyCap: { en: 5, zh: 8 } })
  const created = ws.createChild('二宝')
  assert.equal(ws.activeChildId(), created.id)
  let s = ws.publicState()
  assert.equal(s.activeChildName, '二宝')
  assert.deepEqual(wordTexts(s, 'en'), [])
  assert.equal(s.settings.dailyCap.en, 20)
  ws.store(created.id).addEntries('en', ['banana'])
  const test = ws.workspace.children.find((c) => c.isTest)
  ws.selectChild(test.id)
  assert.deepEqual(wordTexts(ws.publicState(), 'en'), [])
  ws.store(test.id).addEntries('zh', ['试验'])
  ws.selectChild(mainId)
  s = ws.publicState()
  assert.deepEqual(wordTexts(s, 'en'), ['apple'])
  assert.equal(s.settings.dailyCap.en, 5)
  assert.equal(s.children.find((c) => c.id === created.id).entryCount, 1)
  // 使用独立存储后，按天标记不会影响另一个孩子。
  clock = at('2026-02-02')
  const apple = ws.publicState().subjects.en.items.find((i) => i.text === 'apple')
  ws.store(mainId).markResult('en', apple.id, 'correct')
  ws.selectChild(created.id)
  const banana = ws.publicState().subjects.en.items.find((i) => i.text === 'banana')
  ws.store(created.id).markResult('en', banana.id, 'wrong')
  assert.equal(ws.publicState().subjects.en.items[0].totalCorrect, 0)
  ws.selectChild(mainId)
  assert.equal(ws.publicState().subjects.en.items[0].totalCorrect, 1)
  // 重新构造（相当于重启 DSH）后仍保持激活孩子和各自的数据。
  const again = new DictationWorkspace({ dataDir: dir, timeZone: TZ, now: () => new Date(clock) })
  assert.equal(again.activeChildId(), mainId)
  assert.deepEqual(wordTexts(again.publicState(), 'en'), ['apple'])
  again.selectChild(created.id)
  assert.deepEqual(wordTexts(again.publicState(), 'en'), ['banana'])
  assert.equal(again.publicState().subjects.en.items[0].totalWrong, 2)
  const upload = again.activeStore().saveUpload({
    subject: 'en', filename: '二宝.png', mime: 'image/png', dataBase64: Buffer.from('two').toString('base64'),
  })
  again.selectChild(mainId)
  assert.equal(again.publicState().uploads.length, 0)
  assert.equal(again.activeStore().getUpload(upload.id), null)
})

await run('孩子管理：新建自动切换、重命名、限制重名与最后一个孩子', () => {
  const dir = tmp()
  const clock = at('2026-02-01')
  const ws = new DictationWorkspace({ dataDir: dir, timeZone: TZ, now: () => new Date(clock) })
  const main = ws.activeChildId()
  assert.throws(() => ws.createChild('   '), (e) => e instanceof UserError && /名字/.test(e.message))
  assert.throws(() => ws.createChild('孩子 1'), (e) => e instanceof UserError && e.status === 409)
  assert.throws(() => ws.createChild(' 孩子   1 '), (e) => e instanceof UserError && e.status === 409)
  assert.throws(() => ws.createChild('一二三四五六七八九十一二三四五六七八九十一'), (e) => e instanceof UserError && /20/.test(e.message))
  const second = ws.createChild(' 二宝 ')
  assert.equal(second.name, '二宝')
  assert.equal(ws.activeChildId(), second.id)
  const renamed = ws.renameChild(second.id, '妹妹')
  assert.equal(renamed.name, '妹妹')
  assert.equal(ws.publicState().activeChildName, '妹妹')
  assert.throws(() => ws.renameChild(second.id, BASE_CHILD_NAME), (e) => e instanceof UserError && e.status === 409)
  const test = ws.workspace.children.find((c) => c.isTest)
  assert.throws(() => ws.renameChild(test.id, '新名字'), UserError)
  assert.throws(() => ws.deleteChild(test.id), (e) => e instanceof UserError && /测试孩子/.test(e.message))
  // 删除当前孩子后，自动回到另一个真实孩子，而不是测试孩子。
  assert.equal(ws.deleteChild(second.id).name, '妹妹')
  assert.equal(ws.activeChildId(), main)
  assert.equal(fs.existsSync(ws.childDir(second.id)), false)
  assert.throws(() => ws.deleteChild(main), (e) => e instanceof UserError && /至少/.test(e.message))
  assert.ok(ws.childMeta(main))
})

await run('重置测试孩子：清空其词库、上传和设置，不影响真实孩子', () => {
  let clock = at('2026-02-01')
  const dir = tmp()
  const ws = new DictationWorkspace({ dataDir: dir, timeZone: TZ, now: () => new Date(clock) })
  const main = ws.activeChildId()
  ws.store(main).addEntries('en', ['apple'])
  const test = ws.workspace.children.find((c) => c.isTest)
  ws.selectChild(test.id)
  ws.activeStore().addEntries('zh', ['测试字'])
  ws.activeStore().updateSettings({ dailyCap: { en: 3, zh: 4 } })
  ws.activeStore().saveUpload({
    subject: 'zh', filename: 't.png', mime: 'image/png', dataBase64: Buffer.from('test-photo').toString('base64'),
  })
  assert.equal(ws.publicState().uploads.length, 1)
  assert.throws(() => ws.resetTestChild(main), (e) => e instanceof UserError && /测试孩子/.test(e.message))
  clock = at('2026-02-02')
  ws.resetTestChild(test.id)
  let s = ws.publicState()
  assert.equal(s.activeChildId, test.id)
  assert.deepEqual(wordTexts(s, 'zh'), [])
  assert.equal(s.uploads.length, 0)
  assert.equal(s.settings.dailyCap.en, 20)
  assert.equal(s.subjects.zh.days['2026-02-02']?.wrong.length ?? 0, 0)
  assert.equal(s.subjects.zh.days['2026-02-02']?.tasks.length ?? 0, 0)
  // 真实孩子未受影响，测试孩子目录已重建。
  ws.selectChild(main)
  assert.deepEqual(wordTexts(ws.publicState(), 'en'), ['apple'])
  assert.ok(fs.existsSync(path.join(ws.childDir(test.id), 'state.json')))
})

console.log(`workspace tests done (${passed} passed)`)
