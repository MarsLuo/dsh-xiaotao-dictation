import { execFile } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { cleanDisplayText, normalizeText, validateWordText } from './core.js'

const PLUGIN_DIR = path.dirname(fileURLToPath(import.meta.url))
const ENGLISH_WORD_PATTERN = /[A-Za-z]+(?:['’\-][A-Za-z]+)*/g
const ENGLISH_ABBREVIATION = /\b(?:Mr|Mrs|Ms|Dr|Prof|St|Jr|Sr|vs|etc|e\.g|i\.e|U\.S|U\.K)\./gi

function stripLeadingItemNumber(value) {
  return String(value || '').replace(/^\s*\(?\d{1,3}\)?[.)、:：]\s*/, '').trim()
}

/**
 * Split an OCR line into English entries while protecting common
 * abbreviations from being mistaken for the end of a sentence.
 */
function splitEnglishLine(value) {
  const clean = cleanDisplayText(value)
  if (!clean) return []
  if (clean.includes('|')) return clean.split('|').map(cleanDisplayText).filter(Boolean)
  const guards = []
  const guarded = clean.replace(ENGLISH_ABBREVIATION, (match) => {
    guards.push(match)
    return `\uE000${guards.length - 1}\uE001`
  })
  return guarded
    .split(/(?<=[.!?]["'”’)\]]*)\s+/)
    .map((part) => part.replace(/\uE000(\d+)\uE001/g, (_, index) => guards[Number(index)]).trim())
    .filter(Boolean)
}

function looksLikeEnglishSentence(value) {
  const clean = cleanDisplayText(value)
  if (!clean) return false
  if (clean.includes('|')) return true
  // Ignore punctuation that belongs only to an abbreviation or a leading item
  // number (for example "1. apple" is still a word list, not a sentence).
  const withoutAbbreviations = clean.replace(ENGLISH_ABBREVIATION, '')
  return /[A-Za-z]/.test(withoutAbbreviations) && /[.!?]/.test(withoutAbbreviations)
}

function localPowerShell() {
  if (process.env.DSH_DICTATION_POWERSHELL) return process.env.DSH_DICTATION_POWERSHELL
  return process.platform === 'win32' ? 'powershell.exe' : 'pwsh'
}

function run(file, args, options) {
  return new Promise((resolve, reject) => {
    execFile(file, args, { windowsHide: true, timeout: options.timeout || 60000, maxBuffer: 8 * 1024 * 1024 }, (error, stdout, stderr) => {
      if (error) {
        const detail = String(stderr || error.message || '').trim().slice(0, 500)
        reject(new Error(detail || '进程执行失败'))
      } else resolve({ stdout: String(stdout || ''), stderr: String(stderr || '') })
    })
  })
}

/** Convert the Windows OCR word boxes into candidate words/phrases. */
export function candidatesFromOcr(subject, payload) {
  const candidates = []
  const seen = new Set()
  const add = (value) => {
    const cleaned = cleanDisplayText(value)
    if (!cleaned) return
    const checked = validateWordText(subject, cleaned)
    if (!checked.ok) return
    if (seen.has(checked.normalized)) return
    seen.add(checked.normalized)
    candidates.push(checked.text)
  }
  const lines = Array.isArray(payload?.lines) ? payload.lines : []
  if (subject === 'en') {
    for (const line of lines) {
      const rawText = String(line.text || (Array.isArray(line.words) ? line.words.map((w) => w.text).join(' ') : ''))
      const content = stripLeadingItemNumber(cleanDisplayText(rawText))
      if (looksLikeEnglishSentence(content)) {
        // Printed/handwritten English exercises often mix short sentences and
        // numbered word lists. Keep sentence punctuation and internal spaces
        // intact; a literal | can also separate entries when OCR sees one.
        for (const part of splitEnglishLine(content)) add(part)
        continue
      }
      const words = Array.isArray(line.words) && line.words.length
        ? line.words.map((w) => w.text).join(' ')
        : rawText
      for (const m of words.match(ENGLISH_WORD_PATTERN) || []) add(m)
    }
    if (!lines.length && payload?.text) {
      for (const rawLine of String(payload.text).split(/\r?\n/)) {
        const content = stripLeadingItemNumber(cleanDisplayText(rawLine))
        if (!content) continue
        if (looksLikeEnglishSentence(content)) {
          for (const part of splitEnglishLine(content)) add(part)
        } else {
          for (const m of content.match(ENGLISH_WORD_PATTERN) || []) add(m)
        }
      }
    }
    return candidates
  }

  // Chinese: keep words intact. Group neighbouring OCR words unless there is a
  // real horizontal gap (a new column/phrase), then keep every Han sequence.
  for (const line of lines) {
    const words = (Array.isArray(line.words) ? [...line.words] : []).sort((a, b) => Number(a.x) - Number(b.x))
    if (!words.length) {
      const compact = String(line.text || '').replace(/\s+/g, '')
      for (const m of compact.match(/\p{Script=Han}{1,40}/gu) || []) add(m)
      continue
    }
    let buffer = ''
    let prevRight = null
    let prevH = 0
    const flush = () => {
      if (!buffer) return
      for (const m of buffer.match(/\p{Script=Han}{1,40}/gu) || []) add(m)
      buffer = ''
    }
    for (const w of words) {
      const x = Number(w.x) || 0
      const width = Number(w.w) || 0
      const height = Number(w.h) || 0
      if (prevRight !== null) {
        const gap = x - prevRight
        // A full-width space is roughly one character wide while glyphs inside
        // a word are nearly touching. A threshold just below one glyph height
        // separates "春天　花朵　蜜蜂" into three useful chunks.
        const threshold = Math.max(12, Math.max(prevH, height) * 0.65)
        if (gap > threshold) flush()
      }
      buffer += String(w.text || '')
      prevRight = x + width
      prevH = height
    }
    flush()
  }
  if (!candidates.length && payload?.text) {
    const compact = String(payload.text).replace(/\s+/g, '')
    for (const m of compact.match(/\p{Script=Han}{1,40}/gu) || []) add(m)
  }
  return candidates
}

export function parseOcrStdout(stdout) {
  const raw = String(stdout || '').replace(/^\uFEFF/, '').trim()
  if (!raw) throw new Error('OCR 没有返回结果')
  const start = raw.indexOf('{')
  if (start < 0) throw new Error('OCR 返回内容无法解析')
  return JSON.parse(raw.slice(start))
}

export async function ocrLocal(imagePath, subject) {
  if (process.platform !== 'win32') throw new Error('当前系统没有可用的本机 Windows OCR')
  const script = path.join(PLUGIN_DIR, 'ocr-win.ps1')
  const language = subject === 'zh' ? 'zh-Hans-CN' : 'en-US'
  const { stdout } = await run(localPowerShell(), ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', script, '-ImagePath', imagePath, '-Language', language], { timeout: 70000 })
  const payload = parseOcrStdout(stdout)
  return { ...payload, candidates: candidatesFromOcr(subject, payload), engine: 'local' }
}

export function onlineOcrConfig() {
  const endpoint = String(process.env.DSH_DICTATION_OCR_URL || '').trim()
  const apiKey = String(process.env.DSH_DICTATION_OCR_API_KEY || '').trim()
  const model = String(process.env.DSH_DICTATION_OCR_MODEL || '').trim()
  return { endpoint, apiKey, model, available: Boolean(endpoint && apiKey && model) }
}

function parseOnlineCandidates(content, subject) {
  let text = String(content || '').trim()
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/i)
  if (fence) text = fence[1].trim()
  let parsed
  try { parsed = JSON.parse(text) } catch {
    const arr = text.match(/\[[\s\S]*\]/)
    const obj = text.match(/\{[\s\S]*\}/)
    try { parsed = JSON.parse(arr ? arr[0] : obj ? obj[0] : '[]') } catch { parsed = text.split(/\r?\n/).filter(Boolean) }
  }
  const list = Array.isArray(parsed) ? parsed : (Array.isArray(parsed?.words) ? parsed.words : Array.isArray(parsed?.items) ? parsed.items : [])
  const seen = new Set()
  const out = []
  for (const value of list) {
    const v = typeof value === 'string' ? value : value?.text
    const checked = validateWordText(subject, cleanDisplayText(v))
    if (!checked.ok || seen.has(checked.normalized)) continue
    seen.add(checked.normalized)
    out.push(checked.text)
  }
  return out
}

/** Optional fallback to an OpenAI-compatible vision endpoint configured via env. */
export async function ocrOnline({ filePath, mime, subject }) {
  const cfg = onlineOcrConfig()
  if (!cfg.available) throw new Error('在线 OCR 尚未配置')
  const bytes = await readFile(filePath)
  const base64 = bytes.toString('base64')
  const subjectHint = subject === 'zh'
    ? '汉语生字词。保留词语和短语的完整文字，不要拆成单个汉字，不要纠错或判断对错。'
    : '英文单词、短语或完整句子。逐项提取，每条按原文保留内部空格和标点，不要把句子拆成单词，不要纠正拼写，不要加入无关内容。'
  const prompt = [
    '你是 OCR 文字提取器，只负责提取图片中可见的文字，不判断对错、不解释。',
    `本次来源是：${subjectHint}`,
    '忽略题目说明、页码和印刷的指令性套话，只提取可能是听写内容的文字。',
    '只输出 JSON 字符串数组，例如 ["apple","banana"]，不要输出 Markdown 或解释。',
  ].join('\n')
  const response = await fetch(cfg.endpoint, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${cfg.apiKey}` },
    body: JSON.stringify({
      model: cfg.model,
      temperature: 0,
      messages: [
        { role: 'system', content: 'You extract visible text faithfully. Return only JSON.' },
        { role: 'user', content: [
          { type: 'text', text: prompt },
          { type: 'image_url', image_url: { url: `data:${mime};base64,${base64}` } },
        ] },
      ],
    }),
    signal: AbortSignal.timeout(90000),
  })
  if (!response.ok) {
    const detail = await response.text().catch(() => '')
    throw new Error(`在线 OCR 返回 ${response.status}${detail ? `：${detail.slice(0, 180)}` : ''}`)
  }
  const data = await response.json()
  const content = data?.choices?.[0]?.message?.content
  const text = Array.isArray(content) ? content.map((c) => c?.text || '').join('') : String(content || '')
  const candidates = parseOnlineCandidates(text, subject)
  return { text, lines: text ? [{ text }] : [], candidates, engine: 'online' }
}

export async function recognizeImage({ filePath, mime, subject, allowOnline = true }) {
  const warnings = []
  let localResult = null
  try {
    localResult = await ocrLocal(filePath, subject)
    if (localResult.candidates.length) {
      return { ...localResult, warnings }
    }
    warnings.push('本机识别没有提取到可用的文字，可以在下方手动补充。')
  } catch (error) {
    warnings.push(`本机识别未完成：${String(error.message || error).slice(0, 260)}`)
  }
  if (allowOnline && onlineOcrConfig().available) {
    try {
      const online = await ocrOnline({ filePath, mime, subject })
      return { ...online, warnings }
    } catch (error) {
      warnings.push(`在线识别也未完成：${String(error.message || error).slice(0, 180)}`)
    }
  }
  return {
    text: localResult?.text || '',
    lines: localResult?.lines || [],
    candidates: localResult?.candidates || [],
    engine: localResult ? 'local' : 'none',
    warnings,
  }
}
