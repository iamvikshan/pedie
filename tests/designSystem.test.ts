import { resolve } from 'node:path'
import { describe, expect, test } from 'bun:test'

const ROOT = resolve(import.meta.dir, '..')
const GLOBALS_CSS = `${ROOT}/src/app/globals.css`
const COMPONENTS_DIR = `${ROOT}/src/components`

function getFiles(dir: string, pattern = '**/*'): string[] {
  const glob = new Bun.Glob(pattern)
  return Array.from(glob.scanSync({ cwd: dir, absolute: true }))
}

function componentFiles(): string[] {
  return getFiles(COMPONENTS_DIR, '**/*.{ts,tsx,js,jsx}')
}

async function readComponent(relativePath: string): Promise<string> {
  return await Bun.file(`${COMPONENTS_DIR}/${relativePath}`).text()
}

const css = await Bun.file(GLOBALS_CSS).text()

// Split CSS into @theme (light) and .dark sections for structural validation
const darkBlockStart = css.indexOf('.dark {')
if (darkBlockStart === -1) {
  throw new Error(
    'globals.css is missing a ".dark {" block — dark-mode tokens cannot be validated'
  )
}
const themeBlock = css.slice(0, darkBlockStart)
const darkBlock = css.slice(darkBlockStart)

const requiredTokens = [
  '--color-pedie-success',
  '--color-pedie-success-bg',
  '--color-pedie-error',
  '--color-pedie-error-bg',
  '--color-pedie-warning',
  '--color-pedie-warning-bg',
  '--color-pedie-info',
  '--color-pedie-info-bg',
  '--color-pedie-sunken',
]

const primitiveTokens = ['--color-pedie-red', '--color-pedie-red-dark']

describe('Design System Tokens', () => {
  test.each(requiredTokens)(
    'globals.css @theme block contains semantic token %s',
    token => {
      expect(themeBlock).toContain(token)
    }
  )

  test.each(requiredTokens)(
    'globals.css .dark block contains semantic token %s',
    token => {
      expect(darkBlock).toContain(token)
    }
  )

  test.each(primitiveTokens)(
    'globals.css @theme block contains primitive token %s',
    token => {
      expect(themeBlock).toContain(token)
    }
  )

  // 4. Update tests to be async so we can await Bun.file().text()
  test('no component uses the banned pedie-primary token', async () => {
    const violations: string[] = []
    for (const file of componentFiles()) {
      const content = await Bun.file(file).text()
      if (content.includes('pedie-primary')) {
        violations.push(file.replace(`${ROOT}/`, ''))
      }
    }
    expect(violations).toEqual([])
  })

  test('no component uses bare pedie-muted token (should be pedie-text-muted)', async () => {
    const barePattern = /pedie-(?!text-)muted/g
    const violations: string[] = []
    for (const file of componentFiles()) {
      const content = await Bun.file(file).text()
      if (barePattern.test(content)) {
        violations.push(file.replace(`${ROOT}/`, ''))
        barePattern.lastIndex = 0
      }
    }
    expect(violations).toEqual([])
  })
})

describe('Phase 3: Dead Code Elimination', () => {
  test('footerNewsletterForm is not imported anywhere', async () => {
    const allFiles = getFiles(`${ROOT}/src`, '**/*.{ts,tsx,js,jsx}')
    const violations: string[] = []
    for (const file of allFiles) {
      const content = await Bun.file(file).text()
      if (
        content.includes('footerNewsletterForm') ||
        content.includes('FooterNewsletterForm')
      ) {
        violations.push(file.replace(`${ROOT}/`, ''))
      }
    }
    expect(violations).toEqual([])
  })

  test('no component file contains inline Google SVG (except googleIcon.tsx)', async () => {
    const googleSvgSnippet = ['M22', '.56 12', '.25'].join('')
    const violations: string[] = []
    for (const file of componentFiles()) {
      if (file.endsWith('googleIcon.tsx')) continue
      const content = await Bun.file(file).text()
      if (content.includes(googleSvgSnippet)) {
        violations.push(file.replace(`${ROOT}/`, ''))
      }
    }
    expect(violations).toEqual([])
  })
})

describe('Phase 4: Primitive Adoption', () => {
  const emojiPattern =
    /[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{FE00}-\u{FE0F}\u{1FA00}-\u{1FA6F}\u{1FA70}-\u{1FAFF}\u{200D}\u{20E3}\u{E0020}-\u{E007F}]/u

  test('no emoji icons in admin sidebar', async () => {
    const content = await Bun.file(`${COMPONENTS_DIR}/admin/sidebar.tsx`).text()
    const lines = content.split('\n')
    const violations: string[] = []
    for (const line of lines) {
      if (emojiPattern.test(line)) {
        violations.push(line.trim())
      }
    }
    expect(violations).toEqual([])
  })

  test('no emoji icons in admin kpiCards', async () => {
    const content = await Bun.file(
      `${COMPONENTS_DIR}/admin/kpiCards.tsx`
    ).text()
    const lines = content.split('\n')
    const violations: string[] = []
    for (const line of lines) {
      if (emojiPattern.test(line)) {
        violations.push(line.trim())
      }
    }
    expect(violations).toEqual([])
  })

  test('no hardcoded Tailwind colors in storefront components', async () => {
    const rawColorPattern =
      /(?:bg|text|border)-(?:green|red|blue|gray|yellow|orange|purple|pink|indigo|emerald|teal|cyan|amber|lime|violet|fuchsia|rose|slate|zinc|neutral|stone)-\d{2,3}/g
    const violations: string[] = []
    for (const file of componentFiles()) {
      const rel = file.replace(`${COMPONENTS_DIR}/`, '')
      if (rel.startsWith('ui/') || rel.startsWith('admin/')) continue
      const content = await Bun.file(file).text()
      const matches = content.match(rawColorPattern)
      if (matches) {
        violations.push(
          `${file.replace(`${ROOT}/`, '')}: ${matches.join(', ')}`
        )
      }
    }
    expect(violations).toEqual([])
  })

  test('targeted form components adopt Input, Alert, Select, and Spinner primitives', async () => {
    expect(await readComponent('auth/signinForm.tsx')).toContain(
      '@components/ui/input'
    )
    expect(await readComponent('auth/signinForm.tsx')).toContain(
      '@components/ui/alert'
    )
    expect(await readComponent('auth/signupForm.tsx')).toContain(
      '@components/ui/input'
    )
    expect(await readComponent('auth/signupForm.tsx')).toContain(
      '@components/ui/alert'
    )
    expect(await readComponent('checkout/shippingForm.tsx')).toContain(
      '@components/ui/input'
    )
    expect(await readComponent('checkout/mpesaPayment.tsx')).toContain(
      '@components/ui/input'
    )
    expect(await readComponent('checkout/mpesaPayment.tsx')).toContain(
      '@components/ui/alert'
    )
    expect(await readComponent('checkout/mpesaPayment.tsx')).toContain(
      '@components/ui/spinner'
    )
    expect(await readComponent('home/newsletterSignup.tsx')).toContain(
      '@components/ui/input'
    )
    expect(await readComponent('account/profileForm.tsx')).toContain(
      '@components/ui/input'
    )
    expect(await readComponent('account/profileForm.tsx')).toContain(
      '@components/ui/alert'
    )
    expect(await readComponent('catalog/sortDropdown.tsx')).toContain(
      '@components/ui/select'
    )
  })

  test('targeted badge components adopt the Badge primitive', async () => {
    expect(await readComponent('ui/productCard.tsx')).toContain(
      '@components/ui/badge'
    )
    expect(await readComponent('catalog/activeFilters.tsx')).toContain(
      '@components/ui/badge'
    )
    expect(await readComponent('ui/priceDisplay.tsx')).toContain(
      '@components/ui/badge'
    )
  })

  test('no source files use bg-pedie-dark', async () => {
    const allAppFiles = getFiles(`${ROOT}/src/app`, '**/*.{ts,tsx,js,jsx}')
    const filesToCheck = [...componentFiles(), ...allAppFiles]
    const unique = [...new Set(filesToCheck)]

    const violations: string[] = []
    for (const file of unique) {
      if ((await Bun.file(file).text()).includes('bg-pedie-dark')) {
        violations.push(file.replace(`${ROOT}/`, ''))
      }
    }

    expect(violations).toEqual([])
  })
})
