import { z } from 'zod'
import {
  graphSchema,
  execute,
  WorkflowError,
  payloadSchema,
  validate,
  type Graph,
  type Result,
} from './engine'
import { versionMatch } from './graph-version'
import { template } from './templates'
export type Flow = { draft: Graph; revision: number; versions: Graph[] }
export type Run = Result & {
  id: string
  flowId: string
  name: string
  date: string
  version: number | null
  layoutChanged?: true
  event?: string
}
export type Workspace = { flows: Flow[]; runs: Run[] }
export function seed(): Workspace {
  const draft = validate(template('lead-intake'))
  return { flows: [{ draft, revision: 1, versions: [draft] }], runs: [] }
}
const change = { graph: graphSchema, revision: z.number().int().nonnegative() }
export const commandSchema = z.discriminatedUnion('type', [
  z.object({ ...change, type: z.enum(['save', 'publish']) }),
  z.object({ ...change, type: z.literal('test'), input: payloadSchema }),
  z.object({
    type: z.literal('event'),
    id: z.string().max(64),
    input: payloadSchema,
    event: z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/),
  }),
])
export type Command = z.infer<typeof commandSchema>
export class Conflict extends Error {}
export function update(state: Workspace, request: Command): Run | undefined {
  const cmd = commandSchema.parse(request)
  const id = cmd.type === 'event' ? cmd.id : cmd.graph.id
  let flow = state.flows.find((f) => f.draft.id === id)
  if (cmd.type !== 'event') {
    if ((flow?.revision ?? 0) !== cmd.revision)
      throw new Conflict('This workflow changed elsewhere. Reload to get its latest version.')
    if (cmd.type !== 'save') validate(cmd.graph)
    if (!flow) {
      flow = { draft: cmd.graph, revision: 0, versions: [] }
      state.flows.unshift(flow)
    }
    flow.draft = cmd.graph
    flow.revision++
    if (cmd.type === 'publish') {
      flow.versions.push(cmd.graph)
      return
    }
    if (cmd.type === 'save') return
  }
  if (!flow || !('input' in cmd)) throw new WorkflowError('Workflow not found.')
  const published = flow.versions.at(-1)
  const graph = cmd.type === 'event' ? published : flow.draft
  if (!graph) throw new WorkflowError('Publish the workflow before sending events.')
  if (cmd.type === 'event') {
    const prev = state.runs.find((r) => r.flowId === id && r.event === cmd.event)
    if (prev) {
      const canonical = (d: object) =>
        JSON.stringify(Object.entries(d).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
      if (canonical(prev.trace[0].output) !== canonical(cmd.input))
        throw new Conflict('Event ID already used with different input.')
      return prev
    }
  }
  const result = execute(graph, cmd.input)
  const match = versionMatch(graph, published)
  const run: Run = {
    id: crypto.randomUUID(),
    date: new Date().toISOString(),
    flowId: id,
    name: graph.name,
    version: match === 'draft' ? null : flow.versions.length,
    ...(match === 'layout' ? { layoutChanged: true } : {}),
    event: cmd.type === 'event' ? cmd.event : undefined,
    ...result,
  }
  state.runs.unshift(run)
  return run
}
