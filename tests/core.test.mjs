import assert from 'node:assert/strict'
import {
  GAPS, MASTERED_STEP, addDays, addDictationDays, createDefaultState, createItem, dateInTZ, isSunday, itemTags, nextDictationDate, parseEntryText,
  rebuildItemFromEvents, recordCorrect, recordWrong, sanitizeSettings, simulateSubject, validateImportedState,
  validateWordText,
} from '../core.js'
import { candidatesFromOcr, parseOcrStdout } from '../ocr.js'

const TZ = 'Asia/Shanghai'
const at = (date, time = '08:00:00') => new Date(`${date}T${time}+08:00`).toISOString()
const WRONG = 'wrong'
const CORRECT = 'correct'
const clone = (x) => structuredClone(x)

function wrongOn(subject, text, date, time) {
  return createItem(subject, text, at(date, time), TZ)
}

function correctOn(item, date, time) {
  return recordCorrect(item, at(date, time), date, 'review')
}

function run(name, fn) {
  try { fn(); console.log(`PASS ${name}`) } catch (error) { console.error(`FAIL ${name}`); throw error }
}

run('初始错误：从 D0 开始，首次在 D+1 到期，且今天不排入计划', () => {
  const item = wrongOn('en', 'apple', '2026-01-01')
  assert.equal(item.step, 0)
  assert.equal(item.totalWrong, 1)
  assert.equal(item.nextDue, '2026-01-02')
  const days = simulateSubject('en', [item], 20, '2026-01-01', '2026-01-03')
  assert.deepEqual(days['2026-01-01'].tasks, [])
  assert.equal(days['2026-01-01'].wrong.length, 1)
  assert.deepEqual(days['2026-01-02'].tasks.map((t) => [t.id, t.status, t.dueKind]), [[item.id, 'projected', 'scheduled']])
  const onDueDay = simulateSubject('en', [item], 20, '2026-01-02', '2026-01-02')
  assert.deepEqual(onDueDay['2026-01-02'].tasks.map((t) => [t.id, t.status, t.dueKind]), [[item.id, 'pending', 'due']])
})

run('连续答对：1/2/4/7/15 天间隔（遇周日顺延到周一），长期阶段三次 15 天后掌握', () => {
  const item = wrongOn('en', 'apple', '2026-01-01')
  const schedule = [
    ['2026-01-02', '2026-01-05'], // 01-04 是周日，顺延到周一
    ['2026-01-05', '2026-01-09'],
    ['2026-01-09', '2026-01-16'],
    ['2026-01-16', '2026-01-31'],
    ['2026-01-31', '2026-02-16'], // 02-15 是周日
    ['2026-02-16', '2026-03-03'],
    ['2026-03-03', '2026-03-18'],
  ]
  for (const [reviewDate, next] of schedule) {
    const dueToday = simulateSubject('en', [item], 20, reviewDate, reviewDate)[reviewDate]
    assert.ok(dueToday.tasks.some((t) => t.id === item.id && t.status === 'pending'), `应排入 ${reviewDate}`)
    const r = correctOn(item, reviewDate)
    assert.equal(r.changed, true)
    assert.equal(item.status, 'learning')
    assert.equal(item.nextDue, next, `复习日 ${reviewDate} 后的下次到期`)
  }
  correctOn(item, '2026-03-18')
  assert.equal(item.step, MASTERED_STEP)
  assert.equal(item.status, 'mastered')
  assert.equal(item.nextDue, null)
  assert.equal(item.totalCorrect, 8)
  const later = simulateSubject('en', [item], 20, '2026-04-20', '2026-06-01')
  assert.equal(Object.entries(later).filter(([d]) => d >= '2026-04-20').some(([, day]) => day.tasks.some((t) => t.id === item.id)), false)
})

run('答错重置：任何一步答错都回到第 0 步并次日重来', () => {
  const item = wrongOn('zh', '苹果', '2026-01-01')
  correctOn(item, '2026-01-02')
  correctOn(item, '2026-01-05')
  assert.equal(item.nextDue, '2026-01-09')
  const before = item.totalCorrect
  const r = recordWrong(item, at('2026-01-09'), '2026-01-09', 'review-wrong')
  assert.equal(r.changed, true)
  assert.equal(item.step, 0)
  assert.equal(item.totalWrong, 2)
  assert.equal(item.totalCorrect, before)
  assert.equal(item.nextDue, '2026-01-10')
  correctOn(item, '2026-01-10')
  assert.equal(item.nextDue, '2026-01-12')
})

run('每日上限：先到期先排，超出上限顺延；漏做次日仍最优先', () => {
  const a = wrongOn('en', 'alpha', '2026-01-01', '08:00:00')
  const b = wrongOn('en', 'bravo', '2026-01-01', '09:00:00')
  const c = wrongOn('en', 'charlie', '2026-01-01', '10:00:00')
  const days = simulateSubject('en', [a, b, c], 2, '2026-01-02', '2026-01-05')
  assert.equal(days['2026-01-02'].tasks.length, 2)
  assert.deepEqual(days['2026-01-02'].tasks.map((t) => t.id).sort(), [a.id, b.id].sort())
  assert.equal(days['2026-01-02'].tasks.find((t) => t.id === c.id), undefined)
  // 01-02 的 a、b 若当天完成，下一轮本在 01-04，但周日不听写，顺延到 01-05。
  // 被上限挤掉的 c 在 01-03 单独补上，周一与 a、b 一起按到期顺序排。
  assert.deepEqual(days['2026-01-03'].tasks.map((t) => [t.id, t.status]), [[c.id, 'projected']])
  assert.equal(days['2026-01-04']?.tasks?.length ?? 0, 0)
  assert.deepEqual(days['2026-01-05'].tasks.map((t) => t.id).sort(), [a.id, b.id].sort())
})

run('漏做逾期：未完成任务继续保留原到期顺序并优先于新到期', () => {
  const a = wrongOn('zh', '春天', '2026-01-01')
  const b = wrongOn('zh', '花朵', '2026-01-02')
  // a 原定 01-02 漏做；b 原定 01-03 到期。01-03 只做 1 个时应先排 a。
  const days = simulateSubject('zh', [a, b], 1, '2026-01-03', '2026-01-05')
  assert.deepEqual(days['2026-01-03'].tasks.map((t) => t.id), [a.id])
  // 在过去日期 01-02 的视图里 a 被标为 missed。
  const history = simulateSubject('zh', [a, b], 1, '2026-01-03', '2026-01-03')
  assert.equal(history['2026-01-02'].tasks[0].status, 'missed')
  assert.equal(days['2026-01-03'].tasks[0].dueKind, 'overdue')
  // a、c 都在 01-02 到期却漏做，b 今天才到期：上限 2 时先排更早到期的 a、c。
  // 被挤掉的 b 原本会在 01-04 周日补上，现顺延到周一 01-05，并优先于当天到期的词。
  const c = wrongOn('zh', '蜜蜂', '2026-01-01', '10:00:00')
  const backlog = simulateSubject('zh', [a, b, c], 2, '2026-01-03', '2026-01-05')
  assert.deepEqual(backlog['2026-01-03'].tasks.map((t) => t.id).sort(), [a.id, c.id].sort())
  assert.equal(backlog['2026-01-04']?.tasks?.length ?? 0, 0)
  assert.deepEqual(backlog['2026-01-05'].tasks.map((t) => [t.id, t.status]), [[b.id, 'projected'], [a.id, 'projected']])
})

run('周日不听写：周六错误顺延到周一，周日当天不排任务', () => {
  assert.equal(isSunday('2026-01-04'), true)
  assert.equal(isSunday('2026-01-05'), false)
  assert.equal(nextDictationDate('2026-01-04'), '2026-01-05')
  assert.equal(nextDictationDate('2026-01-05'), '2026-01-05')
  assert.equal(addDictationDays('2026-01-03', 1), '2026-01-05')

  // 周六听错，原本周日复习，现在改到周一。
  const saturdayWrong = wrongOn('en', 'apple', '2026-01-03')
  assert.equal(saturdayWrong.nextDue, '2026-01-05')
  const sundayView = simulateSubject('en', [saturdayWrong], 20, '2026-01-04', '2026-01-05')
  assert.equal(sundayView['2026-01-04']?.tasks?.length ?? 0, 0)
  assert.deepEqual(sundayView['2026-01-05'].tasks.map((t) => [t.id, t.status, t.dueKind]), [[saturdayWrong.id, 'projected', 'scheduled']])
  const mondayView = simulateSubject('en', [saturdayWrong], 20, '2026-01-05', '2026-01-05')
  assert.deepEqual(mondayView['2026-01-05'].tasks.map((t) => [t.id, t.status, t.dueKind]), [[saturdayWrong.id, 'pending', 'due']])

  // 周日临时录入的错词也以下一天（周一）为第一次复习日。
  const sundayWrong = wrongOn('en', 'pear', '2026-01-04')
  assert.equal(sundayWrong.nextDue, '2026-01-05')

  // 周六答对后加 2 天原本落在周日，也移到周一。
  const item = wrongOn('en', 'orange', '2026-01-02')
  assert.equal(item.nextDue, '2026-01-03')
  correctOn(item, '2026-01-03')
  assert.equal(item.nextDue, '2026-01-05')
})

run('周日不听写：每日上限不占用周日，未完成项周一优先', () => {
  const a = wrongOn('en', 'alpha', '2026-01-02', '08:00:00')
  const b = wrongOn('en', 'bravo', '2026-01-02', '09:00:00')
  const days = simulateSubject('en', [a, b], 1, '2026-01-03', '2026-01-06')
  assert.equal(days['2026-01-03'].tasks[0].id, a.id)
  assert.equal(days['2026-01-04']?.tasks?.length ?? 0, 0)
  // b 从周六顺延后，周一仍优先于当天到期的 a。
  assert.equal(days['2026-01-05'].tasks[0].id, b.id)
  assert.equal(days['2026-01-06'].tasks[0].id, a.id)
})

run('每日计划固定：当天新答错的词不会挤掉当天既有计划的后续任务', () => {
  const a = wrongOn('en', 'alpha', '2026-01-01', '08:00:00')
  const b = wrongOn('en', 'bravo', '2026-01-01', '09:00:00')
  // 01-02 a 计划内被答错，b 计划内仍存在（status=pending），而 a 的改期只影响 01-03。
  const days = simulateSubject('en', [a, b], 2, '2026-01-02', '2026-01-04')
  assert.equal(days['2026-01-02'].tasks.length, 2)
  const again = clone([a, b])
  again[0].events.push({ id: 'ev-wrong-same-day', at: at('2026-01-02', '20:00:00'), date: '2026-01-02', result: 'wrong', via: 'entry' })
  const after = simulateSubject('en', again, 2, '2026-01-02', '2026-01-04')
  assert.equal(after['2026-01-02'].tasks.length, 2)
  const lastA = after['2026-01-02'].tasks.find((t) => t.id === a.id)
  assert.equal(lastA.status, 'wrong')
  assert.equal(after['2026-01-03'].tasks.some((t) => t.id === a.id), true)
})

run('每日计划固定：30 个已满时，标记答错不会把后面的词补进当天', () => {
  const items = Array.from({ length: 31 }, (_, i) => wrongOn('zh', `词${String(i + 1).padStart(2, '0')}`, '2026-01-01', `08:${String(i).padStart(2, '0')}:00`))
  const before = simulateSubject('zh', items, 30, '2026-01-02', '2026-01-02')['2026-01-02'].tasks
  assert.equal(before.length, 30)
  assert.equal(before.some((t) => t.id === items[30].id), false)

  recordWrong(items[0], at('2026-01-02', '19:00:00'), '2026-01-02', 'review-wrong')
  const after = simulateSubject('zh', items, 30, '2026-01-02', '2026-01-03')
  assert.deepEqual(after['2026-01-02'].tasks.map((t) => t.id), before.map((t) => t.id))
  assert.equal(after['2026-01-02'].tasks.find((t) => t.id === items[0].id).status, 'wrong')
  assert.equal(after['2026-01-02'].tasks.some((t) => t.id === items[30].id), false)
  // 第31个词仍在后续排期中出现，只是不提前占用当天已经排满的30个名额。
  assert.equal(after['2026-01-03'].tasks.some((t) => t.id === items[30].id), true)
})

run('同日重复错误幂等；同日正确后仍可再错（重新开始）', () => {
  const item = wrongOn('en', 'apple', '2026-01-01')
  const r = recordWrong(item, at('2026-01-01', '20:00:00'), '2026-01-01', 'entry')
  assert.equal(r.changed, false)
  assert.equal(item.totalWrong, 1)
  correctOn(item, '2026-01-02', '08:00:00')
  assert.equal(item.step, 1)
  const again = recordWrong(item, at('2026-01-02', '20:00:00'), '2026-01-02', 'review-wrong')
  assert.equal(again.changed, true)
  assert.equal(item.step, 0)
  assert.equal(item.nextDue, '2026-01-03')
  assert.equal(item.totalWrong, 2)
})

run('输入规范化与校验：中英文科目分开、中文不拆词、英文不区分大小写', () => {
  assert.equal(validateWordText('en', 'Apple').normalized, 'apple')
  assert.equal(validateWordText('en', 'ice cream').normalized, 'ice cream')
  assert.equal(validateWordText('zh', ' 春 天 ').normalized, '春天')
  assert.equal(validateWordText('en', '苹果').ok, false)
  assert.equal(validateWordText('zh', 'apple').ok, false)
  assert.equal(validateWordText('zh', '苹果。').ok, true)
  assert.equal(parseEntryText('en', 'apple, banana\norange').join('|'), 'apple, banana|orange')
  assert.deepEqual(parseEntryText('zh', '春天，花朵；春天\n蜜蜂'), ['春天', '花朵', '蜜蜂'])
})

run('英语按 | 或换行分条，句子保留内部空格和标点', () => {
  assert.deepEqual(
    parseEntryText('en', 'I like apples.｜She goes to school by bus.\napple|beautiful|apple'),
    ['I like apples.', 'She goes to school by bus.', 'apple', 'beautiful'],
  )
  assert.deepEqual(parseEntryText('en', 'Hello world'), ['Hello world'])
  assert.deepEqual(parseEntryText('en', '  How are you?  |  |  Fine, thank you!  '), ['How are you?', 'Fine, thank you!'])
  assert.equal(validateWordText('en', 'I like apples.').ok, true)
  assert.deepEqual(parseEntryText('en', '苹果|banana'), ['banana'])
})

run('标签：最近错误（7 天内）与高频错误（累计 ≥2）', () => {
  const item = wrongOn('en', 'apple', '2026-01-01')
  const s = structuredClone({ dailyCap: { en: 20, zh: 30 }, recentDays: 7, highFrequencyThreshold: 2 })
  assert.deepEqual(itemTags(item, '2026-01-07', TZ, s), { recent: true, highFrequency: false })
  assert.deepEqual(itemTags(item, '2026-01-08', TZ, s), { recent: false, highFrequency: false })
  recordWrong(item, at('2026-01-08'), '2026-01-08', 'entry')
  assert.deepEqual(itemTags(item, '2026-01-08', TZ, s), { recent: true, highFrequency: true })
})

run('设置校验边界、时区日期与导入重建', () => {
  const s = sanitizeSettings({ dailyCap: { en: 999, zh: 0 }, recentDays: 0, highFrequencyThreshold: 1, ocrMode: 'bad' })
  assert.deepEqual(s, { dailyCap: { en: 200, zh: 1 }, recentDays: 1, highFrequencyThreshold: 2, ocrMode: 'local' })
  assert.equal(dateInTZ('2026-01-01T15:59:59Z', TZ), '2026-01-01')
  assert.equal(dateInTZ('2026-01-01T16:00:00Z', TZ), '2026-01-02')
  const item = wrongOn('en', 'apple', '2026-01-01')
  const raw = { subjects: { en: { items: [{ ...item, step: 99, totalWrong: 99, events: item.events }] }, zh: { items: [] } }, settings: { dailyCap: { en: 20, zh: 30 } } }
  const imported = validateImportedState(raw, TZ)
  assert.equal(imported.state.subjects.en.items[0].step, 0)
  assert.equal(imported.state.subjects.en.items[0].totalWrong, 1)
  assert.equal(imported.summary.items, 1)
})

run('OCR 候选解析：英文词表逐词、句子保留原文、中文保留连续词块', () => {
  assert.deepEqual(candidatesFromOcr('en', { lines: [{ text: 'Apple banana red apple' }] }), ['Apple', 'banana', 'red'])
  assert.deepEqual(candidatesFromOcr('en', { lines: [
    { text: '1. I like apples.' },
    { text: '2. She goes to school by bus.' },
    { text: '3. Do you like music?' },
    { text: '4. Mr. Li is my teacher.' },
  ] }), ['I like apples.', 'She goes to school by bus.', 'Do you like music?', 'Mr. Li is my teacher.'])
  assert.deepEqual(candidatesFromOcr('en', { lines: [{ text: 'I like apples. She likes bananas.' }] }), ['I like apples.', 'She likes bananas.'])
  assert.deepEqual(candidatesFromOcr('en', { lines: [{ text: 'good morning | How are you?' }] }), ['good morning', 'How are you?'])
  assert.deepEqual(candidatesFromOcr('en', { text: '1. apple\n2. banana' }), ['apple', 'banana'])
  assert.deepEqual(candidatesFromOcr('zh', { lines: [{ words: [{ text: '春天', x: 0, w: 30, h: 20 }, { text: '来了', x: 32, w: 30, h: 20 }, { text: '花朵', x: 120, w: 28, h: 20 }] }] }), ['春天来了', '花朵'])
  assert.deepEqual(candidatesFromOcr('zh', { lines: [{ words: [
    { text: '春', x: 51, w: 70, h: 69 }, { text: '天', x: 123, w: 70, h: 64 },
    { text: '花', x: 267, w: 70, h: 69 }, { text: '朵', x: 339, w: 70, h: 66 },
  ] }] }), ['春天', '花朵'])
  assert.deepEqual(parseOcrStdout('\uFEFFnoise {"ok":true}'), { ok: true })
})

console.log('core tests done')
