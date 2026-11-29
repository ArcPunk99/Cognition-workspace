/**
 * 项目工作台 Client 半：侧栏一个图标 + 中央整页面板。
 * 只读 Host 的 /api/project-workbench；页面本身不存工作台状态。
 */
window.__ModuleLoader__.load({
  id: '@local/project-workbench',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useCallback, useEffect, useMemo, useRef, useState } = React

    const TABS = [
      { key: 'intents', label: '意图' },
      { key: 'results', label: '结论' },
      { key: 'actions', label: '行动' },
      { key: 'raw', label: '资料' },
      { key: 'products', label: '产物' },
      { key: 'log', label: '日志' },
    ]
    const RESULT_KINDS = ['事实', '信息', '已执行步骤', '认知']

    const CSS = `
.pw-root{display:flex;flex-direction:column;height:100%;min-height:0;overflow:hidden;box-sizing:border-box;
  background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);
  font:13px/1.55 ui-sans-serif,system-ui,-apple-system,"Segoe UI","Microsoft YaHei",sans-serif}
.pw-top{display:flex;align-items:center;gap:10px;padding:12px 18px;border-bottom:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1)}
.pw-top .pw-title{font-size:15px;font-weight:600;letter-spacing:.01em}
.pw-top .pw-path{flex:1;min-width:0;color:var(--dsw-alias-label-secondary);font-size:12px;
  font-family:ui-monospace,SFMono-Regular,Consolas,monospace;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pw-body{flex:1;min-height:0;display:flex}
.pw-nav{width:224px;flex:none;border-right:1px solid var(--dsw-alias-border-l1);overflow:auto;padding:10px}
.pw-navitem{display:block;width:100%;text-align:left;appearance:none;border:1px solid transparent;background:transparent;
  color:inherit;font:inherit;border-radius:8px;padding:8px 10px;cursor:pointer;margin-bottom:3px}
.pw-navitem:hover{background:var(--dsw-alias-bg-layer-1)}
.pw-navitem[data-on="1"]{background:var(--dsw-alias-bg-layer-2);border-color:var(--dsw-alias-border-l2)}
.pw-navname{display:block;font-weight:560;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pw-navmeta{display:block;color:var(--dsw-alias-label-secondary);font-size:11px;margin-top:1px}
.pw-main{flex:1;min-width:0;overflow:auto;padding:18px 22px 48px}
.pw-status{display:flex;align-items:center;gap:10px;min-height:18px;margin-bottom:10px;font-size:12px;color:var(--dsw-alias-label-secondary)}
.pw-status[data-tone="error"]{color:var(--dsw-alias-state-error-primary)}
.pw-status[data-tone="ok"]{color:var(--dsw-alias-state-success-primary)}
.pw-h1{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap;margin:0 0 4px}
.pw-h1 b{font-size:18px;font-weight:640}
.pw-h1 .pw-id{font-family:ui-monospace,SFMono-Regular,Consolas,monospace;color:var(--dsw-alias-label-secondary);font-size:12px}
.pw-desc{margin:2px 0 14px;color:var(--dsw-alias-label-secondary);white-space:pre-wrap}
.pw-cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:10px;margin:12px 0 22px}
.pw-card{border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);border-radius:10px;padding:12px 14px}
.pw-card b{font-weight:600}
.pw-nums{display:flex;gap:14px;margin-top:8px;flex-wrap:wrap}
.pw-num{display:flex;flex-direction:column;font-variant-numeric:tabular-nums}
.pw-num strong{font-size:17px;font-weight:640}
.pw-num span{font-size:11px;color:var(--dsw-alias-label-secondary)}
.pw-taskbar{display:flex;gap:6px;flex-wrap:wrap;margin:10px 0}
.pw-pill{appearance:none;border:1px solid var(--dsw-alias-border-l1);background:transparent;color:var(--dsw-alias-label-secondary);
  font:inherit;font-size:12px;border-radius:999px;padding:4px 11px;cursor:pointer;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pw-pill:hover{background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary)}
.pw-pill[data-on="1"]{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary);background:var(--dsw-alias-bg-layer-1)}
.pw-disc{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:8px 0;border-top:1px solid var(--dsw-alias-border-l1);border-bottom:1px solid var(--dsw-alias-border-l1);margin:10px 0}
.pw-disc .pw-label{color:var(--dsw-alias-label-secondary);font-size:12px}
.pw-chip{appearance:none;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);color:inherit;
  font:inherit;font-size:12px;border-radius:6px;padding:3px 9px;cursor:pointer;max-width:260px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pw-chip:hover{border-color:var(--dsw-alias-border-l2)}
.pw-taskbox{border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);border-radius:10px;padding:12px 14px;margin:12px 0 16px}
.pw-taskbox .pw-row{display:flex;gap:10px;font-size:12.5px;padding:2px 0}
.pw-taskbox .pw-row label{flex:none;width:58px;color:var(--dsw-alias-label-secondary)}
.pw-taskbox .pw-row div{flex:1;min-width:0;white-space:pre-wrap;word-break:break-word}
.pw-tabs{display:flex;gap:2px;border-bottom:1px solid var(--dsw-alias-border-l1);margin-bottom:10px;flex-wrap:wrap}
.pw-tab{appearance:none;border:0;border-bottom:2px solid transparent;background:transparent;color:var(--dsw-alias-label-secondary);
  font:inherit;padding:8px 12px;cursor:pointer}
.pw-tab:hover{color:var(--dsw-alias-label-primary)}
.pw-tab[data-on="1"]{color:var(--dsw-alias-brand-primary);border-bottom-color:var(--dsw-alias-brand-primary);font-weight:600}
.pw-tab span{font-size:11px;opacity:.75;margin-left:4px}
.pw-toolbar{display:flex;gap:8px;align-items:center;margin:0 0 10px;flex-wrap:wrap}
.pw-item{border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);border-radius:10px;padding:11px 13px;margin-bottom:8px}
.pw-itemhead{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.pw-item .pw-id{font-family:ui-monospace,SFMono-Regular,Consolas,monospace;font-size:11.5px;color:var(--dsw-alias-label-secondary)}
.pw-itemtitle{font-weight:560;min-width:0}
.pw-text{margin:6px 0 0;white-space:pre-wrap;word-break:break-word}
.pw-fields{display:grid;grid-template-columns:max-content 1fr;gap:2px 12px;margin:8px 0 0;font-size:12px}
.pw-fields dt{color:var(--dsw-alias-label-secondary)}
.pw-fields dd{margin:0;min-width:0;word-break:break-word;white-space:pre-wrap}
.pw-actions{display:flex;gap:6px;flex-wrap:wrap;margin-top:9px}
.pw-btn{appearance:none;border:1px solid var(--dsw-alias-border-l2);background:transparent;color:var(--dsw-alias-label-secondary);
  border-radius:6px;padding:3px 9px;font:inherit;font-size:12px;cursor:pointer;white-space:nowrap}
.pw-btn:hover{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}
.pw-btn[data-kind="primary"]{background:var(--dsw-alias-brand-primary);border-color:transparent;color:#fff}
.pw-btn[data-kind="primary"]:hover{opacity:.9;background:var(--dsw-alias-brand-primary);color:#fff}
.pw-btn:disabled{opacity:.45;cursor:default}
.pw-tag{border:1px solid var(--dsw-alias-border-l1);border-radius:999px;padding:0 7px;font-size:11px;color:var(--dsw-alias-label-secondary);white-space:nowrap}
.pw-tag[data-tone="good"]{color:var(--dsw-alias-state-success-primary)}
.pw-tag[data-tone="warn"]{color:var(--dsw-alias-state-warn-primary)}
.pw-tag[data-tone="bad"]{color:var(--dsw-alias-state-error-primary)}
.pw-tag[data-tone="idle"]{color:var(--dsw-alias-state-idle-primary)}
.pw-muted{color:var(--dsw-alias-label-secondary)}
.pw-empty{padding:22px 4px;color:var(--dsw-alias-label-secondary)}
.pw-pre{margin:8px 0 0;padding:10px 12px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;
  background:var(--dsw-alias-bg-base);white-space:pre-wrap;word-break:break-word;max-height:46vh;overflow:auto;font-size:12px}
.pw-log{border-collapse:collapse;width:100%;font-size:12px}
.pw-log th,.pw-log td{text-align:left;padding:6px 8px;border-bottom:1px solid var(--dsw-alias-border-l1);vertical-align:top}
.pw-log th{color:var(--dsw-alias-label-secondary);font-weight:500;position:sticky;top:0;background:var(--dsw-alias-bg-base)}
.pw-overlay{position:fixed;inset:0;z-index:900;display:grid;place-items:center;padding:24px;
  background:color-mix(in srgb,var(--dsw-alias-label-primary) 28%,transparent)}
.pw-dialog{width:min(580px,94vw);max-height:88vh;overflow:auto;background:var(--dsw-alias-bg-overlay);
  border:1px solid var(--dsw-alias-border-l2);border-radius:12px;padding:18px 20px;box-shadow:0 18px 48px rgba(0,0,0,.3)}
.pw-dialog h2{margin:0 0 4px;font-size:15px;font-weight:620}
.pw-dialog .pw-info{margin:0 0 12px;color:var(--dsw-alias-label-secondary);font-size:12px;white-space:pre-wrap}
.pw-field{display:grid;gap:4px;margin-bottom:10px}
.pw-field label{font-size:12px;color:var(--dsw-alias-label-secondary)}
.pw-input,.pw-area,.pw-select{width:100%;box-sizing:border-box;font:inherit;color:var(--dsw-alias-label-primary);
  background:var(--dsw-alias-bg-base);border:1px solid var(--dsw-alias-border-l2);border-radius:7px;padding:6px 9px}
.pw-area{min-height:96px;resize:vertical}
.pw-alert{margin:0 0 8px;color:var(--dsw-alias-state-error-primary);font-size:12px;white-space:pre-wrap}
.pw-dialogfoot{display:flex;gap:8px;justify-content:flex-end;margin-top:6px}
@media (max-width:860px){.pw-nav{width:168px}}
`

    const api = (op, payload) =>
      fetch('/api/project-workbench', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ op, ...(payload || {}) }),
      }).then(async (response) => {
        const json = await response.json().catch(() => null)
        if (!response.ok || !json || !json.ok) {
          throw new Error((json && json.error) || `工作台接口返回 ${response.status}`)
        }
        return json.value
      })

    const toneOf = (status) => {
      if (['已完成', '已确认'].includes(status)) return 'good'
      if (['进行中'].includes(status)) return 'warn'
      if (['已否认', '暂停'].includes(status)) return 'bad'
      return 'idle'
    }

    const timeOf = (at) => {
      if (!at) return ''
      const date = new Date(at)
      const pad = (value) => String(value).padStart(2, '0')
      return `${date.getMonth() + 1}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
    }

    function WorkbenchIcon(props) {
      const size = props && typeof props.size === 'number' ? props.size : 20
      const active = Boolean(props && props.active)
      return h(
        'svg',
        {
          viewBox: '0 0 24 24',
          width: size,
          height: size,
          'aria-hidden': true,
          style: { display: 'block', color: active ? 'var(--dsw-alias-brand-primary)' : 'var(--dsw-alias-label-secondary)' },
        },
        h('rect', { x: 2.6, y: 3.4, width: 18.8, height: 17.2, rx: 3, fill: 'none', stroke: 'currentColor', strokeWidth: 1.5 }),
        h('path', { d: 'M2.6 8.6h18.8', stroke: 'currentColor', strokeWidth: 1.5 }),
        h('path', { d: 'M9.4 8.6v12', stroke: 'currentColor', strokeWidth: 1.5, opacity: 0.65 }),
        h('path', { d: 'M13.2 12.6h4.6M13.2 16h3', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', opacity: 0.9 }),
      )
    }

    const Tag = (props) => h('span', { className: 'pw-tag', 'data-tone': props.tone || 'idle' }, props.children)
    const Btn = (props) =>
      h(
        'button',
        {
          type: 'button',
          className: 'pw-btn',
          'data-kind': props.kind || 'plain',
          disabled: Boolean(props.disabled),
          title: props.title,
          onClick: props.onClick,
        },
        props.children,
      )

    function Item(props) {
      const rows = (props.rows || []).filter((row) => row && row[1])
      return h(
        'article',
        { className: 'pw-item' },
        h(
          'div',
          { className: 'pw-itemhead' },
          h('span', { className: 'pw-id' }, props.id),
          (props.tags || []).map((tag, index) => h(Tag, { key: index, tone: tag.tone }, tag.label)),
          props.title ? h('span', { className: 'pw-itemtitle' }, props.title) : null,
        ),
        props.text ? h('p', { className: 'pw-text' }, props.text) : null,
        rows.length
          ? h(
              'dl',
              { className: 'pw-fields' },
              rows.flatMap(([key, value]) => [h('dt', { key: `${key}-k` }, key), h('dd', { key: `${key}-v` }, value)]),
            )
          : null,
        props.children || null,
        props.actions && props.actions.length ? h('div', { className: 'pw-actions' }, props.actions) : null,
      )
    }

    function Dialog(props) {
      const { title, description, fields, submitLabel, onSubmit, onClose, error, busy } = props
      const [values, setValues] = useState(() => {
        const initial = {}
        for (const field of fields) initial[field.name] = field.value == null ? '' : String(field.value)
        return initial
      })
      const first = useRef(null)
      useEffect(() => {
        if (first.current) first.current.focus()
      }, [])
      useEffect(() => {
        const onKey = (event) => {
          if (event.key === 'Escape') onClose()
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
      }, [onClose])
      const submit = (event) => {
        event.preventDefault()
        if (busy) return
        try {
          const result = onSubmit(values)
          if (result && typeof result.catch === 'function') result.catch(() => {})
        } catch {}
      }
      return h(
        'div',
        { className: 'pw-overlay', onMouseDown: (event) => { if (event.target === event.currentTarget) onClose() } },
        h(
          'form',
          { className: 'pw-dialog', role: 'dialog', 'aria-modal': true, 'aria-label': title, onSubmit: submit },
          h('h2', null, title),
          description ? h('p', { className: 'pw-info' }, description) : null,
          error ? h('p', { className: 'pw-alert', role: 'alert' }, error) : null,
          fields.map((field, index) => {
            const id = `pw-f-${field.name}`
            const set = (value) => setValues((current) => ({ ...current, [field.name]: value }))
            const control =
              field.kind === 'textarea'
                ? h('textarea', {
                    id,
                    ref: index === 0 ? first : undefined,
                    className: 'pw-area',
                    value: values[field.name],
                    placeholder: field.placeholder || '',
                    onChange: (event) => set(event.target.value),
                  })
                : field.kind === 'select'
                  ? h(
                      'select',
                      {
                        id,
                        ref: index === 0 ? first : undefined,
                        className: 'pw-select',
                        value: values[field.name],
                        onChange: (event) => set(event.target.value),
                      },
                      (field.options || []).map((option) => h('option', { key: option.value, value: option.value }, option.label)),
                    )
                  : h('input', {
                      id,
                      ref: index === 0 ? first : undefined,
                      className: 'pw-input',
                      value: values[field.name],
                      placeholder: field.placeholder || '',
                      onChange: (event) => set(event.target.value),
                    })
            return h(
              'div',
              { className: 'pw-field', key: field.name },
              h('label', { htmlFor: id }, field.label),
              control,
            )
          }),
          h(
            'div',
            { className: 'pw-dialogfoot' },
            h(Btn, { onClick: onClose, disabled: busy }, '取消'),
            h('button', { type: 'submit', className: 'pw-btn', 'data-kind': 'primary', disabled: busy }, busy ? '保存中…' : submitLabel || '确认'),
          ),
        ),
      )
    }

    function Overview(props) {
      const data = props.data
      if (!data) return h('div', { className: 'pw-empty' }, '正在读取项目总表…')
      const totals = data.totals || {}
      return h(
        React.Fragment,
        null,
        h(
          'div',
          { className: 'pw-h1' },
          h('b', null, '全部项目'),
          h('span', { className: 'pw-id' }, data.vault),
        ),
        h(
          'div',
          { className: 'pw-cards' },
          [
            ['项目', data.projects.length],
            ['任务', totals.tasks || 0],
            ['进行中', totals.running || 0],
            ['已确认结论', totals.confirmed || 0],
            ['候选结论', totals.candidates || 0],
            ['资料', totals.raw || 0],
            ['产物', totals.products || 0],
          ].map(([label, value]) =>
            h('div', { className: 'pw-num', key: label }, h('strong', null, value), h('span', null, label)),
          ),
        ),
        h('div', { className: 'pw-cards' },
          data.projects.map((project) =>
            h(
              'div',
              { className: 'pw-card', key: project.id },
              h(
                'div',
                { className: 'pw-itemhead' },
                h('span', { className: 'pw-id' }, project.id),
                h(Tag, { tone: project['状态'] === '进行中' ? 'warn' : 'idle' }, project['状态'] || '未记录'),
                project.available ? null : h(Tag, { tone: 'bad' }, '1.0 结构'),
              ),
              h('div', { style: { fontWeight: 600, marginTop: 4 } }, project['标题']),
              h('div', { className: 'pw-muted', style: { fontSize: 12, marginTop: 3 } }, project['说明'] || ''),
              project.counts
                ? h(
                    'div',
                    { className: 'pw-nums' },
                    h('div', { className: 'pw-num' }, h('strong', null, project.counts.tasks), h('span', null, '任务')),
                    h('div', { className: 'pw-num' }, h('strong', null, project.counts.running), h('span', null, '进行中')),
                    h('div', { className: 'pw-num' }, h('strong', null, project.counts.confirmed), h('span', null, '已确认结论')),
                    h('div', { className: 'pw-num' }, h('strong', null, project.counts.raw), h('span', null, '资料')),
                    h('div', { className: 'pw-num' }, h('strong', null, project.counts.products), h('span', null, '产物')),
                  )
                : h('div', { className: 'pw-muted', style: { fontSize: 12, marginTop: 8 } }, '仍是信息层 / 任务层 / 产物层的 1.0 结构，本版不读取。'),
              h(
                'div',
                { className: 'pw-actions' },
                h(Btn, { onClick: () => props.onOpen(project), disabled: !project.available }, '打开'),
              ),
            ),
          ),
        ),
      )
    }

    function WorkbenchPage(props) {
      const svc = props.svc
      const [overview, setOverview] = useState(null)
      const [model, setModel] = useState(null)
      const [view, setView] = useState({ kind: 'overview' })
      const [task, setTask] = useState('')
      const [tab, setTab] = useState('intents')
      const [discussions, setDiscussions] = useState([])
      const [dialog, setDialog] = useState(null)
      const [error, setError] = useState('')
      const [notice, setNotice] = useState('')
      const [busy, setBusy] = useState(false)
      const [doc, setDoc] = useState(null)
      const stateRef = useRef({})
      stateRef.current = { view, task, dialog: Boolean(dialog) || Boolean(doc) }
      const noticeTimer = useRef(null)

      const flash = (message) => {
        setNotice(message)
        if (noticeTimer.current) clearTimeout(noticeTimer.current)
        noticeTimer.current = setTimeout(() => setNotice(''), 2600)
      }

      const refresh = useCallback(async (quiet) => {
        const current = stateRef.current
        try {
          if (current.view.kind === 'overview') {
            setOverview(await api('overview'))
          } else {
            const dir = current.view.dir
            const [next, list] = await Promise.all([
              api('project', { dir }),
              api('discussions', { dir, task: current.task || '' }),
            ])
            setModel(next)
            setDiscussions(list.items || [])
          }
          if (!quiet) setError('')
        } catch (cause) {
          setError(cause && cause.message ? cause.message : String(cause))
        }
      }, [])

      useEffect(() => {
        refresh()
      }, [refresh])

      useEffect(() => {
        stateRef.current = { view, task, dialog: Boolean(dialog) || Boolean(doc) }
        if (view.kind === 'project') refresh(true)
      }, [view, task, dialog, doc, refresh])

      useEffect(() => {
        const timer = setInterval(() => {
          if (document.hidden || stateRef.current.dialog) return
          refresh(true)
        }, 6000)
        return () => clearInterval(timer)
      }, [refresh])

      useEffect(() => () => { if (noticeTimer.current) clearTimeout(noticeTimer.current) }, [])

      const openProject = (project) => {
        setView({ kind: 'project', dir: project.dir })
        setTask('')
        setTab('intents')
        setModel(null)
        setDiscussions([])
      }

      const run = async (action, message) => {
        setBusy(true)
        setError('')
        try {
          await action()
          setDialog(null)
          setDoc(null)
          await refresh(true)
          flash(message || '已写入')
        } catch (cause) {
          setError(cause && cause.message ? cause.message : String(cause))
        } finally {
          setBusy(false)
        }
      }

      const change = (payload, message) => run(() => api('change', { dir: view.dir, change: payload }), message)

      const openSession = (id) => {
        try {
          svc.layout.selectPanel('conversation')
        } catch {}
        svc.uiWorkspace.openSession(id)
      }

      const modelData = model
      const projects = (overview && overview.projects) || []
      const project = modelData && modelData.project
      const tasks = (modelData && modelData.tasks) || []
      const actions = (modelData && modelData.actions) || []
      const actionsOfTask = task ? actions.filter((row) => row['所属 Task'] === task) : actions
      const intents = (modelData && modelData.intents) || []
      const results = (modelData && modelData.results) || []
      const raws = (modelData && modelData.raw) || []
      const products = (modelData && modelData.products) || []
      const log = (modelData && modelData.log) || []

      const scoped = useMemo(() => {
        if (!modelData || !task) {
          return {
            intents: intents.slice().reverse(),
            results: results.slice().reverse(),
            actions: actions.slice().reverse(),
            raw: raws.slice().reverse(),
            products: products.slice().reverse(),
            log: log.slice().reverse(),
          }
        }
        const ownActions = actions.filter((row) => row['所属 Task'] === task)
        const ownIntents = intents.filter((row) => row['所属 Task'] === task || row['生成对象'] === task)
        return {
          intents: ownIntents.slice().reverse(),
          results: results
            .filter((row) => row['所属 Task'] === task || ownActions.some((action) => action.id === row['关联 Action']))
            .reverse(),
          actions: ownActions.slice().reverse(),
          raw: raws
            .filter(
              (row) =>
                ownActions.some((action) => action.id === row['关联 Action']) ||
                ownIntents.some((intent) => intent.id === row['关联意图']),
            )
            .reverse(),
          products: products.filter((row) => row['所属 Task'] === task).reverse(),
          log: log.slice().reverse(),
        }
      }, [modelData, task, intents, results, actions, raws, products, log])

      const currentTask = task ? tasks.find((row) => row.id === task) : null

      const clip = (value) => {
        const text = typeof value === 'string' ? value : ''
        return text.length > 36 ? `${text.slice(0, 36)}…` : text
      }

      const fieldsFor = {
        intent: [
          { name: 'text', label: '意图本身', kind: 'textarea', placeholder: '需要去做什么' },
          { name: 'source', label: '来源或依据', placeholder: '对话、资料或直觉' },
        ],
        result: [
          { name: 'text', label: '结论本身', kind: 'textarea', placeholder: '事情是怎样的' },
          { name: 'category', label: '种类', kind: 'select', value: '信息', options: RESULT_KINDS.map((value) => ({ value, label: value })) },
          { name: 'basis', label: '依据（资料 ID，可空）' },
          { name: 'growth', label: '生长自（结论或资料 ID，可空）' },
        ],
        convertAction: [{ name: 'goal', label: '这次行动的目标', kind: 'textarea', placeholder: '一次行动只能有一个目标' }],
        convertTask: [
          { name: 'title', label: '新任务名称' },
          { name: 'goal', label: '任务目标', kind: 'textarea' },
          {
            name: 'prior',
            label: '前置任务',
            kind: 'select',
            value: '',
            options: [{ value: '', label: '无 · 平行任务' }, ...tasks.map((row) => ({ value: row.id, label: `${row.id} ${row['标题']}` }))],
          },
        ],
        raw: [
          { name: 'title', label: '资料标题' },
          { name: 'origin', label: '来源', placeholder: '链接、文件名或「本对话」' },
          { name: 'body', label: '原文', kind: 'textarea', placeholder: '原文照录；到达后不改' },
        ],
        product: [
          { name: 'title', label: '产物标题' },
          { name: 'goal', label: '服务目标' },
          { name: 'body', label: '产物正文（Markdown）', kind: 'textarea' },
          { name: 'basis', label: '引用的结论 ID（可空）' },
        ],
        link: [
          {
            name: 'action',
            label: '关联到行动',
            kind: 'select',
            value: '',
            options: [{ value: '', label: '不调整' }, ...actions.map((row) => ({ value: row.id, label: `${row.id} ${row['目标'] || ''}` }))],
          },
          {
            name: 'intent',
            label: '关联到意图',
            kind: 'select',
            value: '',
            options: [{ value: '', label: '不调整' }, ...intents.map((row) => ({ value: row.id, label: `${row.id} ${clip(row['意图本身'])}` }))],
          },
        ],
        discussion: [{ name: 'title', label: '讨论主题', value: currentTask ? `${currentTask['标题']} · 讨论` : project ? `${project['标题']} · 讨论` : '' }],
      }

      const openDialog = (kind) => {
        setError('')
        setDialog({ kind })
      }

      const submitDialog = (values) => {
        if (!dialog) return
        const payload = { ...values }
        if (dialog.kind === 'intent') return change({ op: 'intent/new', text: payload.text, source: payload.source, task }, '已登记意图候选')
        if (dialog.kind === 'result') return change({ op: 'result/new', ...payload, task }, '已登记结论候选')
        if (dialog.kind === 'raw') return change({ op: 'raw', title: payload.title, origin: payload.origin, body: payload.body, task }, '已保存资料')
        if (dialog.kind === 'product') return change({ op: 'product', ...payload, task }, '已保存产物')
        if (dialog.kind === 'link') return change({ op: 'linkRaw', id: dialog.id, action: payload.action, intent: payload.intent }, '已确认资料关联')
        if (dialog.kind === 'convertAction') return change({ op: 'convert', id: dialog.id, to: 'Action', task, goal: payload.goal }, '已转为行动')
        if (dialog.kind === 'convertTask')
          return change({ op: 'convert', id: dialog.id, to: 'Task', title: payload.title, goal: payload.goal, prior: payload.prior }, '已转为任务')
        if (dialog.kind === 'discussion') {
          const title = payload.title
          setBusy(true)
          setError('')
          return api('discussion/new', { dir: view.dir, task, title })
            .then(async (created) => {
              setDialog(null)
              await refresh(true)
              flash('已创建讨论')
              setBusy(false)
              openSession(created.id)
            })
            .catch((cause) => {
              setBusy(false)
              setError(cause && cause.message ? cause.message : String(cause))
            })
        }
        return undefined
      }

      const viewDoc = (row) => {
        setError('')
        api('doc', { dir: view.dir, rel: row['库中位置'] })
          .then((value) => setDoc({ title: row['标题'] || row['标题或简述'] || row.id, text: value.text }))
          .catch((cause) => setError(cause && cause.message ? cause.message : String(cause)))
      }

      const renderItems = () => {
        if (!modelData) return h('div', { className: 'pw-empty' }, '正在读取项目…')
        const rows = scoped[tab] || []
        const toolbar = []
        if (tab === 'intents') toolbar.push(h(Btn, { key: 'new', kind: 'primary', onClick: () => openDialog('intent') }, '＋ 意图'))
        if (tab === 'results') toolbar.push(h(Btn, { key: 'new', kind: 'primary', onClick: () => openDialog('result') }, '＋ 结论候选'))
        if (tab === 'raw') toolbar.push(h(Btn, { key: 'new', kind: 'primary', onClick: () => openDialog('raw') }, '接收资料'))
        if (tab === 'products')
          toolbar.push(
            h(Btn, { key: 'new', kind: 'primary', disabled: !currentTask, onClick: () => openDialog('product') }, currentTask ? '保存产物' : '请先选择任务'),
          )

        const list = []
        if (tab === 'log') {
          list.push(
            h(
              'table',
              { className: 'pw-log', key: 'log' },
              h('thead', null, h('tr', null, ['时间', '操作者', '动作', '对象', '说明'].map((label) => h('th', { key: label }, label)))),
              h(
                'tbody',
                null,
                rows.slice(0, 120).map((row, index) =>
                  h(
                    'tr',
                    { key: index },
                    h('td', null, row['时间']),
                    h('td', null, row['操作者']),
                    h('td', null, row['动作']),
                    h('td', null, row['对象']),
                    h('td', null, row['说明']),
                  ),
                ),
              ),
            ),
          )
        } else if (!rows.length) {
          list.push(h('div', { className: 'pw-empty', key: 'empty' }, '当前范围没有记录。'))
        } else if (tab === 'intents') {
          for (const row of rows) {
            const actionsList = []
            if (row['状态'] === '候选') {
              actionsList.push(
                h(
                  Btn,
                  {
                    key: 'a',
                    disabled: !task || busy,
                    title: task ? '' : '请先在上方选中一个进行中的任务',
                    onClick: () => setDialog({ kind: 'convertAction', id: row.id, info: row['意图本身'] }),
                  },
                  '转为行动',
                ),
              )
              actionsList.push(h(Btn, { key: 't', onClick: () => setDialog({ kind: 'convertTask', id: row.id, info: row['意图本身'] }) }, '转为任务'))
            }
            if (row['状态'] !== '已完成') actionsList.push(h(Btn, { key: 'c', disabled: busy, onClick: () => change({ op: 'closeIntent', id: row.id }, '已关闭意图') }, '关闭意图'))
            list.push(
              h(Item, {
                key: row.id,
                id: row.id,
                tags: [{ label: row['状态'] || '未记录', tone: toneOf(row['状态']) }],
                text: row['意图本身'],
                rows: [
                  ['所属 Task', row['所属 Task']],
                  ['生成对象', row['生成对象']],
                  ['来源或依据', row['来源或依据']],
                  ['形成时间', row['形成时间']],
                ],
                actions: actionsList,
              }),
            )
          }
        } else if (tab === 'results') {
          for (const row of rows) {
            const actionsList = []
            if (row['状态'] === '候选') {
              actionsList.push(h(Btn, { key: 'y', kind: 'primary', disabled: busy, onClick: () => change({ op: 'result', id: row.id, to: '已确认', expected: row['状态'] }, '已确认结论') }, '确认结论'))
              actionsList.push(h(Btn, { key: 'n', disabled: busy, onClick: () => change({ op: 'result', id: row.id, to: '已否认', expected: row['状态'] }, '已否认结论') }, '否认结论'))
            }
            list.push(
              h(Item, {
                key: row.id,
                id: row.id,
                tags: [
                  { label: row['种类'] || '未分类', tone: 'idle' },
                  { label: row['状态'] || '未记录', tone: toneOf(row['状态']) },
                ],
                text: row['结论本身'],
                rows: [
                  ['依据', row['依据']],
                  ['生长自', row['生长自']],
                  ['所属 Task', row['所属 Task']],
                  ['关联 Action', row['关联 Action']],
                  ['形成时间', row['形成时间']],
                ],
                actions: actionsList,
              }),
            )
          }
        } else if (tab === 'actions') {
          for (const row of rows) {
            const actionsList = []
            if (['候选', '进行中'].includes(row['状态'])) {
              const to = row['状态'] === '候选' ? '进行中' : '已完成'
              actionsList.push(
                h(Btn, { key: 'go', kind: to === '已完成' ? 'plain' : 'primary', disabled: busy, onClick: () => change({ op: 'action', id: row.id, to }, to === '进行中' ? '已开始行动' : '已结束行动') }, to === '进行中' ? '开始行动' : '结束行动'),
              )
            }
            list.push(
              h(Item, {
                key: row.id,
                id: row.id,
                tags: [{ label: row['状态'] || '未记录', tone: toneOf(row['状态']) }],
                text: row['目标'],
                rows: [
                  ['所属 Task', row['所属 Task']],
                  ['执行过程', row['执行过程']],
                  ['关联意图', row['关联意图']],
                  ['形成时间', row['形成时间']],
                ],
                actions: actionsList,
              }),
            )
          }
        } else if (tab === 'raw') {
          for (const row of rows) {
            list.push(
              h(Item, {
                key: row.id,
                id: row.id,
                tags: [{ label: row['形态'] || '资料', tone: 'idle' }],
                title: row['标题或简述'],
                rows: [
                  ['来源', row['来源']],
                  ['到达时间', row['到达时间']],
                  ['库中位置', row['库中位置']],
                  ['关联意图', row['关联意图']],
                  ['关联 Action', row['关联 Action']],
                ],
                actions: [
                  h(Btn, { key: 'read', onClick: () => viewDoc(row) }, '查看原文'),
                  h(Btn, { key: 'link', onClick: () => setDialog({ kind: 'link', id: row.id, info: row['标题或简述'] }) }, '关联'),
                ],
              }),
            )
          }
        } else if (tab === 'products') {
          for (const row of rows) {
            list.push(
              h(Item, {
                key: row.id,
                id: row.id,
                tags: [{ label: row['所属 Task'] || '项目', tone: 'idle' }],
                title: row['标题'],
                rows: [
                  ['服务目标', row['服务目标']],
                  ['库中位置', row['库中位置']],
                  ['引用的结论', row['引用的结论']],
                  ['生长自', row['生长自']],
                  ['形成时间', row['形成时间']],
                ],
                actions: [h(Btn, { key: 'read', onClick: () => viewDoc(row) }, '查看原文')],
              }),
            )
          }
        }

        return h(
          React.Fragment,
          null,
          toolbar.length ? h('div', { className: 'pw-toolbar' }, toolbar) : null,
          list,
        )
      }

      const body =
        view.kind === 'overview'
          ? h(Overview, { data: overview, onOpen: openProject })
          : h(
              React.Fragment,
              null,
              project
                ? h(
                    React.Fragment,
                    null,
                    h(
                      'div',
                      { className: 'pw-h1' },
                      h('span', { className: 'pw-id' }, project.id),
                      h('b', null, project['标题']),
                      h(Tag, { tone: project['状态'] === '进行中' ? 'warn' : 'idle' }, project['状态'] || '未记录'),
                    ),
                    h('p', { className: 'pw-desc' }, project['说明'] || ''),
                    h(
                      'div',
                      { className: 'pw-taskbar' },
                      h(
                        'button',
                        { className: 'pw-pill', 'data-on': task ? '0' : '1', onClick: () => setTask('') },
                        `项目全局 · ${tasks.length} 任务`,
                      ),
                      tasks.map((row) =>
                        h(
                          'button',
                          {
                            key: row.id,
                            className: 'pw-pill',
                            'data-on': task === row.id ? '1' : '0',
                            onClick: () => setTask(row.id),
                            title: row['目标'] || '',
                          },
                          `${row.id} ${row['标题']} · ${row['状态'] || '未记录'}`,
                        ),
                      ),
                    ),
                    h(
                      'div',
                      { className: 'pw-disc' },
                      h('span', { className: 'pw-label' }, `讨论 ${discussions.length}`),
                      discussions.slice(0, 8).map((item) =>
                        h(
                          'button',
                          { key: item.id, className: 'pw-chip', title: `${item.title} · ${timeOf(item.at)}`, onClick: () => openSession(item.id) },
                          `${item.title} · ${timeOf(item.at)}`,
                        ),
                      ),
                      h(Btn, { onClick: () => openDialog('discussion') }, '＋ 新对话'),
                    ),
                    currentTask
                      ? h(
                          'div',
                          { className: 'pw-taskbox' },
                          h(
                            'div',
                            { className: 'pw-itemhead' },
                            h('span', { className: 'pw-id' }, currentTask.id),
                            h(Tag, { tone: toneOf(currentTask['状态']) }, currentTask['状态'] || '未记录'),
                            h('span', { className: 'pw-itemtitle' }, currentTask['标题']),
                          ),
                          h('div', { className: 'pw-row' }, h('label', null, '目标'), h('div', null, currentTask['目标'] || '未记录')),
                          h('div', { className: 'pw-row' }, h('label', null, '前置任务'), h('div', null, currentTask['前置任务'] || '无 · 平行任务')),
                          h(
                            'div',
                            { className: 'pw-actions' },
                            ['待启动', '暂停'].includes(currentTask['状态'])
                              ? h(Btn, { kind: 'primary', disabled: busy, onClick: () => change({ op: 'start', id: currentTask.id }, '已启动任务') }, '启动任务')
                              : null,
                            currentTask['状态'] !== '已完成'
                              ? h(Btn, { disabled: busy, onClick: () => change({ op: 'finish', id: currentTask.id }, '已确认任务结束') }, '确认任务结束')
                              : null,
                          ),
                        )
                      : null,
                  )
                : null,
              h(
                'div',
                { className: 'pw-tabs' },
                TABS.map((item) =>
                  h(
                    'button',
                    { key: item.key, className: 'pw-tab', 'data-on': tab === item.key ? '1' : '0', onClick: () => setTab(item.key) },
                    item.label,
                    h('span', null, String((scoped[item.key] || []).length)),
                  ),
                ),
              ),
              renderItems(),
            )

      return h(
        'div',
        { className: 'pw-root' },
        h('style', null, CSS),
        h(
          'div',
          { className: 'pw-top' },
          h(WorkbenchIcon, { size: 18, active: true }),
          h('span', { className: 'pw-title' }, '项目工作台'),
          h('span', { className: 'pw-path', title: (overview && overview.vault) || '' }, (overview && overview.vault) || '读取中…'),
          h('button', { className: 'pw-btn', onClick: () => { setView({ kind: 'overview' }); setTask(''); }, 'data-on': view.kind === 'overview' ? '1' : '0' }, '总览'),
          h(Btn, { onClick: () => refresh(), disabled: busy }, '刷新'),
        ),
        h(
          'div',
          { className: 'pw-body' },
          h(
            'nav',
            { className: 'pw-nav' },
            h(
              'button',
              { className: 'pw-navitem', 'data-on': view.kind === 'overview' ? '1' : '0', onClick: () => { setView({ kind: 'overview' }); setTask('') } },
              h('span', { className: 'pw-navname' }, '全部项目'),
              h('span', { className: 'pw-navmeta' }, `${projects.length} 个`),
            ),
            projects.map((project) =>
              h(
                'button',
                {
                  key: project.id,
                  className: 'pw-navitem',
                  'data-on': view.kind === 'project' && view.dir === project.dir ? '1' : '0',
                  onClick: () => project.available && openProject(project),
                  title: project.available ? project['说明'] || '' : '1.0 目录结构',
                },
                h('span', { className: 'pw-navname' }, project['标题']),
                h(
                  'span',
                  { className: 'pw-navmeta' },
                  `${project['状态'] || '未记录'} · ${project.counts ? `${project.counts.tasks} 任务 · ${project.counts.confirmed} 结论` : '1.0 结构'}`,
                ),
              ),
            ),
          ),
          h(
            'div',
            { className: 'pw-main' },
            error
              ? h('div', { className: 'pw-status', 'data-tone': 'error', role: 'alert' }, error)
              : notice
                ? h('div', { className: 'pw-status', 'data-tone': 'ok', role: 'status' }, notice)
                : h('div', { className: 'pw-status' }, ''),
            body,
          ),
        ),
        dialog
          ? h(Dialog, {
              title:
                dialog.kind === 'intent'
                  ? '新建意图候选'
                  : dialog.kind === 'result'
                    ? '新建结论候选'
                    : dialog.kind === 'raw'
                      ? '接收原始资料'
                      : dialog.kind === 'product'
                        ? '保存产物'
                        : dialog.kind === 'link'
                          ? '确认资料关联'
                          : dialog.kind === 'convertAction'
                            ? '意图转为行动'
                            : dialog.kind === 'convertTask'
                              ? '意图转为任务'
                              : '新建讨论',
              description:
                dialog.info ||
                (dialog.kind === 'result'
                  ? '先以候选写入结论表；确认或否认由你点。'
                  : dialog.kind === 'raw'
                    ? '原文照录，到达后不改；表里只登记索引。'
                    : dialog.kind === 'product'
                      ? '保存后会写进任务目录，并在产物表登记。'
                      : dialog.kind === 'convertAction'
                        ? '行动表会新增一行，目标属于这次行动；行动结束不等于任务结束。'
                        : dialog.kind === 'convertTask'
                          ? '会新建任务目录、任务页与行动表。'
                          : dialog.kind === 'discussion'
                            ? '新会话绑定到这个项目与任务，并带上任务上下文。'
                            : ''),
              fields: fieldsFor[dialog.kind] || [],
              submitLabel: dialog.kind === 'discussion' ? '创建并进入' : '确认',
              error,
              busy,
              onSubmit: submitDialog,
              onClose: () => { if (!busy) { setDialog(null); setError('') } },
            })
          : null,
        doc
          ? h(
              'div',
              { className: 'pw-overlay', onMouseDown: (event) => { if (event.target === event.currentTarget) setDoc(null) } },
              h(
                'div',
                { className: 'pw-dialog', role: 'dialog', 'aria-modal': true, 'aria-label': doc.title },
                h('h2', null, doc.title),
                h('pre', { className: 'pw-pre' }, doc.text),
                h('div', { className: 'pw-dialogfoot' }, h(Btn, { onClick: () => setDoc(null) }, '关闭')),
              ),
            )
          : null,
      )
    }

    return {
      inject: ['slots', 'uiWorkspace', 'layout'],
      apply(ctx) {
        const Icon = (props) => h(WorkbenchIcon, props)
        const Page = (props) => h(WorkbenchPage, Object.assign({}, props, { svc: ctx }))
        ctx.slots.inject('sidebar.panellist', () =>
          ctx.slots.register({ name: 'sidebar.panellist', id: 'project-workbench', order: 25, label: () => '项目工作台' }, Icon),
        )
        ctx.slots.inject('main', () =>
          ctx.slots.register({ name: 'main', key: 'project-workbench' }, Page),
        )
      },
    }
  },
})
