import { ZodError } from 'zod'
import { Conflict } from '../workspace'
import { WorkflowError } from '../engine'

export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message)
  }
}
export function local(req: Request) {
  const host = req.headers.get('host') || ''
  const origin = req.headers.get('origin')
  if (
    !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host) ||
    (origin && origin !== 'http://' + host && origin !== 'https://' + host)
  )
    throw new HttpError(403, 'Use the local app on localhost.')
}
export async function readJson(req: Request) {
  if (req.headers.get('content-type')?.split(';')[0].trim() !== 'application/json')
    throw new HttpError(415, 'Expected application/json.')
  const reader = req.body?.getReader()
  if (!reader) throw new HttpError(400, 'Missing request body.')
  const decoder = new TextDecoder()
  let size = 0,
    text = ''
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    if ((size += value.length) > 65536) {
      await reader.cancel()
      throw new HttpError(413, 'Request exceeds 64 KiB.')
    }
    text += decoder.decode(value, { stream: true })
  }
  try {
    return JSON.parse(text + decoder.decode()) as unknown
  } catch {
    throw new HttpError(400, 'Enter valid JSON.')
  }
}
export function failure(e: unknown) {
  const respond = (status: number, error: string) =>
    Response.json({ error }, { status, headers: { 'Cache-Control': 'no-store' } })
  if (e instanceof HttpError) return respond(e.status, e.message)
  if (e instanceof Conflict) return respond(409, e.message)
  if (e instanceof WorkflowError) return respond(400, e.message)
  if (e instanceof ZodError) {
    return respond(
      400,
      'Check the workflow and input. Use simple field names and flat text, numbers or booleans.',
    )
  }
  return respond(500, 'The workspace is unavailable. Check the server and try again.')
}
