import { ArrowRight, Database } from 'lucide-react'
import type { Run } from '../lib/workspace'
import { runVersion } from './run-version'

export default function RunHistory({
  tab,
  workflowId,
  history,
  selectRun,
  openEditor,
}: {
  tab: 'Runs' | 'Records'
  workflowId: string
  history: Run[]
  selectRun: (run: Run) => void
  openEditor: () => void
}) {
  const runs = history.filter((run) => run.flowId === workflowId)
  const records =
    tab === 'Records'
      ? runs.flatMap((run) => run.records.map((record) => ({ ...record, run })))
      : []
  return (
    <section className="table">
      <h2>{tab === 'Runs' ? 'Run history' : 'Saved records'}</h2>
      {tab === 'Runs' ? (
        <>
          <p>
            {runs.length} runs · {runs.filter((r) => r.status === 'success').length} successful ·{' '}
            {runs.filter((r) => r.status === 'failed').length} failed
          </p>
          {runs.map((r) => (
            <button className="row" key={r.id} onClick={() => selectRun(r)}>
              <span className={'status ' + r.status}>{r.status}</span>
              <b>{r.name}</b>
              <span>{runVersion(r)}</span>
              <span>{r.trace.length} steps</span>
              <time>{new Date(r.date).toLocaleString()}</time>
              <ArrowRight />
            </button>
          ))}
        </>
      ) : (
        records.map((rec, i) => (
          <button className="row" key={i} onClick={() => selectRun(rec.run)}>
            <Database />
            <b>{rec.table}</b>
            <code>{JSON.stringify(rec.data)}</code>
            <time>{new Date(rec.run.date).toLocaleString()}</time>
            <ArrowRight />
          </button>
        ))
      )}
      {!(tab === 'Runs' ? runs : records).length && (
        <div className="empty">
          <Database />
          <h3>No {tab.toLowerCase()} yet</h3>
          <button className="outline" onClick={openEditor}>
            Open editor
          </button>
        </div>
      )}
    </section>
  )
}
