'use client'
import { useCallback, useEffect, useState, useMemo } from 'react'
import {
  Layers,
  Workflow,
  History,
  Database,
  ChevronDown,
  Plus,
  Undo2,
  Redo2,
  Play,
  CloudCheck,
  Save,
  Upload,
  CheckCircle2,
  AlertCircle,
  X,
  ArrowRight,
  FolderOpen,
  RefreshCw,
  CircleHelp,
  PenLine,
} from 'lucide-react'
import { sameGraph, versionMatch } from '../lib/graph-version'
import { type Graph, payloadSchema } from '../lib/engine'
import { example, template } from '../lib/templates'
import { type Run, type Workspace } from '../lib/workspace'
import { request, offline } from '../lib/workspace-client'
import Canvas from './Canvas'
import RunHistory from './RunHistory'
import RunInputPanel from './RunInputPanel'
import { Panel, Inspector, TracePanel } from './Panel'

const sample = JSON.stringify(example, null, 2)
const tabs = ['Editor', 'Runs', 'Records'] as const
type Tab = (typeof tabs)[number]
const empty: string[] = []
export default function Studio() {
  const [workspace, setWorkspace] = useState<Workspace>(),
    [graph, setGraph] = useState<Graph>()
  const [tab, setTab] = useState<Tab>('Editor'),
    [panel, setPanel] = useState(''),
    [selected, setSelected] = useState(''),
    [run, setRun] = useState<Run>()
  const [input, setInput] = useState(sample),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [fit, setFit] = useState(0)
  const [past, setPast] = useState<Graph[]>([]),
    [future, setFuture] = useState<Graph[]>([])
  const [notice, setNotice] = useState('')
  const loadWorkspace = useCallback(async () => {
    setError('')
    try {
      const { state } = await request()
      setWorkspace(state)
      setGraph(state.flows[0].draft)
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Unable to open the workspace.')
    }
  }, [])
  useEffect(() => {
    void loadWorkspace()
  }, [loadWorkspace])
  useEffect(() => {
    if (notice) {
      const t = setTimeout(() => setNotice(''), 3000)
      return () => clearTimeout(t)
    }
  }, [notice])
  const path = useMemo(
    () => run?.trace.filter((t) => !t.failed).map((t) => t.step.id) ?? empty,
    [run],
  )
  const flow = workspace?.flows.find((f) => f.draft.id === graph?.id)
  const dirty = !sameGraph(flow?.draft, graph)
  useEffect(() => {
    if (!dirty) return
    const leave = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = true
    }
    window.addEventListener('beforeunload', leave)
    return () => window.removeEventListener('beforeunload', leave)
  }, [dirty])
  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPanel('')
        setSelected('')
        setError('')
      }
    }
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [])
  if (!graph || !workspace) {
    return (
      <main className="loading">
        {error ? (
          <section>
            <p role="alert">{error}</p>
            <button className="outline" onClick={loadWorkspace}>
              Try again
            </button>
          </section>
        ) : (
          'Opening FlowForge…'
        )}
      </main>
    )
  }
  const g = graph,
    ws = workspace
  const match = versionMatch(g, flow?.versions.at(-1))
  const live = match === 'exact'
  const step = g.steps.find((s) => s.id === selected)
  function open(p: string) {
    setSelected('')
    setPanel(p)
    setError('')
  }
  function edit(next: Graph) {
    if (busy) return
    setPast((prev) => [...prev.slice(-59), g])
    setFuture([])
    setGraph(next)
    setRun(undefined)
    setError('')
    setNotice('')
  }
  function switchTo(next: Graph) {
    if (busy) return
    if (dirty && !confirm('Discard unsaved changes?')) return
    setGraph(next)
    open('')
    setTab('Editor')
    setRun(undefined)
    setPast([])
    setFuture([])
    setFit((x) => x + 1)
    setInput(sample)
  }
  async function submit(type: 'save' | 'test' | 'publish') {
    if (busy) return
    setError('')
    setBusy(true)
    try {
      const base = { graph: g, revision: flow?.revision ?? 0 }
      const { state, result } = await request(
        type === 'test'
          ? { type, ...base, input: payloadSchema.parse(JSON.parse(input)) }
          : { type, ...base },
      )
      setWorkspace(state)
      setGraph(state.flows.find((f) => f.draft.id === g.id)!.draft)
      if (result) {
        setRun(result)
        open('trace')
      } else {
        setNotice(type === 'save' ? 'Draft saved' : 'Version published locally')
        open('')
      }
    } catch (e) {
      setError(
        e instanceof SyntaxError
          ? 'Enter valid JSON with double quotes.'
          : e instanceof Error && e.name === 'ZodError'
            ? 'Check step names and input. Use a flat JSON object with short field names.'
            : (e as Error).message,
      )
    } finally {
      setBusy(false)
    }
  }
  async function refresh() {
    if (busy) return
    try {
      const { state } = await request()
      if (!dirty) {
        setWorkspace(state)
        setGraph(state.flows.find((f) => f.draft.id === g.id)?.draft || g)
      } else setWorkspace({ ...ws, runs: state.runs })
    } catch (e) {
      setError((e as Error).message)
    }
  }
  function go(t: Tab) {
    setTab(t)
    open('')
    if (t !== 'Editor') void refresh()
  }
  return (
    <main aria-busy={busy}>
      <header>
        <div className="brand">
          <span>
            <Layers size={22} />
          </span>
          FlowForge
        </div>
        <nav>
          {tabs.map((t, i) => {
            const Icon = [Workflow, History, Database][i]
            return (
              <button key={t} aria-pressed={tab === t} onClick={() => go(t)}>
                <Icon />
                {t}
              </button>
            )
          })}
        </nav>
        <div className="right">
          <button className="help" aria-label="Editor help" onClick={() => open('help')}>
            <CircleHelp />
          </button>
        </div>
      </header>
      <div className="bar">
        <button className="name" disabled={busy} onClick={() => open('list')}>
          <FolderOpen />
          {g.name || 'Untitled'}
          <ChevronDown size={15} />
        </button>
        <button
          className="pencil"
          aria-label="Rename workflow"
          disabled={busy}
          onClick={() => open('rename')}
        >
          <PenLine />
        </button>
        <span className={'version ' + (live ? 'live' : '')}>
          <i />
          {live
            ? 'Published v' + flow?.versions.length
            : match === 'layout'
              ? 'Layout changed · v' + flow?.versions.length
              : 'Draft'}
        </span>
        <div className="right">
          {tab === 'Editor' ? (
            <>
              <div className="history">
                <button
                  aria-label="Undo"
                  disabled={busy || !past.length}
                  onClick={() => {
                    setGraph(past.at(-1))
                    setPast(past.slice(0, -1))
                    setFuture([g, ...future])
                    setRun(undefined)
                  }}
                >
                  <Undo2 />
                </button>
                <button
                  aria-label="Redo"
                  disabled={busy || !future.length}
                  onClick={() => {
                    setGraph(future[0])
                    setFuture(future.slice(1))
                    setPast([...past, g])
                    setRun(undefined)
                  }}
                >
                  <Redo2 />
                </button>
              </div>
              <button
                className="save"
                aria-label="Save draft"
                disabled={!dirty || busy}
                onClick={() => submit('save')}
              >
                {dirty ? <Save /> : <CloudCheck />}
                <span>{dirty ? 'Save' : 'Saved'}</span>
              </button>
              {!live && (
                <button
                  aria-label="Publish"
                  className="outline"
                  disabled={busy}
                  onClick={() => submit('publish')}
                >
                  <Upload />
                  <span>Publish</span>
                </button>
              )}
              <button aria-label="Run workflow" className="primary" onClick={() => open('input')}>
                <Play fill="currentColor" />
                Run<span className="wide"> workflow</span>
              </button>
            </>
          ) : (
            <button className="outline" onClick={refresh}>
              <RefreshCw /> Refresh
            </button>
          )}
        </div>
      </div>
      <div className="body">
        {tab === 'Editor' ? (
          <Canvas
            graph={g}
            fit={fit}
            edit={edit}
            select={(id) => {
              open('')
              setSelected(id)
            }}
            selected={selected}
            visited={run?.flowId === g.id ? path : empty}
          />
        ) : (
          <RunHistory
            tab={tab}
            workflowId={g.id}
            history={ws.runs}
            selectRun={(selectedRun) => {
              setRun(selectedRun)
              open('trace')
            }}
            openEditor={() => go('Editor')}
          />
        )}
        {step && <Inspector s={step} g={g} edit={edit} close={() => open('')} />}
        {panel === 'trace' && run && <TracePanel run={run} close={() => open('')} />}
        {panel === 'input' && (
          <RunInputPanel
            input={input}
            setInput={setInput}
            busy={busy}
            close={() => open('')}
            start={() => submit('test')}
            showExamples={g.id === 'lead-intake'}
          />
        )}
        {panel === 'rename' && (
          <Panel title="Rename workflow" close={() => open('')}>
            <label>
              Workflow name
              <input
                autoFocus
                maxLength={80}
                value={g.name}
                onChange={(e) => edit({ ...g, name: e.target.value })}
              />
            </label>
            <button className="primary" disabled={busy} onClick={() => submit('save')}>
              Save name
            </button>
          </Panel>
        )}
        {panel === 'list' && (
          <Panel title="Workflows" close={() => open('')}>
            <button className="choice" onClick={() => open('rename')}>
              <PenLine />
              Rename workflow
            </button>
            <h4>Local workspace</h4>
            {ws.flows.map((f) => (
              <button className="choice" key={f.draft.id} onClick={() => switchTo(f.draft)}>
                <Workflow />
                {f.draft.name}
              </button>
            ))}
            <h4>Create workflow</h4>
            {[
              ['blank', 'Blank workflow'],
              ['leads', 'Lead qualification'],
              ['subject', 'Inquiry summary'],
            ].map(([m, name]) => (
              <button
                className="choice"
                key={m}
                onClick={() => switchTo(template(crypto.randomUUID(), m))}
              >
                <Plus />
                {name}
              </button>
            ))}
            {!!flow?.versions.length && (
              <>
                <h4>Restore as draft</h4>
                {flow.versions.map((v, i) => (
                  <button
                    className="choice"
                    key={i}
                    disabled={busy}
                    onClick={() => {
                      edit(v)
                      go('Editor')
                      setFit((n) => n + 1)
                    }}
                  >
                    <History />v{i + 1} · {v.name}
                  </button>
                ))}
              </>
            )}
          </Panel>
        )}
        {panel === 'help' && (
          <Panel title="Editor help" close={() => open('')}>
            <h4>Build</h4>
            <p>
              Drag steps to arrange them. Click a step to edit it. Connect a right port to a left
              port or choose the next step in settings. Select a line to disconnect it.
            </p>
            <h4>Test</h4>
            <p>
              Choose Run workflow, then Start run. Try a budget of 1500 to follow the No branch.
              Expand steps in Run details to see data.
            </p>
            <h4>Save and publish</h4>
            <p>
              Save keeps an editable draft. Publish creates a local version you can restore from the
              workflow menu.{' '}
              {offline
                ? 'This offline demo stores data in this browser only.'
                : 'The webhook uses the latest published version.'}
            </p>
            <h4>Workspace</h4>
            <p>Workflow ID</p>
            <code>{g.id}</code>
          </Panel>
        )}
      </div>
      {tab === 'Editor' && (
        <footer>
          <span>
            <span className="dot" />
            {offline ? 'Offline demo' : 'Local workspace'}
          </span>
          <span>
            {g.steps.length} steps <i /> {g.links.length} connections
          </span>
          <button onClick={() => go('Runs')}>
            <History />
            Run history <ArrowRight />
          </button>
        </footer>
      )}
      {(error || notice) && (
        <div role="status" className={'toast ' + (error ? 'bad' : '')}>
          {error ? <AlertCircle /> : <CheckCircle2 />}
          {error || notice}
          <button
            onClick={() => {
              setError('')
              setNotice('')
            }}
          >
            <X />
          </button>
        </div>
      )}
    </main>
  )
}
