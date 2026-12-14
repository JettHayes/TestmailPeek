import type { VercelRequest, VercelResponse } from '@vercel/node'
import {
  executeTestmailRequest,
  makeErrorResult,
  parseAndValidateRequest,
} from './_testmail.js'

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('Content-Type', 'application/json; charset=utf-8')

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    const methodErr = makeErrorResult(405, 'VALIDATION_ERROR', 'Method not allowed. Use POST.')
    res.status(methodErr.status).json(methodErr.body)
    return
  }

  // SECURITY: Read credentials strictly from POST JSON body, never from req.query.
  const validated = parseAndValidateRequest(req.body)
  if (!validated.ok) {
    res.status(validated.result.status).json(validated.result.body)
    return
  }

  try {
    const result = await executeTestmailRequest(validated.value)
    if (result.body.retryAfterSeconds !== undefined) {
      res.setHeader('Retry-After', String(result.body.retryAfterSeconds))
    }
    res.status(result.status).json(result.body)
  } catch (error) {
    const detail = error instanceof Error ? error.message : 'Unexpected proxy error.'
    const fallbackErr = makeErrorResult(502, 'UPSTREAM_ERROR', detail, {
      apikey: validated.value.apikey,
    })
    res.status(fallbackErr.status).json(fallbackErr.body)
  }
}
