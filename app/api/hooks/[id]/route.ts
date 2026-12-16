import { payloadSchema } from '../../../../lib/engine'
import { transaction } from '../../../../lib/server/store'
import { failure, local, readJson, HttpError } from '../../../../lib/server/http'
import { webhookKey } from '../../../../lib/server/config'
import { timingSafeEqual } from 'node:crypto'
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    local(req)
    const secret = webhookKey()
    const expected = Buffer.from('Bearer ' + secret)
    const token = Buffer.from(req.headers.get('authorization') || '')
    if (!secret || token.length !== expected.length || !timingSafeEqual(token, expected))
      throw new HttpError(401, 'Invalid or unconfigured webhook key.')
    const { id } = await params
    const input = payloadSchema.parse(await readJson(req))
    const { result } = transaction({
      type: 'event',
      id,
      event: req.headers.get('idempotency-key') || '',
      input,
    })
    return Response.json({ id: result?.id, status: result?.status, version: result?.version })
  } catch (e) {
    return failure(e)
  }
}
