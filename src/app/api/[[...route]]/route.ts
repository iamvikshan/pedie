import { app } from "@server/app"

function handleRequest(request: Request): Promise<Response> | Response {
  return app.fetch(request)
}

export const GET = handleRequest
export const POST = handleRequest
export const PUT = handleRequest
export const PATCH = handleRequest
export const DELETE = handleRequest
