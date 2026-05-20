import { createClient } from '@supabase/supabase-js'
import fs from 'fs'
import path from 'path'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
const supabase = createClient(supabaseUrl, supabaseServiceKey)

// The bucket we used in Step 09
const BUCKET_NAME = 'product-images'
const LOCAL_DIR = path.join(process.cwd(), 'public', 'images', 'products')

// The old prefixes we want to purge
const brandPrefixes = [
  'apple-',
  'samsung-',
  'google-',
  'microsoft-',
  'lenovo-',
  'sony-',
  'jbl-',
  'nintendo-',
  'valve-',
  'canon-',
  'nikon-',
  'gopro-',
]

async function cleanupGhostImages() {
  console.log('🧹 Starting Ghost Image Cleanup...\n')

  let deletedLocal = 0
  let deletedRemote = 0

  // ---------------------------------------------------------
  // 1. Clean Local Files
  // ---------------------------------------------------------
  console.log('📂 Scanning local directory...')
  if (fs.existsSync(LOCAL_DIR)) {
    const localFiles = fs.readdirSync(LOCAL_DIR)

    for (const file of localFiles) {
      const isGhostFile = brandPrefixes.some(prefix => file.startsWith(prefix))

      if (isGhostFile) {
        fs.unlinkSync(path.join(LOCAL_DIR, file))
        console.log(`  🗑️ Deleted local file: ${file}`)
        deletedLocal++
      }
    }
  } else {
    console.log('  ⚠️ Local directory not found, skipping.')
  }

  // ---------------------------------------------------------
  // 2. Clean Supabase Bucket
  // ---------------------------------------------------------
  console.log('\n☁️ Scanning Supabase bucket...')

  const { data: bucketFiles, error: listError } = await supabase.storage
    .from(BUCKET_NAME)
    .list()

  if (listError) {
    console.error('  ❌ Failed to list bucket files:', listError.message)
  } else if (bucketFiles && bucketFiles.length > 0) {
    // Find all files in the bucket that start with a brand prefix
    const filesToDelete = bucketFiles
      .filter(file =>
        brandPrefixes.some(prefix => file.name.startsWith(prefix))
      )
      .map(file => file.name)

    if (filesToDelete.length > 0) {
      const { error: deleteError } = await supabase.storage
        .from(BUCKET_NAME)
        .remove(filesToDelete)

      if (deleteError) {
        console.error(
          '  ❌ Failed to delete remote files:',
          deleteError.message
        )
      } else {
        filesToDelete.forEach(file => {
          console.log(`  🗑️ Deleted remote file: ${file}`)
          deletedRemote++
        })
      }
    } else {
      console.log('  ✨ No ghost files found in Supabase bucket.')
    }
  }

  console.log('\n🎉 Cleanup Complete!')
  console.log(
    `📊 Summary: Removed ${deletedLocal} local files and ${deletedRemote} remote files.`
  )
}

cleanupGhostImages()
