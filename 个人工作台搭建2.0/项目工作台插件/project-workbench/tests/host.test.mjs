import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import assert from 'node:assert/strict'

const source = 'E:\\project\\Project'
const work = await fs.mkdtemp(path.join(os.tmpdir(), 'pw-host-'))
const vault = path.join(work, 'vault')
await fs.mkdir(vault, { recursive: true })
await fs.cp(path.join(source, '项目总表.md'), path.join(vault, '项目总表.md'))
await fs.cp(path.join(source, '个人工作台搭建2.0'), path.join(vault, '个人工作台搭建2.0'), { recursive: true })
process.env.DSH_HOME = path.join(work, 'home')
await fs.mkdir(process.env.DSH_HOME, { recursive: true })

const plugin = await import('../index.js')

function makeContext() {
  const state = { route: null, listeners: {}, tools: [] }
  const ctx = {
    effect(fn) {
      const dispose = fn()
      return typeof dispose === 'function' ? dispose : () => {}
    },
    on(name, fn) {
      state.listeners[name] = fn
      return () => {}
    },
    get(name) {
      if (name === 'agents') return { list: () => [] }
      if (name === 'agentPresets') return { list: async () => [] }
      return undefined
    },
    systemPrompt: { section: () => () => {} },
    tools: { register: () => () => {} },
    connection: {
      fetch: {
        register(value) {
          state.route = value
          return async () => {}
        },
      },
    },
    workspaceRegistry: { resolveByPath: async () => undefined, create: async () => ({ id: 'w' }), archiveSession: async () => {} },
    sessionController: {
      create: async () => ({ sessionId: 'session-x' }),
      resolveAgent: async () => ({ agent: fakeAgent }),
      events: async () => ({
        records: [{ type: 'event', event: { type: 'user/message', seq: 7, data: { content: [{ type: 'text', text: '这条判断请记下来' }] } } }],
      }),
    },
    sessionTitle: { rename: async () => ({}) },
  }
  const fakeAgent = {
    id: 'session-x',
    session: {},
    ctx: {
      tools: {
        register(definition) {
          state.tools.push(definition)
          return () => {}
        },
      },
      systemPrompt: { section: () => () => {} },
    },
  }
  return { ctx, state, agent: fakeAgent }
}

const first = makeContext()
await plugin.apply(first.ctx, { vaultPath: vault })
const route = first.state.route
assert.ok(route, 'fetch route registered')
assert.equal(route.path, '/api/project-workbench')
assert.deepEqual(route.methods, ['POST'])

const call = async (payload) => {
  const response = await route.fetch(
    new Request('http://127.0.0.1/api/project-workbench', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  )
  return response.json()
}

const overview = await call({ op: 'overview' })
assert.equal(overview.ok, true)
assert.ok(overview.value.projects.length >= 3)
assert.equal(overview.value.projects.find((row) => row.id === 'P-003').available, true)

const project = await call({ op: 'project', dir: '个人工作台搭建2.0' })
assert.equal(project.ok, true)
assert.equal(project.value.project.id, 'P-003')
assert.ok(project.value.tasks.length >= 3)
assert.ok(project.value.actions.length >= 7)
assert.ok(project.value.log.length > 5)

const doc = await call({ op: 'doc', dir: '个人工作台搭建2.0', rel: '原始资料/个人工作台理论框架：阶段性讨论成果.md' })
assert.equal(doc.ok, true)
assert.match(doc.value.text, /个人工作台/)

const created = await call({ op: 'change', dir: '个人工作台搭建2.0', change: { op: 'intent/new', text: '通过 Host 接口写入', source: '接口自测' } })
assert.equal(created.ok, true)
assert.match(created.value.id, /^I-\d{3}$/)

const missing = await call({ op: 'nope' })
assert.equal(missing.ok, false)
assert.match(missing.error, /未知接口/)

const bad = await call({ op: 'change', dir: '个人工作台搭建2.0', change: { op: 'start', id: 'T-999' } })
assert.equal(bad.ok, false)
assert.match(bad.error, /找不到任务/)

// 绑定后的 Agent 半：工具与系统提示
const storeFile = path.join(process.env.DSH_HOME, 'project-workbench', 'discussions.json')
await fs.mkdir(path.dirname(storeFile), { recursive: true })
await fs.writeFile(
  storeFile,
  JSON.stringify({
    'session-x': { projectId: 'P-003', dir: '个人工作台搭建2.0', task: 'T-001', title: '流程自测', at: Date.now() },
  }),
  'utf8',
)

const second = makeContext()
await plugin.apply(second.ctx, { vaultPath: vault })
assert.equal(typeof second.state.listeners['agent/created'], 'function')
second.state.listeners['agent/created']({ agent: second.agent })
assert.equal(second.state.tools.length, 4)
assert.deepEqual(
  second.state.tools.map((tool) => tool.name).sort(),
  ['workbench_propose', 'workbench_save_product', 'workbench_save_raw', 'workbench_status'],
)

const propose = second.state.tools.find((tool) => tool.name === 'workbench_propose')
const proposed = await propose.execute(
  {
    items: [
      { kind: '结论', text: '插件工具能把对话里的判断登记为候选', category: '信息' },
      { kind: '结论', text: '同一轮里的多条候选共用一份原话', category: '认知' },
      { kind: '意图', text: '再补一条界面说明' },
    ],
  },
  { agent: second.agent },
)
assert.match(proposed.summary, /已登记候选/)

const status = second.state.tools.find((tool) => tool.name === 'workbench_status')
const statusOut = await status.execute({}, { agent: second.agent })
assert.match(statusOut.summary, /P-003/)
assert.match(statusOut.summary, /T-001/)

const afterTools = await call({ op: 'project', dir: '个人工作台搭建2.0' })
const proposedRow = afterTools.value.results.find((row) => row['结论本身'] === '插件工具能把对话里的判断登记为候选')
assert.ok(proposedRow, '候选结论写入结论表')
assert.equal(proposedRow['状态'], '候选')
assert.match(proposedRow['依据'], /^R-\d{3}$/)
const sibling = afterTools.value.results.find((row) => row['结论本身'] === '同一轮里的多条候选共用一份原话')
assert.equal(sibling['依据'], proposedRow['依据'])
assert.equal(afterTools.value.raw.filter((row) => row.id === proposedRow['依据']).length, 1)
assert.ok(afterTools.value.intents.some((row) => row['意图本身'] === '再补一条界面说明'))

const unbound = second.state.tools.find((tool) => tool.name === 'workbench_status')
await assert.rejects(() => propose.execute({ items: [] }, { agent: { id: 'other' } }), /没有绑定/)

console.log(JSON.stringify({ work, intent: created.value.id, result: proposedRow.id }))


