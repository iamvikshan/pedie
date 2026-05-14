import { describe, expect, test } from 'bun:test'

const filePath = 'src/app/(store)/collections/[slug]/page.tsx'
const file = Bun.file(filePath)
if (!(await file.exists())) {
  throw new Error(`Test target file not found: ${filePath}`)
}
const src = await file.text()
describe('Collections Page', () => {
  test('uses Breadcrumbs component', () => {
    expect(src).toContain('<Breadcrumbs')
    expect(src).toContain("from '@components/ui/breadcrumbs'")
  })

  test('structured data uses Shop instead of Home', () => {
    expect(src).toContain("name: 'Shop'")
    expect(src).not.toContain("name: 'Home'")
  })

  test('structured data breadcrumb URL points to /shop', () => {
    expect(src).toContain('`${SITE_URL}/shop`')
  })
})
