import { describe, expect, test } from 'bun:test'

const src = await Bun.file(
  'src/components/listing/productDescription.tsx'
).text()

describe('ProductDescription', () => {
  test('uses stable string keys for key features', () => {
    expect(src).toContain('key={feature}')
    expect(src).not.toContain('key={index}')
  })
})
