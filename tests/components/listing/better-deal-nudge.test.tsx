import { describe, expect, test } from 'bun:test'

describe('BetterDealNudge', () => {
  test('server render omits the slide-in offset in the reduced-motion path', () => {
    const result = Bun.spawnSync(
      [
        'bun',
        '--eval',
        String.raw`import React from 'react'
import { renderToString } from 'react-dom/server'
import BetterDealNudge from './src/components/listing/betterDealNudge.tsx'

const html = renderToString(
  React.createElement(BetterDealNudge, {
    betterDeal: { sku: 'abc' },
    savings: 1000,
  })
)

console.log(html)`,
      ],
      {
        cwd: process.cwd(),
        env: {
          ...process.env,
          NODE_ENV: 'production',
        },
      }
    )

    expect(result.success).toBe(true)

    const html = result.stdout.toString()

    expect(html).toContain('Save KES 1,000')
    expect(html).toContain('href="/listings/abc"')
    expect(html).not.toContain('translateY(-10px)')
  })
})
