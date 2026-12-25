import fs from 'node:fs'
import { recognizeImage } from './ocr.js'
import { UserError } from './store.js'
import { DictationWorkspace } from './workspace.js'
import { translateMeanings } from './translate.js'
import { writePrintPreviewFile, openWithDefaultApplication } from './print-preview.js'

export const name = 'dictation-review'
export const inject = ['webServer']

const BASE = '/api/dictation-review'
const JSON_LIMIT = 2 * 1024 * 1024
const UPLOAD_LIMIT = 32 * 1024 * 1024
const RESTORE_LIMIT = 180 * 1024 * 1024

function sendJson(res, status, value) {
  if (res.writableEnded) return
  const body = JSON.stringify(value)
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(body),
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
  })
  res.end(body)
}

async function readJson(req, limit) {
  const declared = Number(req.headers['content-length'])
  if (Number.isFinite(declared) && declared > limit) throw new UserError('提交的内容太大', 413)
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
    size += buf.length
    if (size > limit) throw new UserError('提交的内容太大', 413)
    chunks.push(buf)
  }
  const text = Buffer.concat(chunks).toString('utf8')
  if (!text.trim()) return {}
  try { return JSON.parse(text) } catch { throw new UserError('提交的数据不是有效的 JSON') }
}

function uploadRouteId(raw) {
  let value
  try { value = decodeURIComponent(raw) } catch { throw new UserError('链接格式不正确') }
  if (!/^[A-Za-z0-9_-]{6,80}$/.test(value)) throw new UserError('照片编号不正确')
  return value
}

export function apply(ctx) {
  let workspace = null
  let initError = null
  try { workspace = new DictationWorkspace() } catch (error) {
    initError = error
    console.error('[dictation-review] 本地数据初始化失败：', error)
  }
  const ready = () => {
    if (workspace) return workspace
    throw new UserError(`本地词库暂时无法使用：${initError?.message || '初始化失败'}`, 500)
  }

  const optionalService = (key) => {
    try {
      return typeof ctx.get === 'function' ? ctx.get(key) : ctx[key]
    } catch {
      return null
    }
  }

  const handler = async (req, res) => {
    const method = String(req.method || 'GET').toUpperCase()
    let rel
    try {
      const url = new URL(req.url || '/', 'http://dictation.local')
      rel = url.pathname.slice(BASE.length) || '/'
      if (!rel.startsWith('/')) rel = `/${rel}`
    } catch {
      sendJson(res, 400, { error: '请求地址不正确' })
      return
    }
    try {
      const ws = ready()

      if (rel === '/state' && (method === 'GET' || method === 'HEAD')) {
        sendJson(res, 200, ws.publicState())
        return
      }

      // Child management never depends on which child is currently selected.
      if (rel === '/children' && method === 'POST') {
        const body = await readJson(req, JSON_LIMIT)
        const child = ws.createChild(body.name)
        sendJson(res, 200, { ok: true, child: { id: child.id, name: child.name }, state: ws.publicState() })
        return
      }

      if (rel === '/children/select' && method === 'POST') {
        const body = await readJson(req, JSON_LIMIT)
        if (typeof body.id !== 'string' || !body.id) throw new UserError('缺少孩子编号')
        const child = ws.selectChild(body.id)
        sendJson(res, 200, { ok: true, child: { id: child.id, name: child.name }, state: ws.publicState() })
        return
      }

      const childResetMatch = rel.match(/^\/children\/([^/]+)\/reset$/)
      if (childResetMatch && method === 'POST') {
        await readJson(req, JSON_LIMIT)
        const child = ws.resetTestChild(childResetMatch[1])
        sendJson(res, 200, { ok: true, child: { id: child.id, name: child.name }, state: ws.publicState() })
        return
      }

      const childMatch = rel.match(/^\/children\/([^/]+)$/)
      if (childMatch && method === 'PATCH') {
        const body = await readJson(req, JSON_LIMIT)
        const child = ws.renameChild(childMatch[1], body.name)
        sendJson(res, 200, { ok: true, child: { id: child.id, name: child.name }, state: ws.publicState() })
        return
      }

      if (childMatch && method === 'DELETE') {
        const child = ws.deleteChild(childMatch[1])
        sendJson(res, 200, { ok: true, child: { id: child.id, name: child.name }, state: ws.publicState() })
        return
      }

      // Every data request acts on the selected child. A stale tab must not
      // accidentally write to the wrong child after another tab switched.
      const suppliedChild = req.headers['x-dictation-child']
      if (suppliedChild !== undefined && String(suppliedChild) !== ws.activeChildId()) {
        throw new UserError('当前使用的孩子已经切换，请刷新页面后再试', 409)
      }
      const db = ws.activeStore()

      if (rel === '/state' && (method === 'POST' || method === 'PATCH' || method === 'DELETE' || method === 'PUT')) {
        sendJson(res, 405, { error: '不支持这个操作' })
        return
      }

      if (rel === '/entries' && method === 'POST') {
        const body = await readJson(req, JSON_LIMIT)
        if (!Array.isArray(body.entries)) throw new UserError('请提交要录入的词条')
        const uploadId = typeof body.uploadId === 'string' && body.uploadId ? body.uploadId : null
        if (uploadId) {
          const upload = db.getUpload(uploadId)
          if (!upload) throw new UserError('照片不存在或已被移除，请重新上传', 404)
          if (upload.subject !== body.subject) throw new UserError('照片与所选科目不一致', 400)
        }
        const result = db.addEntries(body.subject, body.entries, uploadId
          ? { via: 'photo', uploadId }
          : { via: 'entry' })
        sendJson(res, 200, { ok: true, result, state: ws.publicState() })
        return
      }

      const entryMatch = rel.match(/^\/entries\/(en|zh)\/([A-Za-z0-9-]+)$/)
      if (entryMatch) {
        if (method !== 'DELETE') {
          sendJson(res, 405, { error: '不支持这个操作' })
          return
        }
        const removed = db.deleteTodayEntry(entryMatch[1], entryMatch[2])
        sendJson(res, 200, { ok: true, removed, state: ws.publicState() })
        return
      }

      if (rel === '/review' && method === 'POST') {
        const body = await readJson(req, JSON_LIMIT)
        if (typeof body.id !== 'string') throw new UserError('缺少词条编号')
        const result = db.markResult(body.subject, body.id, body.result)
        sendJson(res, 200, { ok: true, result: { id: result.item.id, result: result.event.result }, state: ws.publicState() })
        return
      }

      if (rel === '/review/backfill' && method === 'POST') {
        const body = await readJson(req, JSON_LIMIT)
        if (typeof body.id !== 'string') throw new UserError('缺少词条编号')
        const result = db.backfillResult(body.subject, body.id, body.result)
        sendJson(res, 200, {
          ok: true,
          result: {
            id: result.item.id,
            result: result.event.result,
            date: result.event.date,
            scheduleFrom: result.event.scheduleFrom || null,
          },
          state: ws.publicState(),
        })
        return
      }

      if (rel === '/settings' && method === 'PATCH') {
        const body = await readJson(req, JSON_LIMIT)
        db.updateSettings(body)
        sendJson(res, 200, { ok: true, state: ws.publicState() })
        return
      }

      // Proofread print prompts are stored on the selected child's items. They
      // are used only by the print sheet/preview and never change scheduling.
      if (rel === '/print/prompts' && method === 'PATCH') {
        const body = await readJson(req, JSON_LIMIT)
        const updated = db.updatePrintPrompts(body.updates)
        sendJson(res, 200, { ok: true, updated, state: ws.publicState() })
        return
      }

      if (rel === '/print/meanings' && method === 'POST') {
        const body = await readJson(req, JSON_LIMIT)
        const onlyIds = Array.isArray(body.ids) ? new Set(body.ids.filter((id) => typeof id === 'string')) : null
        const items = db.state.subjects.en.items
          .filter((item) => !item.meaningZh && (!onlyIds || onlyIds.has(item.id)))
          .map((item) => ({ id: item.id, text: item.text }))
        if (!items.length) {
          sendJson(res, 200, { ok: true, requested: 0, updated: [], missing: [], state: ws.publicState() })
          return
        }
        let selection = null
        try { selection = optionalService('agentDefaultModel')?.currentSelection?.() || null } catch { selection = null }
        let meanings
        try {
          meanings = await translateMeanings(optionalService('llm'), selection, items)
        } catch (error) {
          if (error?.name === 'TimeoutError' || error?.name === 'AbortError') {
            throw new UserError('自动翻译超时，请重试或手动填写中文释义。', 504)
          }
          throw new UserError(`自动翻译失败：${String(error?.message || error).slice(0, 300)}`, 502)
        }
        if (ws.activeStore() !== db) {
          throw new UserError('当前使用的孩子已经切换，请重新打开打印预览后再试。', 409)
        }
        const updated = db.fillGeneratedMeanings(meanings)
        const updatedSet = new Set(updated)
        const missing = items.filter((item) => !updatedSet.has(item.id)).map((item) => item.id)
        sendJson(res, 200, { ok: true, requested: items.length, updated, missing, state: ws.publicState() })
        return
      }

      // The DSH desktop shell runs on Electron, whose native print dialog does
      // not render a page preview. Hand the print-ready HTML to the default
      // browser instead, where the user gets the familiar print preview before
      // choosing a printer. The temporary file is local to this computer.
      if (rel === '/print/preview' && method === 'POST') {
        const body = await readJson(req, JSON_LIMIT)
        let filePath
        try {
          filePath = writePrintPreviewFile(body?.html)
        } catch (error) {
          throw new UserError(error?.message || '打印页面内容无效。', 400)
        }
        try {
          let opened = false
          const desktopFiles = optionalService('desktopFiles')
          if (desktopFiles && typeof desktopFiles.open === 'function') {
            try {
              await desktopFiles.open({ path: filePath })
              opened = true
            } catch (error) {
              console.warn('[dictation-review] 内置文件打开方式不可用，改用系统默认浏览器：', error)
            }
          }
          if (!opened) await openWithDefaultApplication(filePath)
        } catch (error) {
          throw new UserError(`无法打开浏览器打印预览：${String(error?.message || error).slice(0, 200)}`, 500)
        }
        sendJson(res, 200, { ok: true })
        return
      }

      if (rel === '/uploads' && method === 'POST') {
        const body = await readJson(req, UPLOAD_LIMIT)
        const meta = db.saveUpload(body)
        sendJson(res, 200, {
          ok: true,
          upload: {
            id: meta.id, subject: meta.subject, filename: meta.filename, mime: meta.mime,
            size: meta.size, createdAt: meta.createdAt, url: `/api/dictation-review/uploads/${encodeURIComponent(meta.id)}/file`,
          },
          state: ws.publicState(),
        })
        return
      }

      const uploadMatch = rel.match(/^\/uploads\/([^/]+)(?:\/(ocr|file))?$/)
      if (uploadMatch) {
        const uploadId = uploadRouteId(uploadMatch[1])
        const action = uploadMatch[2]
        if (!action && method === 'DELETE') {
          const removed = db.removeUpload(uploadId)
          if (!removed) throw new UserError('没有找到这张照片', 404)
          sendJson(res, 200, { ok: true, state: ws.publicState() })
          return
        }
        if (action === 'file' && (method === 'GET' || method === 'HEAD')) {
          const upload = db.getUpload(uploadId)
          if (!upload) throw new UserError('没有找到这张照片', 404)
          const stat = fs.statSync(upload.filePath)
          res.writeHead(200, {
            'content-type': upload.mime || 'application/octet-stream',
            'content-length': stat.size,
            'cache-control': 'private, max-age=3600',
            'x-content-type-options': 'nosniff',
          })
          if (method === 'HEAD') res.end()
          else fs.createReadStream(upload.filePath).pipe(res)
          return
        }
        if (action === 'ocr' && method === 'POST') {
          const upload = db.getUpload(uploadId)
          if (!upload) throw new UserError('没有找到这张照片', 404)
          // Drain an optional small options object; OCR always uses the photo's own subject.
          await readJson(req, JSON_LIMIT).catch(() => ({}))
          const allowOnline = db.state.settings.ocrMode === 'local+online'
          const result = await recognizeImage({
            filePath: upload.filePath, mime: upload.mime, subject: upload.subject, allowOnline,
          })
          sendJson(res, 200, {
            ok: true,
            engine: result.engine,
            candidates: result.candidates || [],
            warnings: result.warnings || [],
            text: String(result.text || '').slice(0, 4000),
          })
          return
        }
      }

      if (rel === '/backup' && (method === 'GET' || method === 'HEAD')) {
        const backup = db.exportBackup()
        const body = JSON.stringify(backup)
        res.writeHead(200, {
          'content-type': 'application/json; charset=utf-8',
          'content-disposition': `attachment; filename="dictation-review-backup-${db.today()}.json"`,
          'content-length': Buffer.byteLength(body),
          'cache-control': 'no-store',
          'x-content-type-options': 'nosniff',
        })
        res.end(method === 'HEAD' ? undefined : body)
        return
      }

      if (rel === '/backup/restore' && method === 'POST') {
        const body = await readJson(req, RESTORE_LIMIT)
        const summary = db.importBackup(body)
        sendJson(res, 200, { ok: true, summary, state: ws.publicState() })
        return
      }

      // Known paths with the wrong method get a useful 405; unknown paths stay 404.
      const known = new Set([
        '/state', '/entries', '/review', '/review/backfill', '/settings', '/uploads', '/backup', '/backup/restore',
        '/children', '/children/select', '/print/prompts', '/print/meanings', '/print/preview',
      ])
      if (known.has(rel) || uploadMatch || childMatch || childResetMatch) {
        sendJson(res, 405, { error: '不支持这个操作' })
        return
      }
      sendJson(res, 404, { error: '接口不存在' })
    } catch (error) {
      if (res.writableEnded) return
      if (error instanceof UserError) {
        sendJson(res, error.status || 400, { error: error.message })
      } else {
        console.error('[dictation-review] 请求处理失败：', error)
        sendJson(res, 500, { error: `操作没有完成：${String(error?.message || error).slice(0, 300)}` })
      }
    }
  }

  ctx.effect(() => ctx.webServer.register({ kind: 'prefix', path: BASE, handler }), 'dictation-review: local API routes')
}
