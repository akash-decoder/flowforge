import { transaction } from '../../../../lib/store'
import { failure, local, readJson } from '../../../../lib/http'
import { timingSafeEqual } from 'node:crypto'
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    local(req)
    const secret = process.env.FLOWFORGE_WEBHOOK_KEY
    const expected = Buffer.from('Bearer ' + secret)
    const token = Buffer.from(req.headers.get('authorization') || '')
    if (!secret || token.length !== expected.length || !timingSafeEqual(token, expected))
      return Response.json({ error: 'Invalid or unconfigured webhook key.' }, { status: 401 })
    const { id } = await params
    const input = await readJson(req)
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
