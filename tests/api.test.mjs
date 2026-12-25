import assert from 'node:assert/strict'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { apply } from '../index.js'
import { addDays, addDictationDays, dateInTZ } from '../core.js'
import { DictationStore } from '../store.js'

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dictation-api-test-'))
const previous = process.env.DSH_DICTATION_DATA_DIR
const previousPrintDir = process.env.DSH_DICTATION_PRINT_DIR
process.env.DSH_DICTATION_DATA_DIR = dir
process.env.DSH_DICTATION_TZ = 'Asia/Shanghai'
process.env.DSH_DICTATION_PRINT_DIR = path.join(dir, 'print-preview')

let handler = null
const openedPreviews = []
const ctx = {
  effect(fn) { fn() },
  webServer: { register(route) { handler = route.handler } },
  desktopFiles: { async open(request) { openedPreviews.push(request.path) } },
}
apply(ctx)
assert.equal(typeof handler, 'function')
const server = http.createServer((req, res) => handler(req, res))
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
const base = `http://127.0.0.1:${server.address().port}/api/dictation-review`

async function call(pathname, options = {}) {
  const headers = { ...(options.headers || {}) }
  let body = options.body
  if (body !== undefined && typeof body !== 'string') {
    headers['content-type'] = 'application/json'
    body = JSON.stringify(body)
  }
  const response = await fetch(`${base}${pathname}`, { method: options.method || 'GET', headers, body })
  let data = null
  const text = await response.text()
  try { data = JSON.parse(text) } catch { data = text }
  return { status: response.status, data }
}

let passed = 0
async function run(name, fn) {
  try { await fn(); passed += 1; console.log(`PASS ${name}`) } catch (error) { console.error(`FAIL ${name}`); throw error }
}

try {
  await run('孩子接口：新建、切换、状态返回与数据隔离', async () => {
    let r = await call('/state')
    assert.equal(r.status, 200)
    assert.equal(r.data.activeChildId, 'child-main')
    assert.equal(r.data.children.length, 2)
    const mainId = r.data.activeChildId
    const testId = r.data.children.find((c) => c.isTest).id
    r = await call('/children', { method: 'POST', body: { name: '二宝' } })
    assert.equal(r.status, 200)
    assert.equal(r.data.state.activeChildId, r.data.child.id)
    const secondId = r.data.child.id
    assert.equal(r.data.state.activeChildName, '二宝')
    // 新孩子的词库为空。
    assert.equal(r.data.state.subjects.en.items.length, 0)
    r = await call('/entries', {
      method: 'POST', body: { subject: 'en', entries: ['apple'] }, headers: { 'x-dictation-child': secondId },
    })
    assert.equal(r.status, 200)
    assert.equal(r.data.state.activeChildId, secondId)
    assert.equal(r.data.state.subjects.en.items.length, 1)
    // 旧标签页还带着前一个孩子的编号：拒绝写入，不污染任何孩子。
    r = await call('/entries', {
      method: 'POST', body: { subject: 'en', entries: ['should-not-save'] }, headers: { 'x-dictation-child': mainId },
    })
    assert.equal(r.status, 409)
    assert.match(r.data.error, /已经切换/)
    r = await call('/state')
    assert.equal(r.data.subjects.en.items[0].text, 'apple')
    r = await call('/children/select', { method: 'POST', body: { id: testId } })
    assert.equal(r.status, 200)
    assert.equal(r.data.state.activeChildId, testId)
    assert.equal(r.data.state.subjects.en.items.length, 0)
    r = await call('/children/select', { method: 'POST', body: { id: mainId } })
    assert.equal(r.status, 200)
    assert.equal(r.data.state.subjects.en.items.length, 0)
  })

  await run('孩子接口：重命名、测试孩子重置、非法参数与删除保护', async () => {
    const state = (await call('/state')).data
    const second = state.children.find((c) => c.name === '二宝')
    const test = state.children.find((c) => c.isTest)
    let r = await call(`/children/${second.id}`, { method: 'PATCH', body: { name: '妹妹' } })
    assert.equal(r.status, 200)
    assert.equal(r.data.state.children.find((c) => c.id === second.id).name, '妹妹')
    r = await call(`/children/${second.id}`, { method: 'PATCH', body: { name: state.activeChildName } })
    assert.equal(r.status, 409)
    r = await call(`/children/${test.id}/reset`, { method: 'POST', body: {} })
    assert.equal(r.status, 200)
    assert.equal(r.data.state.subjects.en.items.length, 0)
    r = await call('/children/select', { method: 'POST', body: { id: 'child-main' } })
    assert.equal(r.status, 200)
    r = await call(`/children/${r.data.state.activeChildId}/reset`, { method: 'POST', body: {} })
    assert.equal(r.status, 400)
    r = await call(`/children/${test.id}`, { method: 'DELETE' })
    assert.equal(r.status, 400)
    assert.match(r.data.error, /测试孩子/)
    r = await call('/children/select', { method: 'POST', body: { id: 'no-such-child' } })
    assert.equal(r.status, 404)
    r = await call('/children', { method: 'GET' })
    assert.equal(r.status, 405)
  })

  await run('孩子接口：设置、上传、备份与恢复只作用于当前孩子', async () => {
    const state = (await call('/state')).data
    const mainId = state.activeChildId
    const second = state.children.find((c) => c.name === '妹妹')
    const h = { 'x-dictation-child': second.id }
    let r = await call('/children/select', { method: 'POST', body: { id: second.id } })
    assert.equal(r.status, 200)
    // 设置随当前孩子保存；旧标签页带着上一个孩子的编号不能修改。
    r = await call('/settings', { method: 'PATCH', headers: h, body: { dailyCap: { en: 7, zh: 9 } } })
    assert.equal(r.status, 200)
    assert.equal(r.data.state.settings.dailyCap.en, 7)
    r = await call('/settings', {
      method: 'PATCH', headers: { 'x-dictation-child': mainId }, body: { dailyCap: { en: 1, zh: 1 } },
    })
    assert.equal(r.status, 409)
    assert.equal((await call('/state')).data.settings.dailyCap.en, 7)
    // 录入、上传和读取照片都在当前孩子内完成。
    r = await call('/entries', { method: 'POST', headers: h, body: { subject: 'zh', entries: ['春天'] } })
    assert.equal(r.status, 200)
    r = await call('/uploads', {
      method: 'POST', headers: h, body: {
        subject: 'zh', filename: '照片.png', mime: 'image/png', dataBase64: Buffer.from('fake-png').toString('base64'),
      },
    })
    assert.equal(r.status, 200)
    const uploadId = r.data.upload.id
    assert.equal(r.data.state.uploads.length, 1)
    r = await call(`/uploads/${uploadId}/file`, { headers: { 'x-dictation-child': mainId } })
    assert.equal(r.status, 409)
    r = await call(`/uploads/${uploadId}/file`, { headers: h })
    assert.equal(r.status, 200)
    // 备份只导出当前孩子的词条与照片；旧编号不能导出或恢复。
    r = await call('/backup', { headers: { 'x-dictation-child': mainId } })
    assert.equal(r.status, 409)
    r = await call('/backup', { headers: h })
    assert.equal(r.status, 200)
    const backup = r.data
    assert.deepEqual(backup.subjects.zh.items.map((item) => item.text), ['春天'])
    assert.equal(backup.uploads.length, 1)
    assert.equal(backup.uploads[0].filename, '照片.png')
    r = await call('/entries', { method: 'POST', headers: h, body: { subject: 'zh', entries: ['后来加的'] } })
    assert.equal(r.status, 200)
    r = await call('/backup/restore', {
      method: 'POST', headers: { 'x-dictation-child': mainId }, body: backup,
    })
    assert.equal(r.status, 409)
    r = await call('/backup/restore', { method: 'POST', headers: h, body: backup })
    assert.equal(r.status, 200)
    r = await call('/state')
    assert.deepEqual(r.data.subjects.zh.items.map((item) => item.text), ['春天'])
    assert.equal(r.data.uploads.length, 1)
    // 切回第一个孩子：设置、词库、照片都保持原样。
    r = await call('/children/select', { method: 'POST', body: { id: mainId } })
    assert.equal(r.status, 200)
    r = await call('/state')
    assert.equal(r.data.settings.dailyCap.en, 20)
    assert.deepEqual(r.data.subjects.zh.items, [])
    assert.deepEqual(r.data.uploads, [])
    r = await call('/backup')
    assert.equal(r.data.subjects.zh.items.length, 0)
    assert.equal(r.data.uploads.length, 0)
    r = await call(`/uploads/${uploadId}`, { method: 'DELETE', headers: { 'x-dictation-child': mainId } })
    // 其他孩子的编号不会误删当前孩子的照片；找不到这张照片而已。
    assert.equal(r.status, 404)
    r = await call('/children/select', { method: 'POST', body: { id: second.id } })
    assert.equal(r.status, 200)
    r = await call(`/uploads/${uploadId}`, { method: 'DELETE', headers: h })
    assert.equal(r.status, 200)
    assert.equal((await call('/state')).data.uploads.length, 0)
  })

  await run('删除当天录入接口：孩子隔离、日历同步、重复删除与错误方法', async () => {
    let state = (await call('/state')).data
    const activeId = state.activeChildId
    const otherId = state.children.find((child) => child.id !== activeId).id
    const existingIds = state.subjects.en.items.map((item) => item.id)
    const h = { 'x-dictation-child': activeId }
    let r = await call('/entries', {
      method: 'POST', headers: h, body: { subject: 'en', entries: ['temporary mistake', 'another mistake'] },
    })
    assert.equal(r.status, 200)
    const [firstId, secondId] = r.data.result.added
    assert.equal(r.data.state.subjects.en.items.length, existingIds.length + 2)
    // 旧标签页带着另一个孩子的编号时不能删除当前孩子的词。
    r = await call(`/entries/en/${firstId}`, { method: 'DELETE', headers: { 'x-dictation-child': otherId } })
    assert.equal(r.status, 409)
    assert.equal((await call('/state')).data.subjects.en.items.length, existingIds.length + 2)

    r = await call(`/entries/en/${firstId}`, { method: 'DELETE', headers: h })
    assert.equal(r.status, 200)
    assert.deepEqual(r.data.removed, { id: firstId, subject: 'en', text: 'temporary mistake' })
    state = r.data.state
    assert.deepEqual(state.subjects.en.items.map((item) => item.id).sort(), [...existingIds, secondId].sort())
    assert.equal(state.subjects.en.days[state.today].wrong.some((event) => event.id === firstId), false)
    assert.equal(state.subjects.en.days[state.today].wrong.some((event) => event.id === secondId), true)
    assert.equal(Object.values(state.subjects.en.days).some((day) => day.tasks.some((task) => task.id === firstId)), false)
    assert.equal(Object.values(state.subjects.en.days).some((day) => day.tasks.some((task) => task.id === secondId)), true)
    assert.equal(state.subjects.en.items.length, existingIds.length + 1)

    r = await call(`/entries/en/${firstId}`, { method: 'DELETE', headers: h })
    assert.equal(r.status, 404)
    assert.match(r.data.error, /没有找到这个词条/)
    r = await call(`/entries/en/${secondId}`, { method: 'GET', headers: h })
    assert.equal(r.status, 405)
    assert.match(r.data.error, /不支持这个操作/)
  })

  await run('补录接口：孩子隔离、仅昨日漏做、答对从今天排期与错误方法', async () => {
    const now = new Date()
    const today = dateInTZ(now, 'Asia/Shanghai')
    const yesterday = addDays(today, -1)
    const dayBefore = addDays(today, -2)
    const yesterdayIsSunday = new Date(`${yesterday}T12:00:00Z`).getUTCDay() === 0
    // Build a real backup whose single word was due yesterday relative to the
    // server's real clock. This avoids changing production clock behavior.
    let clock = `${dayBefore}T19:00:00+08:00`
    const fixture = new DictationStore({
      dataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'dictation-api-backfill-')),
      timeZone: 'Asia/Shanghai',
      now: () => new Date(clock),
    })
    const word = yesterdayIsSunday ? '春天' : 'backfill test'
    const subject = yesterdayIsSunday ? 'zh' : 'en'
    fixture.addEntries(subject, [word])
    const backup = fixture.exportBackup()
    const imported = await call('/backup/restore', { method: 'POST', body: backup })
    assert.equal(imported.status, 200)
    const importedId = imported.data.state.subjects[subject].items[0].id

    let state = (await call('/state')).data
    const activeId = state.activeChildId
    const otherId = state.children.find((child) => child.id !== activeId).id
    const h = { 'x-dictation-child': activeId }
    assert.equal(state.yesterday, yesterday)
    if (yesterdayIsSunday) {
      assert.equal(state.subjects[subject].days[yesterday], undefined)
      const refused = await call('/review/backfill', {
        method: 'POST', headers: h, body: { subject, id: importedId, result: 'correct' },
      })
      assert.equal(refused.status, 409)
      assert.match(refused.data.error, /只能补录昨天/)
    } else {
      state = (await call('/state')).data
      const task = state.subjects[subject].days[yesterday].tasks.find((t) => t.id === importedId)
      assert.equal(task.status, 'missed')
      assert.equal(task.canBackfill, true)
      let r = await call('/review/backfill', {
        method: 'POST', headers: { 'x-dictation-child': otherId }, body: { subject, id: importedId, result: 'correct' },
      })
      assert.equal(r.status, 409)
      r = await call('/review/backfill', { method: 'POST', headers: h, body: { subject, id: importedId, result: 'maybe' } })
      assert.equal(r.status, 400)
      r = await call('/review/backfill', { method: 'POST', headers: h, body: { subject, id: 'not-there', result: 'correct' } })
      assert.equal(r.status, 404)
      r = await call('/review/backfill', {
        method: 'POST', headers: h, body: { subject, id: importedId, result: 'correct' },
      })
      assert.equal(r.status, 200)
      assert.equal(r.data.result.date, yesterday)
      assert.equal(r.data.result.scheduleFrom, today)
      const item = r.data.state.subjects[subject].items.find((i) => i.id === importedId)
      assert.equal(item.nextDue, addDictationDays(today, 2))
      assert.equal(r.data.state.subjects[subject].days[yesterday].tasks.find((t) => t.id === importedId).status, 'correct')
      assert.equal(r.data.state.subjects[subject].days[today]?.tasks?.some((t) => t.id === importedId) ?? false, false)
      r = await call('/review/backfill', {
        method: 'POST', headers: h, body: { subject, id: importedId, result: 'correct' },
      })
      assert.equal(r.status, 409)
    }
    const wrongMethod = await call('/review/backfill', { method: 'GET', headers: h })
    assert.equal(wrongMethod.status, 405)
    assert.match(wrongMethod.data.error, /不支持这个操作/)
  })

  await run('打印预览接口：当前孩子校验、HTML 校验、临时文件与自动打印脚本', async () => {
    const state = (await call('/state')).data
    const activeId = state.activeChildId
    const otherId = state.children.find((child) => child.id !== activeId).id
    const h = { 'x-dictation-child': activeId }
    const sheet = '<!DOCTYPE html>\n<html><head><meta charset="utf-8"><title>听写单</title></head><body><main>中文释义提示</main></body></html>'
    let r = await call('/print/preview', { method: 'POST', headers: { 'x-dictation-child': otherId }, body: { html: sheet } })
    assert.equal(r.status, 409)
    assert.equal(openedPreviews.length, 0)
    r = await call('/print/preview', { method: 'POST', headers: h, body: { html: sheet } })
    assert.equal(r.status, 200)
    assert.equal(r.data.ok, true)
    assert.equal(openedPreviews.length, 1)
    const opened = openedPreviews[0]
    assert.equal(path.dirname(opened), process.env.DSH_DICTATION_PRINT_DIR)
    assert.match(path.basename(opened), /^dictation-\d+-[a-f0-9]+\.html$/)
    const written = fs.readFileSync(opened, 'utf8')
    assert.match(written, /中文释义提示/)
    assert.match(written, /window\.print\(\)/)
    assert.equal((written.match(/<script>/g) || []).length, 1)
    fs.rmSync(path.join(dir, 'print-preview'), { recursive: true, force: true })
    r = await call('/print/preview', { method: 'POST', headers: h, body: { html: '<p>not a sheet</p>' } })
    assert.equal(r.status, 400)
    assert.match(r.data.error, /打印页面内容无效/)
    assert.equal(openedPreviews.length, 1, 'HTML 无效时不应尝试打开文件')
    r = await call('/print/preview', { method: 'GET', headers: h })
    assert.equal(r.status, 405)
    assert.match(r.data.error, /不支持这个操作/)
  })
} finally {
  await new Promise((resolve) => server.close(resolve))
  if (previous === undefined) delete process.env.DSH_DICTATION_DATA_DIR
  else process.env.DSH_DICTATION_DATA_DIR = previous
  if (previousPrintDir === undefined) delete process.env.DSH_DICTATION_PRINT_DIR
  else process.env.DSH_DICTATION_PRINT_DIR = previousPrintDir
}

console.log(`api tests done (${passed} passed)`)
