import type { Run } from '../lib/workspace'

export function runVersion(run: Run) {
  if (run.version === null) return 'Draft'
  return 'v' + run.version + (run.layoutChanged ? ' · Layout changed' : '')
}
