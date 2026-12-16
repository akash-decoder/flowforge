import { z } from 'zod'

const key = z
  .string()
  .regex(/^[a-zA-Z][a-zA-Z0-9_]{0,47}$/)
  .refine((k) => !Object.hasOwn(Object.prototype, k))
const id = z.string().regex(/^[\w-]{1,64}$/)
export const payloadSchema = z
  .record(key, z.union([z.string().max(1000), z.number(), z.boolean()]))
  .refine((v) => Object.keys(v).length <= 32)
export const kinds = ['trigger', 'condition', 'transform', 'record', 'notify'] as const
const stepSchema = z.object({
  id,
  kind: z.enum(kinds),
  label: z.string().trim().min(1).max(60),
  x: z.number().min(-5000).max(5000),
  y: z.number().min(-5000).max(5000),
  field: z.string().max(48),
  op: z.enum(['equals', 'at least', 'below', 'contains']),
  value: z.string().max(300),
})
export const graphSchema = z.object({
  id,
  name: z.string().trim().min(1).max(80),
  steps: z.array(stepSchema).min(1).max(32),
  links: z.array(z.object({ from: id, to: id, port: z.enum(['next', 'yes', 'no']) })).max(64),
})
export type Graph = z.infer<typeof graphSchema>
export type Step = z.infer<typeof stepSchema>
export type Link = Graph['links'][number]
export type Payload = z.infer<typeof payloadSchema>
export type Trace = { step: Step; output: Payload; detail: string; failed?: boolean }
export type Result = {
  status: 'success' | 'failed'
  trace: Trace[]
  records: { table: string; data: Payload }[]
}
export class WorkflowError extends Error {}

export function validate(graph: Graph) {
  const g = graphSchema.parse(graph)
  const byId = new Map(g.steps.map((s) => [s.id, s]))
  if (byId.size !== g.steps.length) throw new WorkflowError('Every step needs a unique ID.')
  const roots = g.steps.filter((s) => s.kind === 'trigger')
  if (roots.length !== 1) throw new WorkflowError('Use exactly one trigger.')
  const seen = new Set<string>()
  function visit(s: Step) {
    if (seen.has(s.id))
      throw new WorkflowError('Remove the cycle or joined paths at ' + s.label + '.')
    seen.add(s.id)
    if (['condition', 'transform'].includes(s.kind) && !key.safeParse(s.field).success)
      throw new WorkflowError('Choose a valid field in ' + s.label + '.')
    if (s.kind !== 'trigger' && !s.value.trim())
      throw new WorkflowError('Complete the settings for ' + s.label + '.')
    if (
      s.kind === 'condition' &&
      ['below', 'at least'].includes(s.op) &&
      !Number.isFinite(Number(s.value))
    )
      throw new WorkflowError('Enter a numeric threshold.')
    const out = g.links.filter((l) => l.from === s.id)
    const ports = new Set(out.map((l) => l.port))
    if (ports.size !== out.length) throw new WorkflowError('Each output can have one connection.')
    if (s.kind === 'condition') {
      if (!ports.has('yes') || !ports.has('no') || ports.has('next'))
        throw new WorkflowError('Connect both branches of ' + s.label + '.')
    } else if (ports.has('yes') || ports.has('no') || (s.kind === 'trigger' && !out.length))
      throw new WorkflowError('Check the outgoing connection on ' + s.label + '.')
    for (const edge of out) {
      const next = byId.get(edge.to)
      if (!next) throw new WorkflowError('A link points to a missing step.')
      visit(next)
    }
  }
  visit(roots[0])
  if (seen.size !== g.steps.length || g.links.some((l) => !byId.has(l.from)))
    throw new WorkflowError('Connect every step to the trigger.')
  return g
}
function matches(s: Step, data: Payload) {
  if (!Object.hasOwn(data, s.field)) throw new WorkflowError('Missing field: ' + s.field)
  const v = data[s.field]
  if (s.op === 'equals') return String(v) === s.value
  if (s.op === 'contains') return String(v).includes(s.value)
  if (typeof v !== 'number') throw new WorkflowError(s.field + ' must be a number.')
  return s.op === 'below' ? v < Number(s.value) : v >= Number(s.value)
}
function render(template: string, data: Payload) {
  const result = template.replace(/{{\s*(\w+)\s*}}/g, (_, k: string) => {
    if (!Object.hasOwn(data, k)) throw new WorkflowError('Missing field: ' + k)
    return String(data[k])
  })
  if (result.length > 1000) throw new WorkflowError('Output exceeds 1,000 characters.')
  return result
}
export function execute(graph: Graph, input: Payload): Result {
  const g = validate(graph)
  let data = payloadSchema.parse(input)
  const trace: Trace[] = [],
    records: Result['records'] = []
  let step = g.steps.find((s) => s.kind === 'trigger')
  while (step) {
    const s: Step = step
    let port: Link['port'] = 'next',
      detail = 'Input received'
    try {
      if (s.kind === 'condition') {
        port = matches(s, data) ? 'yes' : 'no'
        detail = 'Branch: ' + port
      }
      if (s.kind === 'transform') {
        data = { ...data, [s.field]: render(s.value, data) }
        detail = 'Set ' + s.field
      }
      if (s.kind === 'record') {
        records.push({ table: s.value, data })
        detail = 'Record staged for ' + s.value
      }
      if (s.kind === 'notify') detail = 'Preview only: ' + render(s.value, data)
      trace.push({ step: s, output: data, detail })
    } catch (e) {
      trace.push({ step: s, output: data, detail: (e as Error).message, failed: true })
      return { status: 'failed', trace, records: [] }
    }
    const next = g.links.find((l) => l.from === s.id && l.port === port)
    step = g.steps.find((t) => t.id === next?.to)
  }
  return { status: 'success', trace, records }
}
