import { seed, update, type Workspace, type Command, type Run } from '../lib/workspace'
const key = 'flowforge:v1'
export const offline = process.env.NEXT_PUBLIC_OFFLINE === 'true'
export async function request(cmd?: Command): Promise<{ state: Workspace; result?: Run }> {
  if (offline) {
    const saved = localStorage.getItem(key)
    const state: Workspace = saved ? JSON.parse(saved) : seed()
    const result = cmd ? update(state, cmd) : undefined
    if (cmd) localStorage.setItem(key, JSON.stringify(state))
    return { state, result }
  }
  const res = await fetch(
    '/api/workspace',
    cmd
      ? {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(cmd),
        }
      : { cache: 'no-store' },
  )
  const body = await res.json()
  if (!res.ok) throw Error(body.error || 'Unable to access workspace')
  return body
}
