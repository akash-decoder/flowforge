import { transaction } from '../../../lib/store'
import { commandSchema } from '../../../lib/workspace'
import { failure, local, readJson } from '../../../lib/http'
export const dynamic = 'force-dynamic'
export function GET(req: Request) {
  try {
    local(req)
    return Response.json(transaction(), { headers: { 'Cache-Control': 'no-store' } })
  } catch (e) {
    return failure(e)
  }
}
export async function POST(req: Request) {
  try {
    local(req)
    const cmd = commandSchema.parse(await readJson(req))
    if (cmd.type === 'event') throw Error('Use the webhook endpoint.')
    return Response.json(transaction(cmd))
  } catch (e) {
    return failure(e)
  }
}
