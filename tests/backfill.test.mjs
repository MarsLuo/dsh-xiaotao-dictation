import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { DictationStore, UserError } from '../store.js'
import { addDictationDays, dateInTZ } from '../core.js'

const TZ = 'Asia/Shanghai'
const at = (date, time = '19:00:00') => `${date}T${time}+08:00`
let passed = 0
async function run(name, fn) {
  try { await fn(); passed += 1; console.log(`PASS ${name}`) } catch (error) { console.error(`FAIL ${name}`); throw error }
}
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'dictation-review-test-'))
const clone = (value) => JSON.parse(JSON.stringify(value))

await run('补录昨天答对：日历归到昨天，下一次从今天算，并移出今天逾期任务', () => {
  let clock = at('2026-12-22')
  const dir = tmp()
  const store = new DictationStore({ dataDir: dir, timeZone: TZ, now: () => new Date(clock) })
  const { added: [apple] } = store.addEntries('en', ['apple'])
  // 12-22 录入、12-23 到期漏做；12-24 补录昨天答对，下一次应为 12-24 + 2 天。
  clock = at('2026-12-24')
  let s = store.publicState()
  assert.equal(s.today, '2026-12-24')
  assert.equal(s.yesterday, '2026-12-23')
  let yesterdayTask = s.subjects.en.days[s.yesterday].tasks.find((t) => t.id === apple)
  assert.equal(yesterdayTask.status, 'missed')
  assert.equal(yesterdayTask.canBackfill, true)
  let todayTask = s.subjects.en.days[s.today].tasks.find((t) => t.id === apple)
  assert.equal(todayTask.status, 'pending')
  assert.equal(todayTask.dueKind, 'overdue')

  const result = store.backfillResult('en', apple, 'correct')
  assert.equal(result.event.result, 'correct')
  assert.equal(result.event.date, s.yesterday)
  assert.equal(result.event.via, 'backfill')
  assert.equal(result.event.scheduleFrom, s.today)
  s = store.publicState()
  const item = s.subjects.en.items.find((i) => i.id === apple)
  assert.equal(item.step, 1)
  assert.equal(item.totalCorrect, 1)
  assert.equal(item.nextDue, addDictationDays(s.today, 2))
  assert.equal(item.nextPlannedDate, addDictationDays(s.today, 2))
  const doneYesterday = s.subjects.en.days[s.yesterday].tasks.find((t) => t.id === apple)
  assert.equal(doneYesterday.status, 'correct')
  assert.equal(doneYesterday.canBackfill, undefined)
  // 昨天补对后，今天不再有这条逾期任务。
  assert.equal(s.subjects.en.days[s.today]?.tasks?.some((t) => t.id === apple) ?? false, false)
  assert.equal(s.subjects.en.days[item.nextPlannedDate].tasks.some((t) => t.id === apple), true)
  // 不能重复补录。
  assert.throws(() => store.backfillResult('en', apple, 'correct'),
    (error) => error instanceof UserError && error.status === 409)

  // 再次从磁盘读取，以及备份恢复后，都必须保留“日期属于昨天、排期从今天算”。
  const reloaded = new DictationStore({ dataDir: dir, timeZone: TZ, now: () => new Date(clock) })
  const reloadedItem = reloaded.publicState().subjects.en.items.find((i) => i.id === apple)
  assert.equal(reloadedItem.nextDue, addDictationDays(s.today, 2))
  assert.equal(reloaded.publicState().subjects.en.days[s.yesterday].tasks[0].status, 'correct')

  const restored = new DictationStore({ dataDir: tmp(), timeZone: TZ, now: () => new Date(clock) })
  restored.importBackup(store.exportBackup())
  const restoredItem = restored.publicState().subjects.en.items.find((i) => i.text === 'apple')
  assert.equal(restoredItem.nextDue, addDictationDays(s.today, 2))
  assert.equal(restored.publicState().subjects.en.days[s.yesterday].tasks[0].status, 'correct')
})

await run('补录昨天答错：昨天记为又错，step 清零，下一次从今天次日起', () => {
  let clock = at('2026-12-22')
  const store = new DictationStore({ dataDir: tmp(), timeZone: TZ, now: () => new Date(clock) })
  const { added: [apple] } = store.addEntries('en', ['apple'])
  clock = at('2026-12-24')
  store.backfillResult('en', apple, 'wrong')
  const s = store.publicState()
  const item = s.subjects.en.items.find((i) => i.id === apple)
  assert.equal(item.step, 0)
  assert.equal(item.totalWrong, 2)
  assert.equal(item.nextDue, addDictationDays(s.today, 1))
  assert.equal(item.nextPlannedDate, addDictationDays(s.today, 1))
  const yTask = s.subjects.en.days[s.yesterday].tasks.find((t) => t.id === apple)
  assert.equal(yTask.status, 'wrong')
  assert.equal(s.subjects.en.days[s.today]?.tasks?.some((t) => t.id === apple) ?? false, false)
  const events = item.events.filter((e) => e.via === 'backfill')
  assert.equal(events.length, 1)
  assert.equal(events[0].result, 'wrong')
  assert.equal(item.lastWrongAt, events[0].at)
})

await run('补录资格：只限昨天计划内漏做、未在今天处理；新词与名额外的词都不行', () => {
  let clock = at('2026-12-21')
  const store = new DictationStore({ dataDir: tmp(), timeZone: TZ, now: () => new Date(clock) })
  store.updateSettings({ dailyCap: { en: 1, zh: 30 } })
  const { added: [alpha, beta] } = store.addEntries('en', ['alpha', 'beta'])
  clock = at('2026-12-24')
  let s = store.publicState()
  // 昨天计划里只有按规则排到的那一个；另一个仍在排队，不能借补录插队。
  const plannedId = s.subjects.en.days[s.yesterday].tasks[0].id
  const unplannedId = plannedId === alpha ? beta : alpha
  assert.equal(s.subjects.en.days[s.yesterday].tasks.length, 1)
  assert.equal(s.subjects.en.days[s.yesterday].tasks[0].status, 'missed')
  assert.throws(() => store.backfillResult('en', unplannedId, 'correct'),
    (error) => error instanceof UserError && error.status === 409 && /只能补录昨天/.test(error.message))
  // 今天刚录入的词不在昨天计划里。
  const { added: [fresh] } = store.addEntries('en', ['cherry'])
  assert.throws(() => store.backfillResult('en', fresh, 'correct'),
    (error) => error instanceof UserError && error.status === 409)

  // 今天已经处理过：昨天的漏做标记仍在，但不再允许补录。
  store.markResult('en', plannedId, 'correct')
  s = store.publicState()
  const yesterdayTask = s.subjects.en.days[s.yesterday].tasks.find((t) => t.id === plannedId)
  assert.equal(yesterdayTask.status, 'missed')
  assert.equal(yesterdayTask.canBackfill, undefined)
  assert.throws(() => store.backfillResult('en', plannedId, 'correct'),
    (error) => error instanceof UserError && error.status === 409 && /今天已经有新的听写记录/.test(error.message))
  assert.throws(() => store.backfillResult('en', plannedId, 'maybe'),
    (error) => error instanceof UserError && error.status === 400)
  assert.throws(() => store.backfillResult('art', plannedId, 'correct'),
    (error) => error instanceof UserError && error.status === 400)
})

await run('只有昨天可以补：前天的漏做可以顺延到昨天，上周日的计划不能补', () => {
  let clock = at('2026-12-22')
  const store = new DictationStore({ dataDir: tmp(), timeZone: TZ, now: () => new Date(clock) })
  const { added: [apple] } = store.addEntries('en', ['apple']) // 12-23 到期
  // 12-23 漏做后，12-25 打开：昨天 12-24 已有顺延的逾期任务，可以补 12-24。
  clock = at('2026-12-25')
  let s = store.publicState()
  const yTask = s.subjects.en.days[s.yesterday].tasks.find((t) => t.id === apple)
  assert.equal(yTask.status, 'missed')
  assert.equal(yTask.dueKind, 'overdue')
  store.backfillResult('en', apple, 'correct')
  s = store.publicState()
  const item = s.subjects.en.items.find((i) => i.id === apple)
  assert.equal(item.nextDue, addDictationDays(s.today, 2))

  // 周日不听写：把今天设为周一，昨天周日没有计划。
  const monday = '2026-12-28'
  assert.equal(new Date(`${monday}T12:00:00Z`).getUTCDay(), 1)
  let c2 = at(monday)
  const sundayStore = new DictationStore({ dataDir: tmp(), timeZone: TZ, now: () => new Date(c2) })
  const { added: [flower] } = sundayStore.addEntries('zh', ['春天'])
  const s2 = sundayStore.publicState()
  assert.equal(s2.yesterday, '2026-12-27')
  assert.equal(s2.subjects.zh.days[s2.yesterday], undefined)
  assert.throws(() => sundayStore.backfillResult('zh', flower, 'correct'),
    (error) => error instanceof UserError && error.status === 409)
  // 周日的自动排期仍顺延到周一。
  c2 = at(monday)
  assert.equal(dateInTZ(new Date(c2), TZ), monday)
})

console.log(`backfill tests done (${passed} passed)`)
