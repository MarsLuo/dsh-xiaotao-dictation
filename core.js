import { randomUUID } from 'node:crypto'
import { normalizeMeaningZh, normalizePinyinOverride } from './prompts.js'

/**
 * Pure scheduling and state-transition logic for the dictation review plugin.
 * The scheduling rule is intentionally kept independent from HTTP and from the
 * browser so it can be unit tested with fixed dates.
 */

export const SUBJECTS = ['en', 'zh']
export const SUBJECT_LABELS = { en: '英语词句', zh: '汉语生字词' }

// gaps[n] is the interval (in days) after the n-th correct review since the
// most recent mistake. Step 0 is the wrong dictation itself, whose next review
// is one day later. Steps 1..3 are the 2/4/7-day reviews. Step 4 is the
// 15-day review after which the next interval remains 15 days. The first
// successful 15-day check at step 5 is not counted toward mastery; the
// following three successful checks (new steps 6, 7, 8) are the "three in a
// row" that mark the word as mastered.
export const GAPS = [1, 2, 4, 7, 15, 15, 15, 15, 15]
export const MASTERED_STEP = 8

export const DEFAULT_SETTINGS = {
  dailyCap: { en: 20, zh: 30 },
  recentDays: 7,
  highFrequencyThreshold: 2,
  ocrMode: 'local', // 'local' | 'local+online'
}

export function createDefaultState() {
  return {
    version: 1,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    settings: structuredClone(DEFAULT_SETTINGS),
    subjects: {
      en: { items: [] },
      zh: { items: [] },
    },
    uploads: [],
  }
}

export function addDays(date, days) {
  const [y, m, d] = date.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d + days))
  return dt.toISOString().slice(0, 10)
}

/** Whether a calendar date (YYYY-MM-DD) is Sunday in the user's local calendar. */
export function isSunday(date) {
  return new Date(`${date}T00:00:00Z`).getUTCDay() === 0
}

/**
 * Sunday is a rest day. A date that would fall on Sunday moves forward one day
 * to Monday; Monday is never shifted, so the review interval only changes by
 * the single rest day and never skips a second day.
 */
export function nextDictationDate(date) {
  return isSunday(date) ? addDays(date, 1) : date
}

/** Add a review interval, then move the result off Sunday when necessary. */
export function addDictationDays(date, days) {
  return nextDictationDate(addDays(date, days))
}

export function diffDays(from, to) {
  const a = Date.parse(`${from}T00:00:00Z`)
  const b = Date.parse(`${to}T00:00:00Z`)
  return Math.round((b - a) / 86400000)
}

export function dateInTZ(input, timeZone) {
  const d = input instanceof Date ? input : new Date(input)
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timeZone || 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(d)
  const pick = (type) => parts.find((p) => p.type === type)?.value
  return `${pick('year')}-${pick('month')}-${pick('day')}`
}

export function timeInTZ(input, timeZone) {
  const d = input instanceof Date ? input : new Date(input)
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: timeZone || 'Asia/Shanghai',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(d)
}

export function displayNow(date, timeZone) {
  const d = date instanceof Date ? date : new Date(date)
  return `${dateInTZ(d, timeZone)} ${timeInTZ(d, timeZone)}`
}

export function normalizeText(subject, text) {
  const cleaned = String(text ?? '')
    .normalize('NFKC')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  return subject === 'en' ? cleaned.toLowerCase() : cleaned.replace(/\s+/g, '').toLowerCase()
}

export function cleanDisplayText(text) {
  return String(text ?? '')
    .normalize('NFKC')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

export function validateWordText(subject, text) {
  const display = cleanDisplayText(text)
  if (!display) return { ok: false, message: '内容不能为空' }
  if ([...display].length > 80) return { ok: false, message: '单条内容不能超过 80 个字符' }
  if (/[\u0000-\u001F\u007F]/.test(display)) return { ok: false, message: '内容包含不可见控制字符' }
  if (subject === 'en' && !/[A-Za-z]/.test(display)) return { ok: false, message: '英语词句需包含英文字母' }
  if (subject === 'zh' && !/\p{Script=Han}/u.test(display)) return { ok: false, message: '汉语生字词需包含汉字' }
  return { ok: true, text: display, normalized: normalizeText(subject, display) }
}

export function sanitizeSettings(input, base = structuredClone(DEFAULT_SETTINGS)) {
  const next = structuredClone(base)
  if (!input || typeof input !== 'object') return next
  const clampInt = (v, lo, hi, fallback) => {
    const n = Number(v)
    return Number.isFinite(n) ? Math.max(lo, Math.min(hi, Math.round(n))) : fallback
  }
  if (input.dailyCap && typeof input.dailyCap === 'object') {
    next.dailyCap.en = clampInt(input.dailyCap.en, 1, 200, next.dailyCap.en)
    next.dailyCap.zh = clampInt(input.dailyCap.zh, 1, 200, next.dailyCap.zh)
  }
  next.recentDays = clampInt(input.recentDays, 1, 30, next.recentDays)
  next.highFrequencyThreshold = clampInt(input.highFrequencyThreshold, 2, 20, next.highFrequencyThreshold)
  if (input.ocrMode === 'local' || input.ocrMode === 'local+online') next.ocrMode = input.ocrMode
  return next
}

function makeEvent(at, date, result, via, extra = {}) {
  return {
    id: randomUUID(),
    at,
    date,
    result,
    via: via || 'entry',
    ...(extra.uploadId ? { uploadId: extra.uploadId } : {}),
    ...(extra.note ? { note: String(extra.note).slice(0, 200) } : {}),
    // A backfilled result belongs to its real dictation date, but its next
    // review starts from the day it was recorded. These fields are optional so
    // ordinary events and older backups keep their existing shape.
    ...(isDateKey(extra.scheduleFrom) ? { scheduleFrom: extra.scheduleFrom } : {}),
    ...(typeof extra.recordedAt === 'string' ? { recordedAt: extra.recordedAt } : {}),
  }
}

function isDateKey(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
    && !Number.isNaN(Date.parse(`${value}T00:00:00Z`))
}

export function createItem(subject, text, at, timeZone) {
  const checked = validateWordText(subject, text)
  if (!checked.ok) throw new Error(checked.message)
  const date = dateInTZ(at, timeZone)
  const item = {
    id: randomUUID(),
    subject,
    text: checked.text,
    normalized: checked.normalized,
    createdAt: at,
    updatedAt: at,
    firstWrongAt: null,
    lastWrongAt: null,
    lastEventAt: null,
    totalWrong: 0,
    totalCorrect: 0,
    step: 0,
    status: 'learning',
    nextDue: null,
    events: [],
  }
  recordWrong(item, at, date, 'entry')
  return item
}

/** Add a wrong event. Returning changed:false makes duplicate same-day entries idempotent. */
export function recordWrong(item, at, date, via = 'entry', extra = {}) {
  if (!item.events) item.events = []
  const last = item.events[item.events.length - 1]
  if (last && last.date === date && last.result === 'wrong') {
    return { changed: false, reason: 'same-day-wrong' }
  }
  const ev = makeEvent(at, date, 'wrong', via, extra)
  item.events.push(ev)
  item.step = 0
  item.status = 'learning'
  item.nextDue = addDictationDays(extra.scheduleFrom || date, GAPS[0])
  item.totalWrong = (item.totalWrong || 0) + 1
  if (!item.firstWrongAt) item.firstWrongAt = at
  item.lastWrongAt = at
  item.lastEventAt = at
  item.updatedAt = at
  return { changed: true, event: ev }
}

/** Add a successful review. Only an uncompleted learning item should reach here. */
export function recordCorrect(item, at, date, via = 'review', extra = {}) {
  if (!item.events) item.events = []
  const last = item.events[item.events.length - 1]
  if (last && last.date === date) return { changed: false, reason: 'already-reviewed-today' }
  if (item.status === 'mastered') return { changed: false, reason: 'mastered' }
  const ev = makeEvent(at, date, 'correct', via, extra)
  item.events.push(ev)
  item.step = (item.step || 0) + 1
  item.totalCorrect = (item.totalCorrect || 0) + 1
  if (item.step >= MASTERED_STEP) {
    item.status = 'mastered'
    item.nextDue = null
  } else {
    item.status = 'learning'
    item.nextDue = addDictationDays(extra.scheduleFrom || date, GAPS[item.step])
  }
  item.lastEventAt = at
  item.updatedAt = at
  return { changed: true, event: ev }
}

/**
 * Rebuild an item's derived counters and schedule from its event log.
 * Used by restore so a backup cannot smuggle inconsistent counters.
 */
export function rebuildItemFromEvents(subject, text, createdAt, events, timeZone) {
  const checked = validateWordText(subject, text)
  if (!checked.ok) throw new Error(checked.message)
  const sorted = [...events].sort((a, b) => Date.parse(a.at) - Date.parse(b.at))
  if (!sorted.length) throw new Error('词条没有错误记录')
  const item = {
    id: randomUUID(),
    subject,
    text: checked.text,
    normalized: checked.normalized,
    createdAt: createdAt || sorted[0].at,
    updatedAt: createdAt || sorted[0].at,
    firstWrongAt: null,
    lastWrongAt: null,
    lastEventAt: null,
    totalWrong: 0,
    totalCorrect: 0,
    step: 0,
    status: 'learning',
    nextDue: null,
    events: [],
  }
  let started = false
  for (const raw of sorted) {
    const at = new Date(raw.at).toISOString()
    if (Number.isNaN(Date.parse(at))) throw new Error('词条包含无效的时间')
    const date = dateInTZ(at, timeZone)
    const result = raw.result === 'correct' ? 'correct' : raw.result === 'wrong' ? 'wrong' : null
    if (!result) throw new Error('词条包含未知的听写结果')
    const via = typeof raw.via === 'string' ? raw.via.slice(0, 32) : 'entry'
    const extra = {}
    if (typeof raw.uploadId === 'string') extra.uploadId = raw.uploadId.slice(0, 80)
    if (typeof raw.note === 'string') extra.note = raw.note.slice(0, 200)
    if (isDateKey(raw.scheduleFrom)) extra.scheduleFrom = raw.scheduleFrom
    if (typeof raw.recordedAt === 'string') extra.recordedAt = raw.recordedAt.slice(0, 40)
    if (result === 'wrong') {
      const r = recordWrong(item, at, date, via, extra)
      if (!r.changed) {
        // Keep the earliest timestamp of a duplicated wrong entry but allow a
        // restored log to contain identical-day duplicates.
        if (!started) {
          item.firstWrongAt = at
          item.lastWrongAt = at
          item.step = 0
          item.nextDue = addDictationDays(extra.scheduleFrom || date, 1)
          started = true
        }
      } else {
        started = true
      }
    } else {
      if (!started) throw new Error('词条首次记录必须是听写错误')
      const r = recordCorrect(item, at, date, via, extra)
      if (!r.changed && item.status !== 'mastered') throw new Error('词条包含无法应用的听写结果')
    }
  }
  item.updatedAt = item.lastEventAt || item.createdAt
  return item
}

/**
 * Simulate the per-subject, per-day workload under the strict daily cap.
 *
 * For days up to and including `today`, only real events are applied. For
 * future days, every projected task is assumed to be completed correctly on
 * its planned day. The planner always picks pending items (rawDue <= day) in
 * order: oldest raw due date first, then the time the item last changed.
 * Sunday is a rest day: no task is planned then, so any pending work (including
 * a review that would have been due that day) waits for the next dictation day.
 */
export function simulateSubject(subject, items, cap, today, endDate) {
  const sortedItems = [...items].sort((a, b) => {
    const ta = a.firstWrongAt || a.createdAt || ''
    const tb = b.firstWrongAt || b.createdAt || ''
    return ta.localeCompare(tb) || String(a.id).localeCompare(String(b.id))
  })
  const states = new Map()
  let start = today
  const eventsByDate = new Map()
  for (const item of sortedItems) {
    states.set(item.id, { started: false, step: 0, rawDue: null, mastered: false, lastWrongAt: null })
    for (const ev of item.events || []) {
      if (!ev.date) continue
      if (ev.date < start) start = ev.date
      if (!eventsByDate.has(ev.date)) eventsByDate.set(ev.date, [])
      eventsByDate.get(ev.date).push({ ...ev, itemId: item.id })
    }
  }
  for (const evs of eventsByDate.values()) {
    evs.sort((a, b) => String(a.at).localeCompare(String(b.at)) || String(a.id).localeCompare(String(b.id)))
  }
  const days = {}
  const capSafe = Math.max(1, Math.round(Number(cap) || 1))
  let date = start
  let guard = 0
  while (date <= endDate && guard < 5000) {
    guard += 1
    const d = date
    const isFuture = d > today

    // Build the day's fixed plan before applying any result from this day.
    const pending = []
    for (const item of sortedItems) {
      const st = states.get(item.id)
      if (st.started && !st.mastered && st.rawDue && st.rawDue <= d) {
        pending.push({ item, st })
      }
    }
    pending.sort((a, b) => {
      const dueOrder = a.st.rawDue.localeCompare(b.st.rawDue)
      if (dueOrder !== 0) return dueOrder
      // Use the last-wrong time as it stood before this day's events. Reading
      // item.lastWrongAt directly would let a wrong answer recorded today move
      // that item behind later-due classmates and pull an extra word into the
      // already-full day's plan.
      const aLast = a.st.lastWrongAt || a.item.firstWrongAt || ''
      const bLast = b.st.lastWrongAt || b.item.firstWrongAt || ''
      return aLast.localeCompare(bLast) || String(a.item.id).localeCompare(String(b.item.id))
    })
    const planned = isSunday(d) ? [] : pending.slice(0, capSafe)
    const plannedIds = new Set(planned.map((p) => p.item.id))
    const dayEvents = eventsByDate.get(d) || []
    const eventByItem = new Map()
    for (const ev of dayEvents) {
      if (!eventByItem.has(ev.itemId)) eventByItem.set(ev.itemId, [])
      eventByItem.get(ev.itemId).push(ev)
    }
    const tasks = planned.map(({ item, st }) => {
      let status
      if (isFuture) status = 'projected'
      else {
        const own = eventByItem.get(item.id) || []
        if (own.length) status = own[own.length - 1].result
        else status = d < today ? 'missed' : 'pending'
      }
      return {
        id: item.id,
        status,
        dueKind: d < today ? 'overdue' : (st.rawDue < d ? 'overdue' : (isFuture ? 'scheduled' : 'due')),
      }
    })
    const wrong = dayEvents
      .filter((ev) => ev.result === 'wrong')
      .map((ev) => ({ eventId: ev.id, id: ev.itemId, at: ev.at, via: ev.via, uploadId: ev.uploadId }))
    if (tasks.length || wrong.length) days[d] = { tasks, wrong }

    // Apply real events for today/past, in chronological order.
    if (!isFuture) {
      for (const ev of dayEvents) {
        const st = states.get(ev.itemId)
        if (!st) continue
        // Backfilled results keep their real date for the calendar, while the
        // next review starts from the day the result was filled in.
        const scheduleFrom = isDateKey(ev.scheduleFrom) ? ev.scheduleFrom : d
        if (ev.result === 'wrong') {
          st.started = true
          st.step = 0
          st.mastered = false
          st.lastWrongAt = ev.at
          st.rawDue = addDictationDays(scheduleFrom, 1)
        } else if (ev.result === 'correct') {
          if (!st.started) continue
          st.step += 1
          if (st.step >= MASTERED_STEP) {
            st.mastered = true
            st.rawDue = null
          } else {
            st.mastered = false
            st.rawDue = addDictationDays(scheduleFrom, GAPS[st.step])
          }
        }
      }
      // When projecting tomorrow and beyond from today, items still pending in
      // today's plan are assumed to be completed correctly at the end of today.
      // Past missed items are real backlog and are intentionally NOT advanced.
      // This keeps the future calendar optimistic without hiding overdue work.
      if (d === today) {
        for (const task of tasks) {
          if (task.status !== 'pending') continue
          const st = states.get(task.id)
          st.step += 1
          if (st.step >= MASTERED_STEP) {
            st.mastered = true
            st.rawDue = null
          } else {
            st.rawDue = addDictationDays(d, GAPS[st.step])
          }
        }
      }
    } else {
      // Projection: all planned tasks are assumed correct on their planned day.
      for (const { item } of planned) {
        const st = states.get(item.id)
        st.step += 1
        if (st.step >= MASTERED_STEP) {
          st.mastered = true
          st.rawDue = null
        } else {
          st.rawDue = addDictationDays(d, GAPS[st.step])
        }
      }
    }
    date = addDays(d, 1)
  }
  return days
}

export function buildSchedule(state, today, timeZone, horizonDays = 120) {
  const endDate = addDays(today, horizonDays)
  const result = {}
  for (const subject of SUBJECTS) {
    const items = state.subjects[subject]?.items || []
    const days = simulateSubject(subject, items, state.settings.dailyCap[subject], today, endDate)
    // Derive the next actual planned date (not just the raw due date) for the list.
    const nextPlanned = new Map()
    const dates = Object.keys(days).filter((d) => d >= today).sort()
    for (const d of dates) {
      for (const task of days[d].tasks) {
        if ((task.status === 'pending' || task.status === 'projected') && !nextPlanned.has(task.id)) {
          nextPlanned.set(task.id, d)
        }
      }
    }
    result[subject] = { days, nextPlanned: Object.fromEntries(nextPlanned) }
  }
  return result
}

export function itemTags(item, today, timeZone, settings) {
  const lastDate = item.lastWrongAt ? dateInTZ(item.lastWrongAt, timeZone) : null
  const recent = lastDate ? diffDays(lastDate, today) < settings.recentDays && diffDays(lastDate, today) >= 0 : false
  const highFrequency = (item.totalWrong || 0) >= settings.highFrequencyThreshold
  return { recent, highFrequency }
}

export function parseEntryText(subject, raw) {
  const input = String(raw ?? '').normalize('NFKC').replace(/\r\n?/g, '\n')
  const chunks = []
  if (subject === 'en') {
    // English entries may be words, phrases, or complete sentences. Only a
    // vertical bar or a new line separates entries; spaces, commas and all
    // sentence punctuation inside an entry are kept as typed.
    for (const part of input.split(/[|\n]+/)) {
      const text = part.replace(/\s+/g, ' ').trim()
      if (text) chunks.push(text)
    }
  }
  for (const line of input.split('\n')) {
    const normalizedSpaces = line.replace(/[\u3000\t]/g, ' ').trim()
    if (!normalizedSpaces) continue
    if (subject === 'en') {
      // Already collected above, one entry per pipe/new-line segment.
    } else {
      // Chinese is deliberately NOT split into individual characters. Each
      // line is one entry; comma/semicolon separators allow several entries.
      for (const part of normalizedSpaces.split(/[,，;；、]+/)) {
        const t = part.replace(/\s+/g, '')
        if (t) chunks.push(t)
      }
    }
  }
  const seen = new Set()
  const out = []
  for (const text of chunks) {
    const checked = validateWordText(subject, text)
    if (!checked.ok) continue
    if (seen.has(checked.normalized)) continue
    seen.add(checked.normalized)
    out.push(checked.text)
  }
  return out
}

export function exportState(state, timeZone) {
  const copy = structuredClone(state)
  // API credentials are device-local configuration and must not leak into a backup.
  if (copy.settings) delete copy.settings.onlineApiKey
  return {
    ...copy,
    exportedAt: new Date().toISOString(),
    timeZone: timeZone || 'Asia/Shanghai',
  }
}

// Saved proofreading hints travel with a single child's backup. They never
// influence scheduling or validation of the original word text.
function importedPrintPrompts(subject, raw, text) {
  if (subject === 'zh') {
    const pinyinOverride = normalizePinyinOverride(raw?.pinyinOverride)
    return pinyinOverride ? { pinyinOverride } : {}
  }
  const meaningZh = normalizeMeaningZh(raw?.meaningZh, text)
  return meaningZh ? { meaningZh } : {}
}

export function validateImportedState(raw, timeZone) {
  if (!raw || typeof raw !== 'object') throw new Error('备份文件格式不正确')
  if (!raw.subjects || typeof raw.subjects !== 'object') throw new Error('备份文件缺少词库数据')
  const settings = sanitizeSettings(raw.settings)
  const itemsBySubject = { en: [], zh: [] }
  const seenNorm = { en: new Set(), zh: new Set() }
  let eventCount = 0
  for (const subject of SUBJECTS) {
    const sourceItems = raw.subjects[subject]?.items
    if (!Array.isArray(sourceItems)) throw new Error(`备份文件缺少 ${SUBJECT_LABELS[subject]} 数据`)
    for (const rawItem of sourceItems) {
      if (!rawItem || typeof rawItem !== 'object') continue
      const text = cleanDisplayText(rawItem.text)
      const events = Array.isArray(rawItem.events) ? rawItem.events : []
      if (!events.length) continue
      const rebuilt = rebuildItemFromEvents(subject, text, rawItem.createdAt, events, timeZone)
      Object.assign(rebuilt, importedPrintPrompts(subject, rawItem, rebuilt.text))
      if (seenNorm[subject].has(rebuilt.normalized)) {
        // Merge duplicate words in a legacy/edited backup so the same word
        // cannot end up with two independent schedules.
        const existing = itemsBySubject[subject].find((x) => x.normalized === rebuilt.normalized)
        const mergedEvents = [...existing.events, ...rebuilt.events]
        const merged = rebuildItemFromEvents(subject, existing.text, existing.createdAt, mergedEvents, timeZone)
        // If a hand-edited backup repeats a word, keep the later proofread
        // hint, falling back to the earlier one when only that side has it.
        Object.assign(merged,
          importedPrintPrompts(subject, existing, merged.text),
          importedPrintPrompts(subject, rebuilt, merged.text))
        const idx = itemsBySubject[subject].indexOf(existing)
        itemsBySubject[subject][idx] = merged
        eventCount += rebuilt.events.length
      } else {
        seenNorm[subject].add(rebuilt.normalized)
        itemsBySubject[subject].push(rebuilt)
        eventCount += rebuilt.events.length
      }
    }
  }
  const uploads = []
  if (Array.isArray(raw.uploads)) {
    for (const up of raw.uploads) {
      if (!up || typeof up !== 'object') continue
      const id = typeof up.id === 'string' && /^[A-Za-z0-9_-]{6,80}$/.test(up.id) ? up.id : randomUUID()
      uploads.push({
        id,
        subject: up.subject === 'zh' ? 'zh' : 'en',
        filename: typeof up.filename === 'string' ? up.filename.slice(0, 120) : '照片',
        mime: typeof up.mime === 'string' ? up.mime.slice(0, 60) : 'image/*',
        createdAt: up.createdAt || new Date().toISOString(),
        ...(typeof up.dataBase64 === 'string' ? { dataBase64: up.dataBase64 } : {}),
      })
    }
  }
  return {
    state: {
      version: 1,
      createdAt: raw.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      settings,
      subjects: {
        en: { items: itemsBySubject.en },
        zh: { items: itemsBySubject.zh },
      },
      uploads,
    },
    summary: { items: itemsBySubject.en.length + itemsBySubject.zh.length, events: eventCount, uploads: uploads.length },
  }
}
