import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { validate, execute } from '../lib/engine'
import { template, example } from '../lib/templates'
import { update, seed, Conflict, type Command } from '../lib/workspace'
import { transaction } from '../lib/server/store'

const graph = () => template('lead-intake')
const event: Command = { type: 'event', event: 'inquiry-01', id: 'lead-intake', input: example }
test('threshold is inclusive and only the chosen branch runs', () => {
  const r = execute(graph(), { ...example, budget: 3000 })
  assert.deepEqual(
    r.trace.map((t) => t.step.id),
    ['start', 'budget', 'save', 'team'],
  )
  assert.equal(r.records[0].table, 'Qualified leads')
  assert.match(r.trace.at(-1)!.detail, /Alex Morgan/)
})
test('smaller budgets skip notification', () => {
  const r = execute(graph(), { budget: 0 })
  assert.equal(r.records[0].table, 'Nurture list')
  assert.equal(r.trace.length, 3)
})
test('invalid budget types fail visibly', () => {
  const invalid: Record<string, string>[] = [{ budget: '3000' }, { name: 'Ann' }]
  for (const payload of invalid) assert.equal(execute(graph(), payload).status, 'failed')
})
test('failure after staging a write leaves no record', () => {
  const r = execute(graph(), { budget: 8000 })
  assert.equal(r.status, 'failed')
  assert.equal(r.records.length, 0)
  assert.match(r.trace.at(-1)!.detail, /Missing field/)
})
test('template rendering preserves the original input', () => {
  const r = execute(template('format', 'subject'), example)
  assert.equal(r.trace[0].output.subject, undefined)
  assert.equal(r.trace[1].output.subject, 'New request from Alex Morgan')
})
test('reject cycles', () => {
  const g = graph()
  g.links.push({ from: 'team', to: 'budget', port: 'next' })
  assert.throws(() => validate(g), /cycle/)
})
test('reject duplicate outputs, disconnected nodes and missing branches', () => {
  const g = graph()
  g.links.push(g.links[0])
  assert.throws(() => validate(g), /one connection/)
  g.links.pop()
  g.links.pop()
  assert.throws(() => validate(g), /Connect every/)
  g.links.pop()
  assert.throws(() => validate(g), /both branches/)
})
test('new drafts do not alter published versions or prior traces', () => {
  const state = seed(),
    g = graph()
  g.steps[1].value = '6500'
  update(state, { type: 'save', graph: g, revision: 1 })
  const old = update(state, event)!
  assert.equal(old.version, 1)
  assert.equal(old.records[0].table, 'Qualified leads')
  update(state, { type: 'publish', graph: g, revision: 2 })
  const current = update(state, { ...event, event: 'second' })!
  assert.equal(current.version, 2)
  assert.equal(current.records[0].table, 'Nurture list')
  assert.equal(update(state, event)!.id, old.id)
  assert.equal(old.trace[1].step.value, '3000')
})
test('stale saves and edits from a second tab get rejected', () => {
  const state = seed()
  update(state, { type: 'save', graph: graph(), revision: 1 })
  assert.throws(() => update(state, { type: 'save', graph: graph(), revision: 1 }), Conflict)
})
test('SQLite persists across connections, replays equivalent input once and rejects changed data', () => {
  const dir = mkdtempSync(join(tmpdir(), 'flowforge-'))
  try {
    const first = transaction(event, dir).result!
    const reversed = Object.fromEntries(Object.entries(example).reverse())
    assert.equal(transaction({ ...event, input: reversed }, dir).result!.id, first.id)
    assert.throws(() => transaction({ ...event, input: { budget: 1 } }, dir), Conflict)
    assert.equal(transaction(undefined, dir).state.runs.length, 1)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('API errors do not expose unexpected internal messages', async () => {
  const { failure } = await import('../lib/server/http')
  const response = failure(Error('private database path'))
  assert.equal(response.status, 500)
  assert.equal(response.headers.get('cache-control'), 'no-store')
  assert.doesNotMatch(JSON.stringify(await response.json()), /private database path/)
})

test('moving a node preserves execution version; editing a threshold creates an unversioned draft run', () => {
  const state = seed()
  const g = graph()
  g.steps[0].x += 10
  const moved = update(state, { type: 'test', graph: g, revision: 1, input: example })!
  assert.equal(moved.version, 1)
  assert.equal(moved.layoutChanged, true)
  assert.equal(moved.records[0].table, 'Qualified leads')
  const edited = structuredClone(g)
  edited.steps[1].value = '6000'
  const changed = update(state, { type: 'test', graph: edited, revision: 2, input: example })!
  assert.equal(changed.version, null)
  assert.equal(changed.layoutChanged, undefined)
  assert.equal(changed.records[0].table, 'Nurture list')
  assert.equal(update(state, event)!.version, 1)
})
