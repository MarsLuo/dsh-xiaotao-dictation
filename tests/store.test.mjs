import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { DictationStore, UserError } from '../store.js'
import { createItem } from '../core.js'

const TZ = 'Asia/Shanghai'
const at = (date, time = '19:00:00') => `${date}T${time}+08:00`
let passed = 0
async function run(name, fn) {
  try { await fn(); passed += 1; console.log(`PASS ${name}`) } catch (error) { console.error(`FAIL ${name}`); throw error }
}
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'dictation-review-test-'))

await run('添加错词、同日重复、标签与未来计划', () => {
  let clock = at('2026-01-01')
  const dir = tmp()
  const store = new DictationStore({ dataDir: dir, timeZone: TZ, now: () => new Date(clock) })
  const r = store.addEntries('en', ['apple', 'banana'])
  assert.equal(r.added.length, 2)
  assert.equal(r.changed, true)
  const s = store.publicState()
  assert.equal(s.today, '2026-01-01')
  assert.equal(s.subjects.en.items.length, 2)
  for (const item of s.subjects.en.items) {
    assert.deepEqual(item.tags, { recent: true, highFrequency: false })
    assert.equal(item.nextPlannedDate, '2026-01-02')
    assert.equal(item.nextDue, '2026-01-02')
  }
  assert.equal(s.subjects.en.days['2026-01-01'].tasks.length, 0)
  assert.equal(s.subjects.en.days['2026-01-01'].wrong.length, 2)
  assert.equal(s.subjects.en.days['2026-01-02'].tasks.length, 2)
  const apple = s.subjects.en.items.find((i) => i.text === 'apple')
  const again = store.addEntries('en', ['Apple'])
  assert.deepEqual(again.merged, [])
  assert.deepEqual(again.duplicates, [apple.id])
  assert.equal(store.publicState().subjects.en.items.find((i) => i.text === 'apple').totalWrong, 1)
  // 重新载入仍得到同一计划。
  const reloaded = new DictationStore({ dataDir: dir, timeZone: TZ, now: () => new Date(clock) })
  assert.equal(reloaded.publicState().subjects.en.days['2026-01-02'].tasks.length, 2)
})

await run('今日听写：答对按实际日期排下一次；同日禁止重复；答错清零', () => {
  let clock = at('2026-01-01')
  const store = new DictationStore({ dataDir: tmp(), timeZone: TZ, now: () => new Date(clock) })
  store.addEntries('en', ['apple', 'banana'])
  clock = at('2026-01-02')
  let s = store.publicState()
  const apple = s.subjects.en.items.find((i) => i.text === 'apple')
  const banana = s.subjects.en.items.find((i) => i.text === 'banana')
  assert.deepEqual(s.subjects.en.days['2026-01-02'].tasks.map((t) => t.status), ['pending', 'pending'])
  store.markResult('en', apple.id, 'correct')
  s = store.publicState()
  let a = s.subjects.en.items.find((i) => i.id === apple.id)
  assert.equal(a.step, 1)
  assert.equal(a.nextDue, '2026-01-05')
  assert.equal(a.nextPlannedDate, '2026-01-05')
  assert.equal(a.totalCorrect, 1)
  assert.equal(s.subjects.en.days['2026-01-02'].tasks.find((t) => t.id === apple.id).status, 'correct')
  assert.throws(() => store.markResult('en', apple.id, 'wrong'), (error) => error instanceof UserError && error.status === 409)
  store.markResult('en', banana.id, 'wrong')
  s = store.publicState()
  const b = s.subjects.en.items.find((i) => i.id === banana.id)
  assert.equal(b.step, 0)
  assert.equal(b.nextDue, '2026-01-03')
  assert.equal(b.nextPlannedDate, '2026-01-03')
  assert.equal(b.tags.highFrequency, true)
  // 不在今天计划里的词不能直接批改。
  const c = store.addEntries('en', ['cherry']).added[0]
  assert.throws(() => store.markResult('en', c, 'correct'), (error) => error instanceof UserError && error.status === 409)
})

await run('每日听写满30个后，标记答错不会让后面的词补位', () => {
  let clock = at('2026-01-01', '08:00:00')
  const store = new DictationStore({ dataDir: tmp(), timeZone: TZ, now: () => new Date(clock) })
  for (let i = 1; i <= 31; i += 1) {
    clock = at('2026-01-01', `08:${String(i).padStart(2, '0')}:00`)
    store.addEntries('zh', [`词${String(i).padStart(2, '0')}`])
  }
  clock = at('2026-01-02', '19:00:00')
  let s = store.publicState()
  const before = s.subjects.zh.days['2026-01-02'].tasks.map((t) => t.id)
  assert.equal(before.length, 30)
  const target = before[0]
  const extra = s.subjects.zh.items.find((i) => !before.includes(i.id))
  assert.ok(extra)

  store.markResult('zh', target, 'wrong')
  s = store.publicState()
  assert.deepEqual(s.subjects.zh.days['2026-01-02'].tasks.map((t) => t.id), before)
  assert.equal(s.subjects.zh.days['2026-01-02'].tasks.find((t) => t.id === target).status, 'wrong')
  assert.equal(s.subjects.zh.days['2026-01-02'].tasks.some((t) => t.id === extra.id), false)
  assert.equal(s.subjects.zh.items.find((i) => i.id === target).totalWrong, 2)
  assert.equal(s.subjects.zh.items.find((i) => i.id === target).nextDue, '2026-01-03')
})

await run('漏做后在完成日重排：按实际完成日 + 间隔；先逾期再今天', () => {
  let clock = at('2026-01-01')
  const store = new DictationStore({ dataDir: tmp(), timeZone: TZ, now: () => new Date(clock) })
  const { added } = store.addEntries('zh', ['春天', '花朵'])
  const spring = added[0]
  clock = at('2026-01-02')
  store.markResult('zh', spring, 'correct')
  // 下一次本应 01-04，但周日不听写，顺延到 01-05；01-05 没做，01-06 补做。
  clock = at('2026-01-06')
  let s = store.publicState()
  const task = s.subjects.zh.days['2026-01-06'].tasks.find((t) => t.id === spring)
  assert.ok(task)
  assert.equal(task.dueKind, 'overdue')
  assert.equal(task.status, 'pending')
  // 周日没有听写；漏做的 01-05 在日历中留下 missed。
  assert.equal(s.subjects.zh.days['2026-01-04']?.tasks?.length ?? 0, 0)
  assert.equal(s.subjects.zh.days['2026-01-05'].tasks.find((t) => t.id === spring).status, 'missed')
  store.markResult('zh', spring, 'correct')
  s = store.publicState()
  const item = s.subjects.zh.items.find((i) => i.id === spring)
  assert.equal(item.step, 2)
  assert.equal(item.nextDue, '2026-01-10')
  assert.equal(item.nextPlannedDate, '2026-01-10')
})

await run('每科独立上限与设置更新', () => {
  let clock = at('2026-01-01')
  const store = new DictationStore({ dataDir: tmp(), timeZone: TZ, now: () => new Date(clock) })
  store.addEntries('en', ['one', 'two', 'three'])
  store.addEntries('zh', ['春天', '花朵', '蜜蜂'])
  store.updateSettings({ dailyCap: { en: 1, zh: 2 }, recentDays: 30, highFrequencyThreshold: 3 })
  let s = store.publicState()
  assert.equal(s.subjects.en.days['2026-01-02'].tasks.length, 1)
  assert.equal(s.subjects.zh.days['2026-01-02'].tasks.length, 2)
  // 英语被挤掉的两个在后续计划中依次出现，不会丢失。
  const plannedIds = new Set()
  for (const [d, day] of Object.entries(s.subjects.en.days)) {
    if (d >= '2026-01-02') for (const t of day.tasks) if (t.status === 'projected') plannedIds.add(t.id)
  }
  assert.equal(plannedIds.size, 3)
  assert.equal(s.settings.recentDays, 30)
  assert.equal(s.settings.highFrequencyThreshold, 3)
})

await run('照片保存、读取、OCR 路由数据与备份恢复', () => {
  let clock = at('2026-01-01')
  const dirA = tmp(); const dirB = tmp()
  const store = new DictationStore({ dataDir: dirA, timeZone: TZ, now: () => new Date(clock) })
  store.addEntries('en', ['apple'])
  const bytes = Buffer.from('tiny-png-test-bytes')
  const meta = store.saveUpload({ subject: 'en', filename: '错题 截图.png', mime: 'image/png', dataBase64: bytes.toString('base64') })
  assert.equal(meta.subject, 'en')
  const upload = store.getUpload(meta.id)
  assert.ok(upload && fs.existsSync(upload.filePath))
  assert.deepEqual(fs.readFileSync(upload.filePath), bytes)
  let s = store.publicState()
  assert.equal(s.uploads.length, 1)
  assert.equal(s.uploads[0].url, `/api/dictation-review/uploads/${meta.id}/file`)
  assert.throws(() => store.saveUpload({ subject: 'en', filename: 'x.txt', mime: 'text/plain', dataBase64: 'aGk=' }), UserError)
  const backup = store.exportBackup()
  assert.equal(backup.uploads.length, 1)
  assert.equal(backup.uploads[0].dataBase64, bytes.toString('base64'))
  assert.equal(backup.settings.onlineApiKey, undefined)
  const other = new DictationStore({ dataDir: dirB, timeZone: TZ, now: () => new Date(clock) })
  other.addEntries('zh', ['原来的词'])
  const summary = other.importBackup(backup)
  assert.equal(summary.items, 1)
  assert.equal(summary.uploads, 1)
  const imported = other.publicState()
  assert.deepEqual(imported.subjects.zh.items, [])
  assert.equal(imported.subjects.en.items[0].text, 'apple')
  assert.equal(imported.uploads.length, 1)
  const restoredUpload = other.getUpload(imported.uploads[0].id)
  assert.ok(restoredUpload && fs.existsSync(restoredUpload.filePath))
  assert.deepEqual(fs.readFileSync(restoredUpload.filePath), bytes)
  other.removeUpload(restoredUpload.id)
  assert.equal(other.publicState().uploads.length, 0)
  assert.equal(fs.existsSync(restoredUpload.filePath), false)
  // 导入的日历预览仍然正确。
  assert.equal(other.publicState().subjects.en.days['2026-01-02'].tasks.length, 1)
})

await run('本地日期时区：UTC 16:30 属于上海次日', () => {
  assert.equal(new Date('2026-01-01T16:30:00Z').toISOString(), '2026-01-01T16:30:00.000Z')
  let clock = '2026-01-01T16:30:00Z'
  const store = new DictationStore({ dataDir: tmp(), timeZone: TZ, now: () => new Date(clock) })
  store.addEntries('en', ['day'])
  const s = store.publicState()
  assert.equal(s.today, '2026-01-02')
  assert.equal(s.subjects.en.items[0].nextDue, '2026-01-03')
  assert.equal(s.subjects.en.days['2026-01-02'].wrong.length, 1)
})

await run('周日不听写：周六错词周一到期，周日不可批改，周一正常听写', () => {
  let clock = at('2026-01-03')
  const store = new DictationStore({ dataDir: tmp(), timeZone: TZ, now: () => new Date(clock) })
  const id = store.addEntries('en', ['sunday']).added[0]
  let s = store.publicState()
  assert.equal(s.subjects.en.items[0].nextDue, '2026-01-05')
  assert.equal(s.subjects.en.items[0].nextPlannedDate, '2026-01-05')
  assert.equal(s.subjects.en.days['2026-01-04']?.tasks?.length ?? 0, 0)
  clock = at('2026-01-04')
  s = store.publicState()
  assert.equal(s.today, '2026-01-04')
  assert.equal(s.subjects.en.days['2026-01-04']?.tasks?.length ?? 0, 0)
  assert.throws(() => store.markResult('en', id, 'correct'), (error) => error instanceof UserError && error.status === 409)
  clock = at('2026-01-05')
  s = store.publicState()
  assert.deepEqual(s.subjects.en.days['2026-01-05'].tasks.map((t) => [t.id, t.status, t.dueKind]), [[id, 'pending', 'due']])
  store.markResult('en', id, 'correct')
  s = store.publicState()
  assert.equal(s.subjects.en.items[0].nextDue, '2026-01-07')
  assert.equal(s.subjects.en.items[0].nextPlannedDate, '2026-01-07')
})

await run('旧数据兼容：载入时把旧的周日到期日顺延到周一', () => {
  const dir = tmp()
  const legacy = createItem('en', 'apple', at('2026-01-03'), TZ)
  legacy.nextDue = '2026-01-04' // 模拟旧版本保存的周日到期日
  const raw = {
    version: 1, createdAt: legacy.createdAt, updatedAt: legacy.updatedAt,
    settings: { dailyCap: { en: 20, zh: 30 }, recentDays: 7, highFrequencyThreshold: 2, ocrMode: 'local' },
    subjects: { en: { items: [legacy] }, zh: { items: [] } }, uploads: [],
  }
  fs.writeFileSync(path.join(dir, 'state.json'), JSON.stringify(raw), 'utf8')
  const store = new DictationStore({ dataDir: dir, timeZone: TZ, now: () => new Date(at('2026-01-04')) })
  const s = store.publicState()
  assert.equal(s.subjects.en.items[0].nextDue, '2026-01-05')
  assert.equal(s.subjects.en.items[0].nextPlannedDate, '2026-01-05')
  assert.equal(s.subjects.en.days['2026-01-04']?.tasks?.length ?? 0, 0)
})

await run('英语句子作为整条错词保存并独立排期', () => {
  const store = new DictationStore({ dataDir: tmp(), timeZone: TZ, now: () => new Date(at('2026-01-01')) })
  const r = store.addEntries('en', ['I like apples.', 'She goes to school by bus.', 'i like apples.'])
  assert.equal(r.added.length, 2)
  assert.equal(r.duplicates.length, 1)
  const s = store.publicState()
  assert.deepEqual(s.subjects.en.items.map((item) => item.text), ['I like apples.', 'She goes to school by bus.'])
  assert.equal(s.subjects.en.days['2026-01-02'].tasks.length, 2)
  assert.equal(s.subjects.en.items[0].nextDue, '2026-01-02')
})

await run('删除今日新录入：词条、今日错词记录和未来复习计划一起移除', () => {
  const clock = at('2026-01-01')
  const dir = tmp()
  const store = new DictationStore({ dataDir: dir, timeZone: TZ, now: () => new Date(clock) })
  const { added } = store.addEntries('zh', ['春天', '花朵'])
  const bytes = Buffer.from('photo-of-the-entry')
  const upload = store.saveUpload({
    subject: 'zh', filename: '听写照片.png', mime: 'image/png', dataBase64: bytes.toString('base64'),
  })
  const extra = store.addEntries('zh', ['蜜蜂'], { via: 'photo', uploadId: upload.id }).added[0]
  let s = store.publicState()
  assert.equal(s.subjects.zh.days['2026-01-01'].wrong.length, 3)
  assert.equal(s.subjects.zh.days['2026-01-02'].tasks.length, 3)

  const removed = store.deleteTodayEntry('zh', added[1])
  assert.deepEqual(removed, { id: added[1], subject: 'zh', text: '花朵' })
  s = store.publicState()
  assert.deepEqual(s.subjects.zh.items.map((item) => item.text), ['春天', '蜜蜂'])
  assert.deepEqual(s.subjects.zh.days['2026-01-01'].wrong.map((event) => event.id).sort(), [added[0], extra].sort())
  assert.deepEqual(s.subjects.zh.days['2026-01-02'].tasks.map((task) => task.id).sort(), [added[0], extra].sort())
  assert.equal(s.subjects.zh.items.some((item) => item.id === added[1]), false)
  assert.equal(s.uploads.length, 1)
  assert.equal(store.getUpload(upload.id).filePath && fs.existsSync(store.getUpload(upload.id).filePath), true)
  assert.throws(() => store.deleteTodayEntry('zh', added[1]), (error) => error instanceof UserError && error.status === 404)

  // 删除已落盘，重新载入不会把词或计划带回来，原照片仍在。
  const reloaded = new DictationStore({ dataDir: dir, timeZone: TZ, now: () => new Date(clock) })
  assert.deepEqual(reloaded.publicState().subjects.zh.items.map((item) => item.text), ['春天', '蜜蜂'])
  assert.equal(reloaded.getUpload(upload.id) !== null, true)
  // 同一词条仍被相册照片记录引用，但删除词条不会移除照片。
  assert.equal(reloaded.deleteTodayEntry('zh', extra).id, extra)
  assert.equal(reloaded.publicState().uploads.length, 1)
})

await run('删除期限仅限当天：跨天或旧词今天重录都不允许删除', () => {
  let clock = at('2026-01-01')
  const store = new DictationStore({ dataDir: tmp(), timeZone: TZ, now: () => new Date(clock) })
  const apple = store.addEntries('en', ['apple']).added[0]
  const banana = store.addEntries('en', ['banana']).added[0]

  clock = at('2026-01-02')
  assert.throws(
    () => store.deleteTodayEntry('en', apple),
    (error) => error instanceof UserError && error.status === 409 && /只能删除今天新录入/.test(error.message),
  )
  // 旧词今天再次答错，只新增一条事件，不能整词删除而抹掉历史。
  store.markResult('en', apple, 'wrong')
  assert.equal(store.publicState().subjects.en.items.find((item) => item.id === apple).events.length, 2)
  assert.throws(() => store.deleteTodayEntry('en', apple), (error) => error instanceof UserError && error.status === 409)
  // banana 创建于昨天，即使今天没有新事件，也过了可删除的日期。
  assert.throws(() => store.deleteTodayEntry('en', banana), (error) => error instanceof UserError && error.status === 409)

  const cherry = store.addEntries('en', ['cherry']).added[0]
  assert.equal(store.deleteTodayEntry('en', cherry).id, cherry)
  assert.equal(store.publicState().subjects.en.items.some((item) => item.id === cherry), false)
  // 保留旧词与它的两条历史事件。
  assert.equal(store.publicState().subjects.en.items.find((item) => item.id === apple).events.length, 2)
  assert.throws(() => store.deleteTodayEntry('fr', apple), (error) => error instanceof UserError && error.status === 400)
  assert.throws(() => store.deleteTodayEntry('en', 'no-such-id'), (error) => error instanceof UserError && error.status === 404)
})

console.log(`store tests done (${passed} passed)`)
