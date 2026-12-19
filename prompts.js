import { pinyin } from 'pinyin-pro'

// Prompts printed on a dictation sheet are deliberately kept separate from the
// word itself. These helpers validate saved overrides and derive the default
// Chinese pinyin without changing any scheduling data.

const MAX_PROMPT_LENGTH = 160

function cleanPrompt(value) {
  return String(value ?? '')
    .normalize('NFKC')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function hasControlCharacter(value) {
  return /[\u0000-\u001F\u007F]/.test(value)
}

/**
 * Turn a Chinese word into space-separated, tone-marked pinyin.
 * If a character cannot be converted cleanly we return an empty string so the
 * preview asks for a manual proofread instead of leaking a Chinese character
 * into the printed prompt.
 */
export function autoPinyin(text) {
  const source = cleanPrompt(text)
  if (!source) return ''
  try {
    const result = pinyin(source, {
      toneType: 'symbol',
      type: 'array',
      v: true,
      nonZh: 'consecutive',
    }).join(' ').replace(/\s+/g, ' ').trim()
    if (!result || /\p{Script=Han}/u.test(result)) return ''
    return result
  } catch {
    return ''
  }
}

export function checkPinyinOverride(value) {
  if (value === null || value === undefined) return { ok: true, value: null }
  if (typeof value !== 'string') return { ok: false, message: '拼音格式不正确' }
  const clean = cleanPrompt(value)
  if (!clean) return { ok: false, message: '拼音不能为空。如需使用自动拼音，请点“恢复自动”。' }
  if (hasControlCharacter(clean)) return { ok: false, message: '拼音里包含不可见控制字符' }
  if ([...clean].length > MAX_PROMPT_LENGTH) return { ok: false, message: `拼音不能超过 ${MAX_PROMPT_LENGTH} 个字符` }
  if (/\p{Script=Han}/u.test(clean)) return { ok: false, message: '拼音里不能包含汉字，请填带声调的拼音。' }
  return { ok: true, value: clean }
}

export function meaningRepeatsWord(value, word) {
  const meaning = cleanPrompt(value)
  const source = cleanPrompt(word)
  if (!meaning || !source) return false
  const escaped = source.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  // Match the whole English word/phrase, not a substring of another word.
  return new RegExp(`(^|[^A-Za-z])${escaped}(?=$|[^A-Za-z])`, 'i').test(meaning)
}

export function checkMeaningZh(value, word) {
  if (typeof value !== 'string') return { ok: false, message: '中文释义格式不正确' }
  const clean = cleanPrompt(value)
  if (!clean) return { ok: false, message: '中文释义不能为空，请填写后再打印。' }
  if (hasControlCharacter(clean)) return { ok: false, message: '中文释义里包含不可见控制字符' }
  if ([...clean].length > MAX_PROMPT_LENGTH) return { ok: false, message: `中文释义不能超过 ${MAX_PROMPT_LENGTH} 个字符` }
  if (meaningRepeatsWord(clean, word)) return { ok: false, message: '中文释义里不能出现英语词句，请用中文提示。' }
  if (/[A-Za-z]/.test(clean)) return { ok: false, message: '中文释义要用中文填写，不能出现英语字母。' }
  return { ok: true, value: clean }
}

export function normalizePinyinOverride(value) {
  const checked = checkPinyinOverride(value)
  return checked.ok ? checked.value : null
}

export function normalizeMeaningZh(value, word) {
  const checked = checkMeaningZh(value, word)
  return checked.ok ? checked.value : null
}
