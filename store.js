import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import {
  DEFAULT_SETTINGS, SUBJECTS, SUBJECT_LABELS, addDays, buildSchedule, cleanDisplayText, nextDictationDate,
  createDefaultState, createItem, dateInTZ, exportState, itemTags, recordCorrect, recordWrong,
  sanitizeSettings, simulateSubject, timeInTZ, validateImportedState, validateWordText,
} from './core.js'
import { onlineOcrConfig } from './ocr.js'
import {
  autoPinyin, checkMeaningZh, checkPinyinOverride, normalizeMeaningZh, normalizePinyinOverride,
} from './prompts.js'

const IMAGE_TYPES = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/webp': '.webp',
  'image/bmp': '.bmp',
  'image/gif': '.gif',
  'image/tiff': '.tif',
}
const MAX_IMAGE_BYTES = 20 * 1024 * 1024

export class UserError extends Error {
  constructor(message, status = 400) {
    super(message)
    this.status = status
  }
}

export function defaultDataDir() {
  if (process.env.DSH_DICTATION_DATA_DIR) return path.resolve(process.env.DSH_DICTATION_DATA_DIR)
  const home = process.env.DSH_HOME || path.join(os.homedir(), '.dsh')
  return path.join(home, 'plugin-data', 'dictation-review')
}

export class DictationStore {
  constructor(options = {}) {
    this.dataDir = options.dataDir || defaultDataDir()
    this.uploadsDir = path.join(this.dataDir, 'uploads')
    this.statePath = path.join(this.dataDir, 'state.json')
    this.timeZone = options.timeZone || process.env.DSH_DICTATION_TZ || 'Asia/Shanghai'
    this._now = options.now || (() => new Date())
    fs.mkdirSync(this.uploadsDir, { recursive: true })
    this.state = this.load()
  }

  now() { return this._now() }
  nowIso() { return this.now().toISOString() }
  today() { return dateInTZ(this.now(), this.timeZone) }

  normalizeLoadedState(raw) {
    const base = createDefaultState()
    if (!raw || typeof raw !== 'object') return base
    const state = {
      version: 1,
      createdAt: raw.createdAt || base.createdAt,
      updatedAt: raw.updatedAt || base.updatedAt,
      settings: sanitizeSettings(raw.settings),
      subjects: { en: { items: [] }, zh: { items: [] } },
      uploads: Array.isArray(raw.uploads) ? raw.uploads.filter((u) => u && typeof u.id === 'string') : [],
    }
    for (const subject of SUBJECTS) {
      const items = Array.isArray(raw.subjects?.[subject]?.items) ? raw.subjects[subject].items : []
      for (const it of items) {
        if (!it || typeof it !== 'object' || !Array.isArray(it.events) || !it.events.length) continue
        const cleanEvents = it.events
          .filter((e) => e && typeof e.at === 'string' && (e.result === 'correct' || e.result === 'wrong'))
          .map((e) => ({
            id: typeof e.id === 'string' ? e.id : randomUUID(),
            at: e.at,
            date: e.date || dateInTZ(e.at, this.timeZone),
            result: e.result,
            via: typeof e.via === 'string' ? e.via : 'entry',
            ...(typeof e.uploadId === 'string' ? { uploadId: e.uploadId } : {}),
            ...(typeof e.note === 'string' ? { note: e.note.slice(0, 200) } : {}),
            ...(typeof e.scheduleFrom === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(e.scheduleFrom)
              ? { scheduleFrom: e.scheduleFrom } : {}),
            ...(typeof e.recordedAt === 'string' ? { recordedAt: e.recordedAt.slice(0, 40) } : {}),
          }))
        if (!cleanEvents.length) continue
        const item = {
          id: typeof it.id === 'string' ? it.id : randomUUID(),
          subject,
          text: cleanDisplayText(it.text),
          normalized: validateWordText(subject, it.text).normalized,
          createdAt: it.createdAt || cleanEvents[0].at,
          updatedAt: it.updatedAt || cleanEvents[cleanEvents.length - 1].at,
          firstWrongAt: it.firstWrongAt || null,
          lastWrongAt: it.lastWrongAt || null,
          lastEventAt: it.lastEventAt || null,
          totalWrong: Number(it.totalWrong) || 0,
          totalCorrect: Number(it.totalCorrect) || 0,
          step: Number(it.step) || 0,
          status: it.status === 'mastered' ? 'mastered' : 'learning',
          // Older versions could store a Sunday due date. Normalize it on load
          // so raw data and the derived calendar agree after the rule change.
          nextDue: typeof it.nextDue === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(it.nextDue)
            ? nextDictationDate(it.nextDue)
            : null,
          events: cleanEvents,
        }
        // These two fields are only print prompts, never the word's identity or
        // review history. Invalid legacy values are ignored safely.
        if (subject === 'zh') {
          const pinyinOverride = normalizePinyinOverride(it.pinyinOverride)
          if (pinyinOverride) item.pinyinOverride = pinyinOverride
        } else {
          const meaningZh = normalizeMeaningZh(it.meaningZh, item.text)
          if (meaningZh) item.meaningZh = meaningZh
        }
        state.subjects[subject].items.push(item)
      }
    }
    return state
  }

  load() {
    if (!fs.existsSync(this.statePath)) {
      const state = createDefaultState()
      this.writeState(state)
      return state
    }
    try {
      return this.normalizeLoadedState(JSON.parse(fs.readFileSync(this.statePath, 'utf8')))
    } catch (error) {
      // Do not silently discard a damaged data file. Move it aside so it can be recovered.
      const keep = `${this.statePath}.unreadable-${Date.now()}`
      try { fs.copyFileSync(this.statePath, keep) } catch { /* best effort */ }
      throw new Error(`本地词库文件无法读取，已保留副本 ${keep}：${error.message}`)
    }
  }

  writeState(state = this.state) {
    fs.mkdirSync(this.dataDir, { recursive: true })
    const tmp = `${this.statePath}.${process.pid}.tmp`
    fs.writeFileSync(tmp, JSON.stringify(state, null, 2), 'utf8')
    fs.renameSync(tmp, this.statePath)
  }

  save() {
    this.state.updatedAt = this.nowIso()
    this.writeState(this.state)
  }

  assertSubject(subject) {
    if (!SUBJECTS.includes(subject)) throw new UserError('不支持的科目')
  }

  findItem(subject, id) {
    this.assertSubject(subject)
    const item = this.state.subjects[subject].items.find((x) => x.id === id)
    if (!item) throw new UserError('没有找到这个词条', 404)
    return item
  }

  /**
   * Remove a word first entered today, before any review has happened.
   * Older words keep their history even when they are recorded wrong again.
   */
  deleteTodayEntry(subject, id) {
    this.assertSubject(subject)
    const item = this.findItem(subject, id)
    const today = this.today()
    const entryEvent = item.events.length === 1 ? item.events[0] : null
    const isTodayEntry = dateInTZ(item.createdAt, this.timeZone) === today
      && entryEvent && entryEvent.result === 'wrong'
      && (entryEvent.date || dateInTZ(entryEvent.at, this.timeZone)) === today
    if (!isTodayEntry) {
      throw new UserError('只能删除今天新录入、尚未开始复习的词条。', 409)
    }
    const items = this.state.subjects[subject].items
    const index = items.findIndex((x) => x.id === item.id)
    items.splice(index, 1)
    this.save()
    return { id: item.id, subject, text: item.text }
  }

  /** Add one or more wrong-word entries. Existing words reset their schedule. */
  addEntries(subject, entries, options = {}) {
    this.assertSubject(subject)
    if (!Array.isArray(entries)) throw new UserError('词条列表格式不正确')
    const at = options.at || this.nowIso()
    const date = dateInTZ(at, this.timeZone)
    const via = options.via || 'entry'
    const items = this.state.subjects[subject].items
    const byNorm = new Map(items.map((it) => [it.normalized, it]))
    const byId = new Map()
    const added = []
    const merged = []
    const duplicates = []
    let changed = false
    for (const raw of entries) {
      const checked = validateWordText(subject, raw)
      if (!checked.ok) throw new UserError(`“${cleanDisplayText(raw).slice(0, 20)}”：${checked.message}`)
      const existing = byNorm.get(checked.normalized)
      if (existing) {
        const extra = options.uploadId ? { uploadId: options.uploadId } : {}
        const res = recordWrong(existing, at, date, via, extra)
        if (res.changed) { merged.push(existing.id); changed = true }
        else duplicates.push(existing.id)
        continue
      }
      const item = createItem(subject, checked.text, at, this.timeZone)
      const ev = item.events[0]
      if (via && ev.via !== via) ev.via = via
      if (options.uploadId) ev.uploadId = options.uploadId
      items.push(item)
      byNorm.set(item.normalized, item)
      byId.set(item.id, item)
      added.push(item.id)
      changed = true
    }
    if (changed) this.save()
    return { added, merged, duplicates, changed }
  }

  plannedForToday(subject) {
    const today = this.today()
    const days = simulateSubject(subject, this.state.subjects[subject].items, this.state.settings.dailyCap[subject], today, today)
    return days[today]?.tasks || []
  }

  /** Mark a word that is on today's plan as correct or wrong. */
  markResult(subject, id, result) {
    this.assertSubject(subject)
    if (result !== 'correct' && result !== 'wrong') throw new UserError('听写结果只能是正确或错误')
    const item = this.findItem(subject, id)
    const today = this.today()
    const plan = this.plannedForToday(subject)
    const task = plan.find((t) => t.id === id)
    if (!task) throw new UserError('这个词不在今天的听写计划里，或今天已经完成了。', 409)
    if (task.status !== 'pending') throw new UserError('这个词今天已经记录过结果了。', 409)
    const at = this.nowIso()
    let res
    if (result === 'correct') res = recordCorrect(item, at, today, 'review')
    else res = recordWrong(item, at, today, 'review-wrong')
    if (!res.changed) throw new UserError('今天已经记录过这个词了。', 409)
    this.save()
    return { item, event: res.event }
  }

  /**
   * Fill in a result for yesterday's missed task. Only yesterday's planned,
   * still-missed tasks are eligible. The result belongs to yesterday on the
   * calendar, but the next review is calculated from today.
   */
  backfillResult(subject, id, result) {
    this.assertSubject(subject)
    if (result !== 'correct' && result !== 'wrong') throw new UserError('听写结果只能是正确或错误')
    const item = this.findItem(subject, id)
    const today = this.today()
    const yesterday = addDays(today, -1)
    const days = simulateSubject(
      subject, this.state.subjects[subject].items, this.state.settings.dailyCap[subject], today, yesterday,
    )
    const task = (days[yesterday]?.tasks || []).find((t) => t.id === id)
    if (!task || task.status !== 'missed') {
      throw new UserError('只能补录昨天听写计划里显示“漏做”的词。', 409)
    }
    const hasLaterEvent = (item.events || []).some((ev) => {
      const eventDate = ev.date || dateInTZ(ev.at, this.timeZone)
      return eventDate > yesterday
    })
    if (hasLaterEvent) throw new UserError('这个词今天已经有新的听写记录，不能再补录昨天的结果。', 409)
    const recordedAt = this.nowIso()
    // Attribute the result to yesterday while keeping a real audit timestamp.
    // Asia/Shanghai has no DST, so shifting 24 hours preserves the wall clock.
    const at = new Date(new Date(recordedAt).getTime() - 86400000).toISOString()
    const extra = { scheduleFrom: today, recordedAt }
    const res = result === 'correct'
      ? recordCorrect(item, at, yesterday, 'backfill', extra)
      : recordWrong(item, at, yesterday, 'backfill', extra)
    if (!res.changed) throw new UserError('昨天的这个词已经记录过结果了。', 409)
    this.save()
    return { item, event: res.event }
  }

  updateSettings(patch) {
    const next = sanitizeSettings(patch, this.state.settings)
    this.state.settings = next
    this.save()
    return next
  }

  /**
   * Save proofread print prompts. Chinese pinyin accepts null to go back to
   * the automatic pronunciation; English meanings must be non-empty Chinese.
   * All updates are validated before the first one is written.
   */
  updatePrintPrompts(updates) {
    if (!Array.isArray(updates) || !updates.length) return []
    const checked = []
    for (const raw of updates) {
      if (!raw || typeof raw !== 'object') throw new UserError('打印提示格式不正确')
      const subject = raw.subject
      this.assertSubject(subject)
      const item = this.findItem(subject, raw.id)
      const field = raw.field
      if (subject === 'zh' && field !== 'pinyin') throw new UserError('生字只能保存拼音提示')
      if (subject === 'en' && field !== 'meaning') throw new UserError('英语词句只能保存中文释义提示')
      if (subject === 'zh') {
        const res = checkPinyinOverride(raw.value)
        if (!res.ok) throw new UserError(`“${item.text}”的拼音：${res.message}`)
        checked.push({ item, subject, value: res.value })
      } else {
        const res = checkMeaningZh(raw.value, item.text)
        if (!res.ok) throw new UserError(`“${item.text}”的中文释义：${res.message}`)
        checked.push({ item, subject, value: res.value })
      }
    }
    const updated = []
    for (const { item, subject, value } of checked) {
      if (subject === 'zh') {
        if (value === null) delete item.pinyinOverride
        else item.pinyinOverride = value
      } else {
        item.meaningZh = value
      }
      updated.push(item.id)
    }
    this.save()
    return updated
  }

  /** Fill only missing English prompts with already validated meanings. */
  fillGeneratedMeanings(meanings) {
    const updated = []
    for (const item of this.state.subjects.en.items) {
      if (item.meaningZh) continue
      const value = meanings instanceof Map ? meanings.get(item.id) : meanings?.[item.id]
      if (typeof value !== 'string') continue
      const checked = checkMeaningZh(value, item.text)
      if (!checked.ok) continue
      item.meaningZh = checked.value
      updated.push(item.id)
    }
    if (updated.length) this.save()
    return updated
  }

  getUpload(id) {
    const meta = this.state.uploads.find((u) => u.id === id)
    if (!meta || !meta.storageName) return null
    const filePath = path.join(this.uploadsDir, path.basename(meta.storageName))
    if (!fs.existsSync(filePath)) return null
    return { ...meta, filePath }
  }

  saveUpload({ subject, filename, mime, dataBase64 }) {
    this.assertSubject(subject)
    const normalizedMime = String(mime || '').toLowerCase().split(';')[0].trim()
    const ext = IMAGE_TYPES[normalizedMime]
    if (!ext) throw new UserError('请选择 JPG、PNG、WEBP、BMP、GIF 或 TIFF 格式的照片')
    if (typeof dataBase64 !== 'string' || !dataBase64) throw new UserError('没有收到照片内容')
    let bytes
    try { bytes = Buffer.from(dataBase64, 'base64') } catch { throw new UserError('照片编码不正确') }
    if (!bytes.length) throw new UserError('照片为空')
    if (bytes.length > MAX_IMAGE_BYTES) throw new UserError('单张照片不能超过 20MB，请压缩后再上传')
    const id = randomUUID()
    const storageName = `${id}${ext}`
    const createdAt = this.nowIso()
    const safeName = cleanDisplayText(filename || `错题照片${ext}`).replace(/[\\/:*?"<>|]/g, '_').slice(0, 120) || `错题照片${ext}`
    fs.writeFileSync(path.join(this.uploadsDir, storageName), bytes)
    const meta = { id, subject, filename: safeName, mime: normalizedMime, size: bytes.length, storageName, createdAt }
    this.state.uploads.push(meta)
    this.save()
    return meta
  }

  removeUpload(id) {
    const idx = this.state.uploads.findIndex((u) => u.id === id)
    if (idx < 0) return false
    const meta = this.state.uploads[idx]
    this.state.uploads.splice(idx, 1)
    if (meta.storageName) {
      try { fs.unlinkSync(path.join(this.uploadsDir, path.basename(meta.storageName))) } catch { /* absent is fine */ }
    }
    // Events keep the uploadId; the UI tolerates a missing original photo.
    this.save()
    return true
  }

  exportBackup() {
    const exported = exportState(this.state, this.timeZone)
    const uploads = []
    for (const up of exported.uploads || []) {
      const filePath = up.storageName ? path.join(this.uploadsDir, path.basename(up.storageName)) : null
      if (!filePath || !fs.existsSync(filePath)) continue
      const bytes = fs.readFileSync(filePath)
      uploads.push({
        id: up.id,
        subject: up.subject,
        filename: up.filename,
        mime: up.mime,
        createdAt: up.createdAt,
        dataBase64: bytes.toString('base64'),
      })
    }
    exported.uploads = uploads
    return exported
  }

  importBackup(raw) {
    const { state: imported, summary } = validateImportedState(raw, this.timeZone)
    const prepared = []
    for (const up of imported.uploads) {
      const ext = IMAGE_TYPES[String(up.mime || '').toLowerCase()] || '.img'
      let bytes = null
      if (up.dataBase64) {
        bytes = Buffer.from(up.dataBase64, 'base64')
        if (bytes.length > MAX_IMAGE_BYTES) throw new UserError(`备份中的照片 ${up.filename} 超过 20MB`)
      }
      const storageName = `${up.id}${ext}`
      prepared.push({ ...up, storageName, bytes })
    }
    const oldState = this.state
    const oldFiles = new Set(fs.readdirSync(this.uploadsDir))
    try {
      for (const up of prepared) {
        if (up.bytes) fs.writeFileSync(path.join(this.uploadsDir, up.storageName), up.bytes)
      }
      const keep = new Set(prepared.filter((u) => u.bytes).map((u) => u.storageName))
      for (const name of oldFiles) {
        if (!keep.has(name)) {
          try { fs.unlinkSync(path.join(this.uploadsDir, name)) } catch { /* best effort */ }
        }
      }
      imported.uploads = prepared.filter((u) => u.bytes).map(({ bytes, dataBase64, ...rest }) => rest)
      imported.settings = sanitizeSettings(raw.settings)
      this.state = imported
      this.save()
    } catch (error) {
      this.state = oldState
      throw new UserError(`导入失败：${error.message}`, 500)
    }
    return summary
  }

  publicState() {
    const today = this.today()
    const yesterday = addDays(today, -1)
    const schedule = buildSchedule(this.state, today, this.timeZone)
    const itemsBySubject = {}
    for (const subject of SUBJECTS) {
      itemsBySubject[subject] = this.state.subjects[subject].items.map((item) => {
        const it = structuredClone(item)
        it.tags = itemTags(item, today, this.timeZone, this.state.settings)
        it.nextPlannedDate = schedule[subject].nextPlanned[item.id] || null
        if (subject === 'zh') {
          const auto = autoPinyin(item.text)
          it.printPinyinAuto = auto
          it.printPinyin = item.pinyinOverride || auto
          it.printPinyinIsCustom = Boolean(item.pinyinOverride)
        } else {
          it.printMeaning = item.meaningZh || ''
          it.printMeaningMissing = !item.meaningZh
        }
        return it
      })
    }
    // Only yesterday's missed tasks that have not already been carried into a
    // new review today may be backfilled. The flag keeps the client and server
    // in agreement about which rows can show the backfill actions.
    for (const subject of SUBJECTS) {
      const itemsById = new Map(this.state.subjects[subject].items.map((item) => [item.id, item]))
      const yesterdayTasks = schedule[subject].days[yesterday]?.tasks || []
      for (const task of yesterdayTasks) {
        if (task.status !== 'missed') continue
        const item = itemsById.get(task.id)
        if (!item) continue
        const hasLaterEvent = (item.events || []).some((ev) => {
          const eventDate = ev.date || dateInTZ(ev.at, this.timeZone)
          return eventDate > yesterday
        })
        if (!hasLaterEvent) task.canBackfill = true
      }
    }
    const publicUploads = (this.state.uploads || [])
      .filter((u) => fs.existsSync(path.join(this.uploadsDir, path.basename(u.storageName || ''))))
      .map((u) => ({
        id: u.id, subject: u.subject, filename: u.filename, mime: u.mime, size: u.size || 0, createdAt: u.createdAt,
        url: `/api/dictation-review/uploads/${encodeURIComponent(u.id)}/file`,
      }))
    const online = onlineOcrConfig()
    return {
      version: 1,
      today,
      yesterday,
      now: this.nowIso(),
      timezone: this.timeZone,
      settings: {
        ...structuredClone(this.state.settings),
        onlineOcrAvailable: online.available,
        onlineOcrModel: online.available ? online.model : '',
      },
      subjects: {
        en: { items: itemsBySubject.en, days: schedule.en.days },
        zh: { items: itemsBySubject.zh, days: schedule.zh.days },
      },
      uploads: publicUploads,
      dataDir: this.dataDir,
    }
  }
}

export { SUBJECT_LABELS, addDays, timeInTZ }
