import { Play } from 'lucide-react'
import { example } from '../lib/templates'
import { Panel } from './Panel'

const qualified = JSON.stringify(example, null, 2)
const nurture = JSON.stringify({ ...example, budget: 1500 }, null, 2)
const failed = JSON.stringify(
  { email: example.email, budget: example.budget, service: example.service },
  null,
  2,
)

export default function RunInputPanel({
  input,
  setInput,
  busy,
  close,
  start,
  showExamples,
}: {
  input: string
  setInput: (input: string) => void
  busy: boolean
  close: () => void
  start: () => void
  showExamples: boolean
}) {
  return (
    <Panel title="Run workflow" close={close}>
      <p>
        Test your current draft with sample data. This saves the draft and any resulting records
        locally.
      </p>
      {showExamples && (
        <div className="actions" role="group" aria-label="Example inputs">
          <button onClick={() => setInput(qualified)}>Qualified</button>
          <button onClick={() => setInput(nurture)}>Nurture</button>
          <button onClick={() => setInput(failed)}>Missing name</button>
        </div>
      )}
      <label>
        Input JSON
        <textarea
          spellCheck={false}
          rows={10}
          value={input}
          onChange={(e) => setInput(e.target.value)}
        />
      </label>
      <div className="actions">
        <button onClick={() => setInput(qualified)}>Reset sample</button>
        <button disabled={busy} className="primary" onClick={start}>
          <Play />
          Start run
        </button>
      </div>
    </Panel>
  )
}
