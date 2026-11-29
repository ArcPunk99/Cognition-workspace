/**
 * 项目工作台的数据层：只读写盘上的 2.0 数据表。
 *
 * 表是唯一真相，这里不另存一套状态。每次写入都先与读到的原文比对，
 * 再原子替换；越出项目目录的路径一律拒绝。
 */
import fs from 'node:fs/promises'
import path from 'node:path'
import { createHash, randomUUID } from 'node:crypto'

export const TABLES = {
  tasks: '任务清单.md',
  intents: '意图表.md',
  results: '结论表.md',
  raw: '原始资料/原始资料表.md',
  products: '产物表.md',
  log: '操作日志.md',
}

export const DEFAULT_VAULT = 'E:\\project\\Project'
export const TASK_STATUS = ['待启动', '进行中', '暂停', '已完成']
export const RESULT_KINDS = ['事实', '信息', '已执行步骤', '认知']

const ACTION_HEADER =
  '| id | 所属 Task | 目标 | 状态 | 执行过程 | 形成时间 | 关联意图 |\n' +
  '|----|----|----|----|----|----|----|\n'

export function stamp() {
  return `${new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Shanghai' })} Asia/Shanghai`
}

/** 文件名用的紧凑时间戳，避免同一段会话里多份 Raw 重名。 */
export function compactStamp() {
  const now = new Date()
  const pad = (value) => String(value).padStart(2, '0')
  return `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`
}

export async function resolveVault(config) {
  const configured = config && typeof config.vaultPath === 'string' ? config.vaultPath.trim() : ''
  const value = configured || DEFAULT_VAULT
  const real = await fs.realpath(value)
  const stat = await fs.stat(real)
  if (!stat.isDirectory()) throw new Error(`工作台目录不是文件夹：${value}`)
  return real
}

/* ---------- 表格读写 ---------- */

const isSeparator = (line) => /^\s*\|[\s:|-]+\|\s*$/.test(line) && line.includes('-')

const cellsOf = (line) =>
  line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split(/(?<!\\)\|/)
    .map((cell) => cell.trim().replaceAll('\\|', '|'))

const lineOf = (cells) =>
  `| ${cells.map((value) => String(value ?? '').replace(/\r?\n/g, ' ').replaceAll('|', '\\|')).join(' | ')} |`

export function parseTable(text) {
  const source = String(text ?? '')
  const eol = source.includes('\r\n') ? '\r\n' : '\n'
  const lines = source.split(/\r?\n/)
  const start = lines.findIndex(
    (line, index) => line.trim().startsWith('|') && isSeparator(lines[index + 1] ?? ''),
  )
  if (start < 0) throw new Error('表头缺失，请检查 Markdown 文件')
  const keys = cellsOf(lines[start])
  const rows = []
  let end = start + 2
  for (; end < lines.length && lines[end].trim().startsWith('|'); end++) {
    const cells = cellsOf(lines[end])
    if (cells.length !== keys.length) throw new Error(`表格列数不一致：第 ${end + 1} 行`)
    rows.push(Object.fromEntries(keys.map((key, index) => [key, cells[index]])))
  }
  return {
    keys,
    rows,
    start,
    end,
    edit(row, add) {
      if (add) {
        lines.splice(end, 0, lineOf(keys.map((key) => row[key])))
      } else {
        const at = rows.findIndex((item) => item.id === row.id)
        if (at < 0) throw new Error(`记录不存在：${row.id}`)
        lines[start + 2 + at] = lineOf(keys.map((key) => row[key]))
      }
      return lines.join(eol)
    },
  }
}

export function nextId(rows, prefix) {
  let max = 0
  for (const row of rows) {
    const match = String(row.id ?? '').match(new RegExp(`^${prefix}-(\\d+)$`))
    if (match) max = Math.max(max, Number(match[1]))
  }
  return `${prefix}-${String(max + 1).padStart(3, '0')}`
}

/* ---------- 取值与路径 ---------- */

export function text(value) {
  return typeof value === 'string' ? value.trim() : ''
}

export function clean(value, max = 1600, label = '内容') {
  const result = text(value)
  if (!result) throw new Error(`请填写${label}`)
  if (result.length > max) throw new Error(`${label}过长（最多 ${max} 字）`)
  return result
}

export function optional(value, max = 1600, label = '内容') {
  const result = text(value)
  if (!result) return ''
  if (result.length > max) throw new Error(`${label}过长（最多 ${max} 字）`)
  return result
}

export function segment(value) {
  const name = text(value)
  if (!name) throw new Error('名称不能为空')
  if (name.length > 100) throw new Error('名称过长')
  if (name.startsWith('.') || /[. ]$/.test(name)) throw new Error(`名称不能以点或空格结尾：${name}`)
  if (/[<>:"/\\|?*\x00-\x1f]/.test(name)) throw new Error(`名称含有不能用于文件名的字符：${name}`)
  if (/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i.test(name)) throw new Error(`名称是系统保留名：${name}`)
  return name
}

const inside = (base, target) => {
  const prefix = base.endsWith(path.sep) ? base : base + path.sep
  return target === base || target.startsWith(prefix)
}

async function assertNoSymlink(base, relative) {
  let current = base
  for (const part of relative.split(/[\\/]/).filter(Boolean)) {
    current = path.join(current, part)
    const stat = await fs.lstat(current).catch((error) => {
      if (error.code === 'ENOENT') return null
      throw error
    })
    if (stat?.isSymbolicLink()) throw new Error('请使用库内实际文件，不要用符号链接')
    if (!stat) break
  }
}

export async function joinInside(base, relative) {
  const target = path.resolve(base, String(relative ?? ''))
  if (!inside(base, target)) throw new Error(`路径超出项目目录：${relative}`)
  await assertNoSymlink(base, path.relative(base, target))
  return target
}

export async function readText(file) {
  try {
    const value = await fs.readFile(file, 'utf8')
    return value.charCodeAt(0) === 0xfeff ? value.slice(1) : value
  } catch (error) {
    if (error.code === 'ENOENT') return null
    throw error
  }
}

async function writeAtomic(file, content) {
  await fs.mkdir(path.dirname(file), { recursive: true })
  const temp = `${file}.${process.pid}.${randomUUID()}.tmp`
  await fs.writeFile(temp, content, 'utf8')
  await fs.rename(temp, file)
}

/* ---------- 项目与模型 ---------- */

export async function projectTable(vault) {
  const source = await readText(path.join(vault, '项目总表.md'))
  if (source === null) return []
  const table = parseTable(source)
  return table.rows.map((row) => ({ ...row, dir: text(row['项目目录']).replace(/\/+$/, '') }))
}

export async function projectRoot(vault, dir) {
  const target = path.resolve(vault, String(dir))
  if (!inside(vault, target) || target === vault) throw new Error('项目目录无效')
  const real = await fs.realpath(target)
  if (!inside(vault, real) || real === vault) throw new Error('项目目录超出工作台')
  return real
}

export const taskDir = (task) => text(task['任务目录']).replace(/\/+$/, '')
export const taskFile = (task) => `${taskDir(task)}/${segment(task['标题'])}.md`
export const actionsFile = (task) => `${taskDir(task)}/行动表.md`

async function rowsOf(read, relative) {
  const source = await read(relative)
  return source === null ? [] : parseTable(source).rows
}

/** 用给定的 read(relative) 读出整个项目模型。 */
export async function readModel(read) {
  const model = {}
  for (const [key, relative] of Object.entries(TABLES)) {
    if (key === 'log') continue
    model[key] = await rowsOf(read, relative)
  }
  model.actions = []
  for (const task of model.tasks) {
    const source = await read(actionsFile(task)).catch(() => null)
    if (source === null) continue
    for (const row of parseTable(source).rows) {
      model.actions.push({ ...row, '所属 Task': row['所属 Task'] || task.id })
    }
  }
  const log = await read(TABLES.log).catch(() => null)
  model.log = log === null ? [] : parseTable(log).rows
  return model
}

export async function loadProject(vault, dir) {
  const root = await projectRoot(vault, dir)
  const read = async (relative) => readText(await joinInside(root, relative))
  const model = await readModel(read)
  const rows = await projectTable(vault)
  model.project = rows.find((row) => row.dir === text(dir).replace(/\/+$/, '')) ?? null
  if (!model.project) throw new Error(`项目总表里没有登记这个目录：${dir}`)
  model.dir = model.project.dir
  return model
}

export async function countProject(vault, dir) {
  const root = await projectRoot(vault, dir)
  const read = async (relative) => readText(await joinInside(root, relative))
  const [tasks, results, raw, products] = await Promise.all([
    rowsOf(read, TABLES.tasks),
    rowsOf(read, TABLES.results),
    rowsOf(read, TABLES.raw),
    rowsOf(read, TABLES.products),
  ])
  return {
    tasks: tasks.length,
    running: tasks.filter((row) => row['状态'] === '进行中').length,
    confirmed: results.filter((row) => row['状态'] === '已确认').length,
    candidates: results.filter((row) => row['状态'] === '候选').length,
    raw: raw.length,
    products: products.length,
  }
}

export async function listProjects(vault) {
  const rows = await projectTable(vault)
  const projects = []
  for (const row of rows) {
    let counts = null
    let available = false
    try {
      const root = await projectRoot(vault, row.dir)
      available = (await readText(path.join(root, TABLES.tasks))) !== null
      if (available) counts = await countProject(vault, row.dir)
    } catch {
      available = false
    }
    projects.push({ ...row, available, counts })
  }
  return projects
}

/* ---------- 事务 ---------- */

const locks = new Map()

export function transact(vault, dir, stateDir, fn) {
  const key = `${vault}\u0000${dir}`
  const previous = locks.get(key) ?? Promise.resolve()
  const work = previous.catch(() => {}).then(() => runTransaction(vault, dir, stateDir, fn))
  locks.set(key, work)
  const release = () => {
    if (locks.get(key) === work) locks.delete(key)
  }
  work.then(release, release)
  return work
}

async function runTransaction(vault, dir, stateDir, fn) {
  const root = await projectRoot(vault, dir)
  const journal = path.join(
    stateDir,
    'pending',
    `${createHash('sha1').update(root).digest('hex').slice(0, 16)}.json`,
  )
  const changes = new Map()
  const read = async (relative) => {
    const key = String(relative).replaceAll('\\', '/')
    if (changes.has(key)) return changes.get(key).after
    return readText(await joinInside(root, key))
  }
  const write = async (relative, after) => {
    const key = String(relative).replaceAll('\\', '/')
    const before = changes.has(key)
      ? changes.get(key).before
      : await readText(await joinInside(root, key))
    changes.set(key, { before, after: String(after) })
  }
  const edit = async (relative, row, add = false) => {
    const source = await read(relative)
    if (source === null) throw new Error(`缺少文件：${relative}`)
    await write(relative, parseTable(source).edit(row, add))
  }

  const interrupted = await readText(journal)
  if (interrupted) {
    const entries = JSON.parse(interrupted)
    for (const [relative, entry] of Object.entries(entries)) {
      await writeAtomic(await joinInside(root, relative), entry.after)
    }
    await fs.unlink(journal)
  }

  const model = await readModel(read)
  const table = await projectTable(vault)
  model.project = table.find((row) => row.dir === String(dir).replace(/\/+$/, '')) ?? null
  if (!model.project) throw new Error(`项目总表里没有登记这个目录：${dir}`)
  model.dir = model.project.dir

  const result = await fn({ model, read, write, edit, root, dir: model.dir })

  if (changes.size) {
    for (const [relative, change] of changes) {
      const current = await readText(await joinInside(root, relative))
      if (current === change.after) continue
      if (current !== change.before) throw new Error(`文件已被其他编辑修改，请先刷新：${relative}`)
    }
    const payload = Object.fromEntries([...changes])
    await fs.mkdir(path.dirname(journal), { recursive: true })
    await fs.writeFile(journal, JSON.stringify(payload), { flag: 'wx' })
    for (const [relative, change] of changes) {
      const target = await joinInside(root, relative)
      const current = await readText(target)
      if (current === change.after) continue
      await writeAtomic(target, change.after)
    }
    await fs.unlink(journal)
  }

  return result
}

/* ---------- 语义操作 ---------- */

export async function mutate(vault, dir, stateDir, change) {
  const op = text(change?.op)
  return transact(vault, dir, stateDir, async ({ model, read, write, edit }) => {
    const project = model.project
    const pid = project.id
    const time = stamp()
    const taskOf = (id) => model.tasks.find((row) => row.id === id)
    const task = change?.task ? taskOf(change.task) : null
    if (change?.task && !task) throw new Error('找不到所选任务')

    const log = async (action, object, detail) => {
      const source = await read(TABLES.log)
      if (source === null) throw new Error('缺少操作日志.md')
      await edit(TABLES.log, { 时间: time, 操作者: '项目工作台', 动作: action, 对象: object, 说明: detail }, true)
    }

    const writeTaskStatus = async (target, status) => {
      const relative = taskFile(target)
      const source = await read(relative)
      if (source === null) throw new Error(`任务页不存在：${relative}`)
      if (!/^\|\s*状态\s*\|[^|\n]*\|/m.test(source)) throw new Error('任务页缺少状态字段')
      await write(relative, source.replace(/^\|\s*状态\s*\|[^|\n]*\|/m, `| 状态 | ${status} |`))
    }

    const appendAction = async (target, row) => {
      const relative = actionsFile(target)
      if ((await read(relative)) === null) await write(relative, `# 行动表\n\n${ACTION_HEADER}`)
      await edit(relative, row, true)
    }

    const saveRaw = async ({ title, origin, body, taskId, intent, action }) => {
      const name = segment(clean(title, 80, '资料标题'))
      const existing = model.raw.find(
        (row) => row['标题或简述'] === name && row['来源'] === origin,
      )
      if (existing) {
        const relative = text(existing['库中位置'])
        if ((await read(relative)) === body) return existing.id
        throw new Error('已有同名资料，请核对原件或版本')
      }
      const id = nextId(model.raw, 'R')
      const relative = `原始资料/${id} ${name}.md`
      if ((await read(relative)) !== null) throw new Error('目标文件已存在：' + relative)
      await write(relative, body.endsWith('\n') ? body : `${body}\n`)
      const row = {
        id,
        所属项目: pid,
        形态: '文本',
        标题或简述: name,
        来源: origin,
        到达时间: time,
        库中位置: relative,
        关联意图: optional(intent, 100),
        '关联 Action': optional(action, 100),
      }
      await edit(TABLES.raw, row, true)
      model.raw.push(row)
      await log('登记资料', id, relative)
      return id
    }

    if (op === 'intent/new') {
      const body = clean(change.text, 4000, '意图内容')
      const row = {
        id: nextId(model.intents, 'I'),
        所属项目: pid,
        '所属 Task': change.task || '',
        意图本身: body,
        状态: '候选',
        生成对象: '',
        来源或依据: optional(change.source, 1000) || '项目工作台录入',
        形成时间: time,
      }
      await edit(TABLES.intents, row, true)
      await log('登记意图候选', row.id, body.slice(0, 80))
      return { id: row.id }
    }

    if (op === 'result/new') {
      const body = clean(change.text, 4000, '结论内容')
      const kind = RESULT_KINDS.includes(change.category) ? change.category : '信息'
      const row = {
        id: nextId(model.results, 'K'),
        所属项目: pid,
        '所属 Task': change.task || '',
        种类: kind,
        结论本身: body,
        依据: optional(change.basis, 500),
        生长自: optional(change.growth, 500),
        形成时间: time,
        状态: '候选',
        '关联 Action': optional(change.action, 100),
        关联意图: optional(change.intent, 100),
      }
      await edit(TABLES.results, row, true)
      await log('登记结论候选', row.id, body.slice(0, 80))
      return { id: row.id }
    }

    if (op === 'propose') {
      const items = Array.isArray(change.items) ? change.items : []
      if (!items.length) throw new Error('没有提交候选')
      if (items.length > 20) throw new Error('一次最多提交 20 条候选')
      const source = optional(change.source, 500) || '对话中被识别'
      const ids = []
      let quoteRaw = null
      for (const item of items) {
        if (!item || !['意图', '结论'].includes(item.kind)) throw new Error('候选类型无效')
        const body = clean(item.text, 4000, '候选内容')
        if (item.kind === '意图') {
          const existing = model.intents.find(
            (row) => row['意图本身'] === body && row['所属 Task'] === (change.task || ''),
          )
          if (existing) {
            ids.push(existing.id)
            continue
          }
          const row = {
            id: nextId(model.intents, 'I'),
            所属项目: pid,
            '所属 Task': change.task || '',
            意图本身: body,
            状态: '候选',
            生成对象: '',
            来源或依据: source,
            形成时间: time,
          }
          await edit(TABLES.intents, row, true)
          model.intents.push(row)
          await log('登记意图候选', row.id, body.slice(0, 80))
          ids.push(row.id)
          continue
        }
        const kind = RESULT_KINDS.includes(item.category) ? item.category : '信息'
        let basis = optional(item.basis, 500)
        if (!basis && text(change.quote)) {
          if (quoteRaw === null) {
            quoteRaw = await saveRaw({
              title: `DSH 发言 ${compactStamp()}`,
              origin: source,
              body: text(change.quote),
              taskId: change.task,
              intent: change.intent,
              action: change.action,
            })
          }
          basis = quoteRaw
        }
        const row = {
          id: nextId(model.results, 'K'),
          所属项目: pid,
          '所属 Task': change.task || '',
          种类: kind,
          结论本身: body,
          依据: basis,
          生长自: optional(item.growth, 500),
          形成时间: time,
          状态: '候选',
          '关联 Action': optional(change.action, 100),
          关联意图: optional(change.intent, 100),
        }
        await edit(TABLES.results, row, true)
        model.results.push(row)
        await log('登记结论候选', row.id, body.slice(0, 80))
        ids.push(row.id)
      }
      return { ids }
    }

    if (op === 'start') {
      const target = taskOf(change.id)
      if (!target) throw new Error('找不到任务')
      if (!['待启动', '暂停'].includes(target['状态'])) throw new Error('当前状态不能启动')
      if (target['前置任务']) {
        const dependency = taskOf(target['前置任务'])
        if (!dependency || dependency['状态'] !== '已完成') throw new Error('前置任务尚未结束')
      }
      await writeTaskStatus(target, '进行中')
      await edit(TABLES.tasks, { ...target, 状态: '进行中' })
      await log('启动任务', target.id, target['标题'])
      return { id: target.id, status: '进行中' }
    }

    if (op === 'finish') {
      const target = taskOf(change.id)
      if (!target) throw new Error('找不到任务')
      if (target['状态'] === '已完成') throw new Error('任务已经结束')
      await writeTaskStatus(target, '已完成')
      await edit(TABLES.tasks, { ...target, 状态: '已完成' })
      await log('确认任务结束', target.id, target['标题'])
      return { id: target.id, status: '已完成' }
    }

    if (op === 'result') {
      const row = model.results.find((item) => item.id === change.id)
      if (!row) throw new Error('找不到结论')
      if (change.expected && change.expected !== row['状态']) throw new Error('记录状态已变化，请刷新')
      if (row['状态'] !== '候选') throw new Error('只有候选结论可以确认或否认')
      if (!['已确认', '已否认'].includes(change.to)) throw new Error('请选择确认或否认')
      await edit(TABLES.results, { ...row, 状态: change.to })
      await log(change.to === '已确认' ? '确认结论' : '否认结论', row.id, row['结论本身'].slice(0, 80))
      return { id: row.id, status: change.to }
    }

    if (op === 'action') {
      const row = model.actions.find((item) => item.id === change.id)
      if (!row) throw new Error('找不到行动')
      const owner = taskOf(row['所属 Task'])
      if (!owner) throw new Error('行动所属任务已不存在')
      if (!['候选', '进行中'].includes(row['状态'])) throw new Error('当前状态不能推进行动')
      const to = row['状态'] === '候选' ? '进行中' : '已完成'
      if (change.to && change.to !== to) throw new Error('当前状态不能该操作')
      await edit(actionsFile(owner), { ...row, 状态: to })
      await log(to === '进行中' ? '开始行动' : '结束行动', row.id, row['目标'].slice(0, 80))
      return { id: row.id, status: to }
    }

    if (op === 'closeIntent') {
      const row = model.intents.find((item) => item.id === change.id)
      if (!row) throw new Error('找不到意图')
      if (row['状态'] === '已完成') throw new Error('意图已经关闭')
      await edit(TABLES.intents, { ...row, 状态: '已完成' })
      await log('关闭意图', row.id, row['意图本身'].slice(0, 80))
      return { id: row.id, status: '已完成' }
    }

    if (op === 'convert') {
      const row = model.intents.find((item) => item.id === change.id)
      if (!row) throw new Error('找不到意图')
      if (row['状态'] !== '候选') throw new Error('只有候选意图可以转化')
      const goal = clean(change.goal, 2000, '目标')
      if (change.to === 'Action') {
        const owner = taskOf(change.task)
        if (!owner || owner['状态'] !== '进行中') throw new Error('请选择一个进行中的任务')
        const id = nextId(model.actions, 'A')
        const actionRow = {
          id,
          '所属 Task': owner.id,
          目标: goal,
          状态: '进行中',
          执行过程: '',
          形成时间: time,
          关联意图: row.id,
        }
        await appendAction(owner, actionRow)
        await edit(TABLES.intents, { ...row, 状态: '已转化', '所属 Task': owner.id, 生成对象: id })
        await log('意图转行动', row.id, `${id} ${goal.slice(0, 60)}`)
        return { id }
      }
      if (change.to === 'Task') {
        const title = segment(clean(change.title, 80, '任务名称'))
        const id = nextId(model.tasks, 'T')
        if (model.tasks.some((item) => item['标题'] === title)) throw new Error('同名任务已存在')
        const prior = optional(change.prior, 50)
        if (prior && !taskOf(prior)) throw new Error('找不到前置任务')
        const row2 = {
          id,
          所属项目: pid,
          标题: title,
          目标: goal,
          状态: '待启动',
          前置任务: prior,
          关联意图: row.id,
          形成时间: time,
          任务目录: `${title}/`,
        }
        const page = [
          `# ${title}`,
          '',
          '| 字段 | 内容 |',
          '|----|----|',
          ...Object.entries(row2).map(([key, value]) => `| ${key} | ${String(value).replaceAll('|', '\\|')} |`),
          '',
        ].join('\n')
        await write(`${title}/${title}.md`, page)
        await write(`${title}/行动表.md`, `# 行动表\n\n${ACTION_HEADER}`)
        await edit(TABLES.tasks, row2, true)
        await edit(TABLES.intents, { ...row, 状态: '已转化', '所属 Task': '', 生成对象: id })
        await log('意图转任务', row.id, `${id} ${title}`)
        return { id }
      }
      throw new Error('请选择生成对象')
    }

    if (op === 'raw') {
      const title = clean(change.title, 80, '资料标题')
      const origin = optional(change.origin, 1000) || '项目工作台录入'
      const body = clean(change.body, 1500000, '原文')
      const id = await saveRaw({
        title,
        origin,
        body,
        taskId: change.task,
        intent: change.intent,
        action: change.action,
      })
      return { id }
    }

    if (op === 'linkRaw') {
      const row = model.raw.find((item) => item.id === change.id)
      if (!row) throw new Error('资料不存在')
      const action = change.action ? model.actions.find((item) => item.id === change.action) : null
      const intent = change.intent ? model.intents.find((item) => item.id === change.intent) : null
      if (!action && !intent) throw new Error('请选择需要关联的行动或意图')
      if (row['关联 Action'] && action && row['关联 Action'] !== action.id) throw new Error('已有不同的行动关联，请核对')
      if (row['关联意图'] && intent && row['关联意图'] !== intent.id) throw new Error('已有不同的意图关联，请核对')
      const patch = {
        ...row,
        '关联 Action': action?.id || row['关联 Action'] || '',
        关联意图: intent?.id || row['关联意图'] || '',
      }
      await edit(TABLES.raw, patch)
      await log('确认资料关联', row.id, [action?.id, intent?.id].filter(Boolean).join('、'))
      return { id: row.id }
    }

    if (op === 'product') {
      const owner = taskOf(change.task)
      if (!owner) throw new Error('请选择产物所服务的任务')
      const title = segment(clean(change.title, 80, '产物标题'))
      const goal = clean(change.goal, 2000, '服务目标')
      const body = clean(change.body, 1500000, '产物正文')
      const id = nextId(model.products, 'Y')
      const relative = `${taskDir(owner)}/${id} ${title}.md`
      if ((await read(relative)) !== null) throw new Error('目标文件已存在：' + relative)
      await write(relative, body.endsWith('\n') ? body : `${body}\n`)
      const row = {
        id,
        所属项目: pid,
        '所属 Task': owner.id,
        服务目标: goal,
        标题: title,
        库中位置: `${model.dir}/${relative}`,
        引用的结论: optional(change.basis, 500),
        生长自: '',
        形成时间: time,
        '关联 Action': optional(change.action, 100),
        关联意图: optional(change.intent, 100),
      }
      await edit(TABLES.products, row, true)
      await log('保存产物', id, row['库中位置'])
      return { id }
    }

    throw new Error('未知操作：' + op)
  })
}

export async function readDoc(vault, dir, relative) {
  const root = await projectRoot(vault, dir)
  const cleaned = text(relative).replace(/^\/+/, '')
  const prefix = `${text(dir).replace(/\/+$/, '')}/`
  const pathInProject = cleaned.startsWith(prefix) ? cleaned.slice(prefix.length) : cleaned
  const file = await joinInside(root, pathInProject)
  const source = await readText(file)
  if (source === null) throw new Error('原文暂未落库：' + relative)
  return source
}
