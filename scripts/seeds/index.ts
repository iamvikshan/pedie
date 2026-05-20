import { $ } from 'bun'

async function runAllSeeds() {
  console.log('🔥 Initializing Master Pedie Database Seed...')
  console.log('==============================================\n')

  try {
    // 01. Brands
    console.log('📦 Executing Chunk 1: Brands')
    await $`bun run src/scripts/seeds/01-brands.ts`
    console.log('\n')

    // 02. Categories
    console.log('📦 Executing Chunk 2: Categories')
    await $`bun run src/scripts/seeds/02-categories.ts`
    console.log('\n')

    // 03. Apple Products
    console.log('📦 Executing Chunk 3: Apple Products')
    await $`bun run src/scripts/seeds/03-products-apple.ts`
    console.log('\n')

    console.log('==============================================')
    console.log('✨ All Database Seeds Executed Successfully! ✨')
  } catch (error) {
    console.error('❌ FATAL: Seeding pipeline failed.', error)
    process.exit(1)
  }
}

runAllSeeds()
