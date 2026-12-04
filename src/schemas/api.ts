import { z } from "@schemas/supazod"

export const apiErrorSchema = z.object({
  error: z.string(),
})

export const healthResponseSchema = z.object({
  ok: z.boolean(),
})
