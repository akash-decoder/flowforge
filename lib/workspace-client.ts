import { seed, update, type Workspace, type Command, type Run } from './workspace'
const key = 'flowforge:v1'
export const offline = process.env.NEXT_PUBLIC_OFFLINE === 'true'
export async function request(cmd?: Command): Promise<{ state: Workspace; result?: Run }> {
  if (offline) {
    let saved: string | null
    try {
      saved = localStorage.getItem(key)
    } catch {
      throw Error('Browser storage is unavailable. Allow local storage and try again.')
    }
    let state: Workspace
    try {
      state = saved === null ? seed() : JSON.parse(saved)
      if (!Array.isArray(state.flows) || !state.flows[0]?.draft || !Array.isArray(state.runs)) {
        throw Error('Invalid workspace data')
      }
    } catch {
      throw Error('Saved workspace data could not be read. Your stored data was not changed.')
    }
    const result = cmd ? update(state, cmd) : undefined
    if (cmd) {
      try {
        localStorage.setItem(key, JSON.stringify(state))
      } catch {
        throw Error('Could not save in this browser. Check available storage and try again.')
      }
    }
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
  const body = await res.json().catch(() => null)
  if (!res.ok || !body?.state) {
    throw Error(typeof body?.error === 'string' ? body.error : 'Unable to access workspace.')
  }
  return body
}
