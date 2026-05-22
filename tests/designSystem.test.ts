import { resolve } from 'node:path'
import { describe, expect, test } from 'bun:test'

const ROOT = resolve(import.meta.dir, '..')
const GLOBALS_CSS = `${ROOT}/src/app/globals.css`
const SRC_DIR = `${ROOT}/src`

function getFiles(dir: string, pattern = '**/*'): string[] {
  const glob = new Bun.Glob(pattern)
  return Array.from(glob.scanSync({ cwd: dir, absolute: true }))
}

function srcFiles(): string[] {
  return getFiles(SRC_DIR, '**/*.{ts,tsx,js,jsx}')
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
  '--color-success',
  '--color-success-bg',
  '--color-error',
  '--color-error-bg',
  '--color-warning',
  '--color-warning-bg',
  '--color-info',
  '--color-info-bg',
  '--color-surface-sunken',
]

const primitiveTokens = ['--color-error', '--color-red-dark']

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
  test('no file in src/ uses the banned pedie-primary token', async () => {
    const violations: string[] = []
    for (const file of srcFiles()) {
      const content = await Bun.file(file).text()
      if (content.includes('pedie-primary')) {
        violations.push(file.replace(`${ROOT}/`, ''))
      }
    }
    expect(violations).toEqual([])
  })

  test('no file in src/ uses bare pedie-muted token (should be ink-muted)', async () => {
    const barePattern = /pedie-(?!text-)muted/g
    const violations: string[] = []
    for (const file of srcFiles()) {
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

  test('no file in src/ contains inline Google SVG (except googleIcon.tsx)', async () => {
    const googleSvgSnippet = ['M22', '.56 12', '.25'].join('')
    const violations: string[] = []
    for (const file of srcFiles()) {
      if (file.endsWith('googleIcon.tsx')) continue
      const content = await Bun.file(file).text()
      if (content.includes(googleSvgSnippet)) {
        violations.push(file.replace(`${ROOT}/`, ''))
      }
    }
    expect(violations).toEqual([])
  })
})
