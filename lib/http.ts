import { ZodError } from 'zod'
import { Conflict } from './workspace'
export function local(req: Request) {
  const host = req.headers.get('host') || ''
  const origin = req.headers.get('origin')
  if (
    !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host) ||
    (origin && origin !== 'http://' + host && origin !== 'https://' + host)
  )
    throw Error('Use the local app on localhost.')
}
export async function readJson(req: Request) {
  if (req.headers.get('content-type')?.split(';')[0].trim() !== 'application/json')
    throw Error('Expected application/json.')
  const reader = req.body?.getReader()
  if (!reader) throw Error('Missing request body.')
  const decoder = new TextDecoder()
  let size = 0,
    text = ''
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    if ((size += value.length) > 65536) {
      await reader.cancel()
      throw Error('Request exceeds 64 KiB.')
    }
    text += decoder.decode(value, { stream: true })
  }
  return JSON.parse(text + decoder.decode())
}
export function failure(e: unknown) {
  const error =
    e instanceof ZodError
      ? 'Check the workflow and input. Use simple field names and flat text, numbers or booleans.'
      : e instanceof Error
        ? e.message
        : 'Request failed.'
  return Response.json({ error }, { status: e instanceof Conflict ? 409 : 400 })
}
