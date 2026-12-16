import { X, Trash2, ArrowRight, CheckCircle2, AlertCircle } from 'lucide-react'
import { SymbolBox, meta } from './Canvas'
import type { Step, Graph, Link } from '../lib/engine'
import { runVersion } from './run-version'
import type { Run } from '../lib/workspace'
export function Panel({
  title,
  close,
  children,
}: {
  title: string
  close: () => void
  children: React.ReactNode
}) {
  return (
    <aside>
      <div className="sectiontitle">
        <h3>{title}</h3>
        <button aria-label="Close panel" onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </aside>
  )
}
export function Inspector({
  s,
  g,
  edit,
  close,
}: {
  s: Step
  g: Graph
  edit: (graph: Graph) => void
  close: () => void
}) {
  function patch(part: Partial<Step>) {
    edit({ ...g, steps: g.steps.map((t) => (t.id === s.id ? { ...t, ...part } : t)) })
  }
  function wire(port: Link['port'], to: string) {
    const links = g.links.filter((l) => l.from !== s.id || l.port !== port)
    if (to) links.push({ from: s.id, port, to })
    edit({ ...g, links })
  }
  return (
    <Panel title="Step settings" close={close}>
      <div className="kind">
        <SymbolBox kind={s.kind} />
        {meta[s.kind].name}
      </div>
      <label>
        Step name
        <input maxLength={60} value={s.label} onChange={(e) => patch({ label: e.target.value })} />
      </label>
      {['transform', 'condition'].includes(s.kind) && (
        <label>
          {s.kind === 'transform' ? 'Output field' : 'Input field'}
          <input
            value={s.field}
            maxLength={48}
            onChange={(e) => patch({ field: e.target.value })}
          />
        </label>
      )}
      {s.kind === 'condition' && (
        <label>
          Operator
          <select value={s.op} onChange={(e) => patch({ op: e.target.value as Step['op'] })}>
            {['at least', 'below', 'equals', 'contains'].map((op) => (
              <option key={op}>{op}</option>
            ))}
          </select>
        </label>
      )}
      {s.kind !== 'trigger' && (
        <label>
          {
            {
              record: 'Collection',
              condition: 'Value',
              notify: 'Message preview',
              transform: 'Template',
            }[s.kind]
          }
          <input
            maxLength={300}
            value={s.value}
            onChange={(e) => patch({ value: e.target.value })}
          />
        </label>
      )}
      {['notify', 'transform'].includes(s.kind) && (
        <p>
          Use {'{{name}}'} to insert a field from your input. Notifications stay in the run log.
        </p>
      )}
      {s.kind === 'trigger' && (
        <p>
          Run the workflow with sample JSON. The local server also accepts authenticated webhooks
          for published versions.
        </p>
      )}
      <h4>Connections</h4>
      {(s.kind === 'condition' ? (['yes', 'no'] as const) : (['next'] as const)).map((port) => (
        <label key={port}>
          {port === 'next' ? 'Next step' : port === 'yes' ? 'If true' : 'If false'}
          <select
            value={g.links.find((l) => l.from === s.id && l.port === port)?.to || ''}
            onChange={(e) => wire(port, e.target.value)}
          >
            <option value="">End here</option>
            {g.steps
              .filter((t) => t.id !== s.id && t.kind !== 'trigger')
              .map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
          </select>
        </label>
      ))}
      {s.kind !== 'trigger' && (
        <button
          className="danger"
          onClick={() => {
            edit({
              ...g,
              steps: g.steps.filter((t) => s.id !== t.id),
              links: g.links.filter((l) => s.id !== l.from && s.id !== l.to),
            })
            close()
          }}
        >
          <Trash2 />
          Remove step
        </button>
      )}
    </Panel>
  )
}
export function TracePanel({ run, close }: { run: Run; close: () => void }) {
  return (
    <Panel title="Run details" close={close}>
      <div className={'status ' + run.status}>
        {run.status === 'success' ? <CheckCircle2 /> : <AlertCircle />}
        {run.status === 'success' ? 'Run completed' : 'Run failed'}
      </div>
      <p>
        {run.name} · {runVersion(run)}
        <br />
        {new Date(run.date).toLocaleString()}
      </p>
      {run.trace.map((t) => (
        <details key={t.step.id} open={t.failed}>
          <summary>
            <SymbolBox kind={t.step.kind} />
            <div>
              <b>{t.step.label}</b>
              <small>{t.detail}</small>
            </div>
            <ArrowRight size={14} />
          </summary>
          <pre>{JSON.stringify(t.output, null, 2)}</pre>
        </details>
      ))}
      <p>
        {run.records.length} records saved.{' '}
        {run.status === 'failed'
          ? 'All staged writes were discarded.'
          : 'Notifications are previews only.'}
      </p>
    </Panel>
  )
}
