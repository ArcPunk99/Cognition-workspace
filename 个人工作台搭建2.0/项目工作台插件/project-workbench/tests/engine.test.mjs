import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import assert from 'node:assert/strict'
import { loadProject, listProjects, mutate, parseTable, readDoc, resolveVault } from '../tables.js'

const source = 'E:\\project\\Project'
const work = await fs.mkdtemp(path.join(os.tmpdir(), 'pw-engine-'))
const vault = path.join(work, 'vault')
const state = path.join(work, 'state')
await fs.mkdir(vault, { recursive: true })
await fs.mkdir(state, { recursive: true })
await fs.cp(path.join(source, '项目总表.md'), path.join(vault, '项目总表.md'))
await fs.cp(path.join(source, '个人工作台搭建2.0'), path.join(vault, '个人工作台搭建2.0'), { recursive: true })

const resolved = await resolveVault({ vaultPath: vault })
assert.equal(resolved, await fs.realpath(vault))

const projects = await listProjects(vault)
assert.ok(projects.length >= 3)
const p3 = projects.find((row) => row.id === 'P-003')
assert.equal(p3.available, true)
assert.ok(p3.counts.tasks >= 3)
assert.ok(p3.counts.confirmed >= 30)

const dir = '个人工作台搭建2.0'
const before = await loadProject(vault, dir)
assert.equal(before.project.标题, '个人工作台搭建2.0')
assert.ok(before.intents.length >= 7)
assert.ok(before.actions.length >= 7)
assert.ok(before.log.length > 10)

// 1. 新建意图
const intent = await mutate(vault, dir, state, { op: 'intent/new', text: '验证插件写入', source: '引擎自测' })
assert.match(intent.id, /^I-\d{3}$/)

// 2. 意图转行动（T-001 进行中）
const action = await mutate(vault, dir, state, {
  op: 'convert',
  id: intent.id,
  to: 'Action',
  task: 'T-001',
  goal: '跑通一次行动写入',
})
assert.match(action.id, /^A-\d{3}$/)
let model = await loadProject(vault, dir)
const converted = model.intents.find((row) => row.id === intent.id)
assert.equal(converted['状态'], '已转化')
assert.equal(converted['生成对象'], action.id)
assert.ok(model.actions.some((row) => row.id === action.id && row['目标'] === '跑通一次行动写入'))

// 3. 结束行动
await mutate(vault, dir, state, { op: 'action', id: action.id, to: '已完成' })
model = await loadProject(vault, dir)
assert.equal(model.actions.find((row) => row.id === action.id)['状态'], '已完成')

// 4. 结论候选与确认
const result = await mutate(vault, dir, state, {
  op: 'result/new',
  text: '插件能在不动原文的情况下写入新记录',
  category: '信息',
  task: 'T-001',
  basis: 'R-002',
})
await mutate(vault, dir, state, { op: 'result', id: result.id, to: '已确认', expected: '候选' })
model = await loadProject(vault, dir)
assert.equal(model.results.find((row) => row.id === result.id)['状态'], '已确认')

// 5. 资料与关联
const raw = await mutate(vault, dir, state, {
  op: 'raw',
  title: '引擎自测原文',
  origin: '自测',
  body: '这是一段测试原文。',
})
model = await loadProject(vault, dir)
const rawRow = model.raw.find((row) => row.id === raw.id)
assert.ok(rawRow)
assert.equal(await readDoc(vault, dir, rawRow['库中位置']), '这是一段测试原文。\n')
await mutate(vault, dir, state, { op: 'linkRaw', id: raw.id, action: action.id })
model = await loadProject(vault, dir)
assert.equal(model.raw.find((row) => row.id === raw.id)['关联 Action'], action.id)

// 6. 产物
const product = await mutate(vault, dir, state, {
  op: 'product',
  task: 'T-001',
  title: '引擎自测产物',
  goal: '验证产物入库',
  body: '# 自测\n\n产物正文。',
  basis: result.id,
})
model = await loadProject(vault, dir)
const productRow = model.products.find((row) => row.id === product.id)
assert.ok(productRow)
assert.ok(productRow['库中位置'].startsWith(`${dir}/制定最小循环流程/`))
assert.match(await readDoc(vault, dir, productRow['库中位置']), /产物正文/)

// 7. 任务状态迁移（任务页与任务清单同步）
await mutate(vault, dir, state, { op: 'finish', id: 'T-002' })
model = await loadProject(vault, dir)
assert.equal(model.tasks.find((row) => row.id === 'T-002')['状态'], '已完成')
const page = await fs.readFile(path.join(vault, dir, '优化理论框架文档', '优化理论框架文档.md'), 'utf8')
assert.match(page, /\|\s*状态\s*\|\s*已完成\s*\|/)

// 8. 前置任务校验：T-002 已完成，T-003 仍可启动；T-001 已在进行中不能再启动
await assert.rejects(() => mutate(vault, dir, state, { op: 'start', id: 'T-001' }), /当前状态不能启动/)

// 9. 外部编辑后写入：以盘上最新内容为基准，不丢外部改动
const target = path.join(vault, dir, '意图表.md')
const original = await fs.readFile(target, 'utf8')
await fs.writeFile(target, `${original}\n<!-- 外部编辑 -->\n`, 'utf8')
const extra = await mutate(vault, dir, state, { op: 'intent/new', text: '外部编辑后追加', source: '自测' })
const merged = await fs.readFile(target, 'utf8')
assert.match(merged, /<!-- 外部编辑 -->/)
assert.ok(merged.includes(extra.id))
assert.equal(parseTable(merged).rows.filter((row) => row.id === extra.id).length, 1)

// 10. 没有遗留日志文件
const pending = path.join(state, 'pending')
const leftovers = await fs.readdir(pending).catch(() => [])
assert.deepEqual(leftovers, [])

// 11. 原有行未被破坏
const after = await loadProject(vault, dir)
const beforeTasks = parseTable(await fs.readFile(path.join(source, dir, '任务清单.md'), 'utf8')).rows
const afterTasks = parseTable(await fs.readFile(path.join(vault, dir, '任务清单.md'), 'utf8')).rows
assert.equal(afterTasks.length, beforeTasks.length)
assert.equal(afterTasks[0]['标题'], beforeTasks[0]['标题'])
assert.ok(after.log.length > before.log.length)

console.log(JSON.stringify({ work, intent: intent.id, action: action.id, result: result.id, raw: raw.id, product: product.id }))


