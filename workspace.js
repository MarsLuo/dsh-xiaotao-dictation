import fs from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { DictationStore, UserError, defaultDataDir } from './store.js'

const WORKSPACE_VERSION = 1
const MAX_CHILDREN = 12
const BASE_CHILD_ID = 'child-main'
const TEST_CHILD_ID = 'child-test'

export const BASE_CHILD_NAME = '孩子 1'
export const TEST_CHILD_NAME = '测试孩子'

function writeJsonAtomic(filePath, value) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true })
  const tmp = `${filePath}.${process.pid}.tmp`
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2), 'utf8')
  fs.renameSync(tmp, filePath)
}

function cleanChildName(raw) {
  const name = String(raw ?? '').normalize('NFC').replace(/\s+/g, ' ').trim()
  if (!name) throw new UserError('请输入孩子的名字')
  if ([...name].length > 20) throw new UserError('孩子的名字最多 20 个字')
  if (/[\u0000-\u001f\u007f]/.test(name)) throw new UserError('孩子的名字里有不可用的字符')
  return name
}

function isSafeChildId(value) {
  return typeof value === 'string' && /^[A-Za-z0-9_-]{1,72}$/.test(value)
}

/**
 * A local container of independent DictationStore instances, one per child.
 * Each child keeps its own words, settings, review schedule, uploads and backups.
 */
export class DictationWorkspace {
  constructor(options = {}) {
    this.dataDir = options.dataDir || defaultDataDir()
    this.childrenDir = path.join(this.dataDir, 'children')
    this.workspacePath = path.join(this.dataDir, 'workspace.json')
    this.timeZone = options.timeZone || process.env.DSH_DICTATION_TZ || 'Asia/Shanghai'
    this._now = options.now || (() => new Date())
    this._stores = new Map()
    fs.mkdirSync(this.childrenDir, { recursive: true })
    this.workspace = this.loadWorkspace()
  }

  nowIso() { return this._now().toISOString() }

  loadWorkspace() {
    if (!fs.existsSync(this.workspacePath)) return this.createInitialWorkspace()
    try {
      return this.normalizeWorkspace(JSON.parse(fs.readFileSync(this.workspacePath, 'utf8')))
    } catch (error) {
      const keep = `${this.workspacePath}.unreadable-${Date.now()}`
      try { fs.copyFileSync(this.workspacePath, keep) } catch { /* best effort */ }
      if (error instanceof UserError) throw error
      throw new Error(`孩子名单文件无法读取，已保留副本 ${keep}：${error.message}`)
    }
  }

  normalizeWorkspace(raw) {
    if (!raw || typeof raw !== 'object' || !Array.isArray(raw.children)) {
      throw new UserError('孩子名单文件格式不正确，请从备份恢复或检查本地数据文件')
    }
    const seen = new Set()
    const names = new Set()
    const children = []
    for (const src of raw.children) {
      if (!src || !isSafeChildId(src.id) || seen.has(src.id)) continue
      let name
      try { name = cleanChildName(src.name) } catch { continue }
      const lower = name.toLocaleLowerCase()
      if (names.has(lower)) continue
      seen.add(src.id)
      names.add(lower)
      children.push({
        id: src.id,
        name,
        isTest: src.isTest === true,
        createdAt: typeof src.createdAt === 'string' ? src.createdAt : this.nowIso(),
      })
    }
    if (!children.length) throw new UserError('孩子名单里没有可用的孩子，请检查本地数据文件')
    const activeChildId = children.some((c) => c.id === raw.activeChildId) ? raw.activeChildId : children[0].id
    return {
      version: WORKSPACE_VERSION,
      activeChildId,
      children,
      updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : this.nowIso(),
    }
  }

  createInitialWorkspace() {
    const at = this.nowIso()
    const base = {
      id: BASE_CHILD_ID, name: BASE_CHILD_NAME, isTest: false, createdAt: at,
    }
    const test = {
      id: TEST_CHILD_ID, name: TEST_CHILD_NAME, isTest: true, createdAt: at,
    }
    const firstDir = path.join(this.childrenDir, base.id)
    fs.mkdirSync(firstDir, { recursive: true })
    // One-time migration from the single-child version: copy (never move) its data.
    const oldState = path.join(this.dataDir, 'state.json')
    const newState = path.join(firstDir, 'state.json')
    if (fs.existsSync(oldState) && !fs.existsSync(newState)) {
      fs.copyFileSync(oldState, newState)
      const oldUploads = path.join(this.dataDir, 'uploads')
      if (fs.existsSync(oldUploads)) {
        const newUploads = path.join(firstDir, 'uploads')
        if (!fs.existsSync(newUploads)) {
          fs.cpSync(oldUploads, newUploads, { recursive: true, errorOnExist: false, force: true })
        }
      }
    }
    const workspace = {
      version: WORKSPACE_VERSION,
      activeChildId: base.id,
      children: [base, test],
      updatedAt: at,
    }
    writeJsonAtomic(this.workspacePath, workspace)
    return workspace
  }

  saveWorkspace() {
    this.workspace.updatedAt = this.nowIso()
    writeJsonAtomic(this.workspacePath, this.workspace)
  }

  childMeta(id = this.workspace.activeChildId) {
    return this.workspace.children.find((child) => child.id === id) || null
  }

  requireChildMeta(id) {
    if (!isSafeChildId(id)) throw new UserError('孩子编号不正确')
    const child = this.childMeta(id)
    if (!child) throw new UserError('没有找到这个孩子', 404)
    return child
  }

  childDir(id) {
    return path.join(this.childrenDir, id)
  }

  /** Get (and cache) the independent store for one child. */
  store(id = this.workspace.activeChildId) {
    const child = this.requireChildMeta(id)
    if (!this._stores.has(child.id)) {
      this._stores.set(child.id, new DictationStore({
        dataDir: this.childDir(child.id),
        timeZone: this.timeZone,
        now: this._now,
      }))
    }
    return this._stores.get(child.id)
  }

  activeStore() { return this.store(this.workspace.activeChildId) }

  countEntries(id) {
    const state = this.store(id).state
    return state.subjects.en.items.length + state.subjects.zh.items.length
  }

  publicState() {
    const state = this.activeStore().publicState()
    const active = this.requireChildMeta(this.workspace.activeChildId)
    return {
      ...state,
      dataDir: this.dataDir,
      activeChildId: active.id,
      activeChildName: active.name,
      activeChildIsTest: active.isTest,
      children: this.workspace.children.map((child) => ({
        id: child.id,
        name: child.name,
        isTest: child.isTest,
        createdAt: child.createdAt,
        entryCount: this.countEntries(child.id),
      })),
    }
  }

  assertUniqueName(name, exceptId = null) {
    const lower = name.toLocaleLowerCase()
    if (this.workspace.children.some((child) => child.id !== exceptId && child.name.toLocaleLowerCase() === lower)) {
      throw new UserError('已有同名的孩子了，请换一个名字', 409)
    }
  }

  createChild(rawName) {
    if (this.workspace.children.length >= MAX_CHILDREN) {
      throw new UserError(`最多可以添加 ${MAX_CHILDREN} 个孩子`)
    }
    const name = cleanChildName(rawName)
    this.assertUniqueName(name)
    const child = {
      id: `child-${randomUUID()}`,
      name,
      isTest: false,
      createdAt: this.nowIso(),
    }
    // Create the child's isolated data directory and default state before
    // publishing the child in the workspace list.
    const store = new DictationStore({
      dataDir: this.childDir(child.id),
      timeZone: this.timeZone,
      now: this._now,
    })
    this._stores.set(child.id, store)
    this.workspace.children.push(child)
    this.workspace.activeChildId = child.id
    this.saveWorkspace()
    return child
  }

  selectChild(id) {
    const child = this.requireChildMeta(id)
    this.store(child.id)
    if (this.workspace.activeChildId !== child.id) {
      this.workspace.activeChildId = child.id
      this.saveWorkspace()
    }
    return child
  }

  renameChild(id, rawName) {
    const child = this.requireChildMeta(id)
    if (child.isTest) throw new UserError('测试孩子的名字固定为“测试孩子”')
    const name = cleanChildName(rawName)
    this.assertUniqueName(name, child.id)
    if (name !== child.name) {
      child.name = name
      this.saveWorkspace()
    }
    return child
  }

  deleteChild(id) {
    const child = this.requireChildMeta(id)
    if (child.isTest) throw new UserError('测试孩子会保留用于以后验证，不能删除')
    const remainingReal = this.workspace.children.filter((c) => c.id !== child.id && !c.isTest)
    if (!remainingReal.length) throw new UserError('至少需要保留一个孩子，不能删除最后一个孩子')
    const wasActive = this.workspace.activeChildId === child.id
    const dir = this.childDir(child.id)
    // Only ever delete a directory inside this workspace's children folder.
    if (path.dirname(dir) !== this.childrenDir || path.basename(dir) !== child.id) {
      throw new UserError('孩子数据目录不正确，已取消删除', 500)
    }
    if (fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true })
    this._stores.delete(child.id)
    this.workspace.children = this.workspace.children.filter((c) => c.id !== child.id)
    if (wasActive) {
      this.workspace.activeChildId = remainingReal[0].id
    }
    this.saveWorkspace()
    return child
  }

  resetTestChild(id) {
    const child = this.requireChildMeta(id)
    if (!child.isTest) throw new UserError('只能重置测试孩子的数据')
    const dir = this.childDir(child.id)
    if (path.dirname(dir) !== this.childrenDir || path.basename(dir) !== child.id) {
      throw new UserError('测试孩子数据目录不正确，已取消重置', 500)
    }
    this._stores.delete(child.id)
    if (fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true })
    this.store(child.id)
    return child
  }

  activeChildId() { return this.workspace.activeChildId }
}
