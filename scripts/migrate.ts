import {
  deleteAsset,
  downloadAsset,
  listAssets,
  uploadAsset,
} from "@/lib/admin/r2Edge"

const TEMP_TAR_PATH = "/tmp/migration.tar.gz"

async function runBackup(): Promise<void> {
  console.log("Starting workspace migration backup...")

  const accountId = process.env.R2_ACCOUNT_ID
  const accessKeyId = process.env.R2_ACCESS_KEY_ID
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY
  if (!accountId || !accessKeyId || !secretAccessKey) {
    throw new Error(
      "Missing Cloudflare R2 credentials (R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY) in environment.",
    )
  }

  // Delete existing backup package(s) under migration/ to ensure only one backup package exists at a time
  console.log("Checking for existing remote backup packages in R2...")
  try {
    const assets = await listAssets("migration/")
    if (assets.length > 0) {
      console.log(
        `Found ${assets.length} existing remote backup package(s). Deleting...`,
      )
      for (const asset of assets) {
        console.log(`Deleting remote backup: ${asset.key}`)
        await deleteAsset(asset.key)
      }
    } else {
      console.log("No existing remote backup packages found.")
    }
  } catch (error) {
    console.warn(
      "Warning: Failed to list/delete existing remote backups. Proceeding...",
      error,
    )
  }

  const homeDir = process.env.HOME ?? "/root"
  const workspaceDir = process.cwd()

  const stripLeadingSlash = (p: string) => (p.startsWith("/") ? p.slice(1) : p)
  const geminiPath = stripLeadingSlash(`${homeDir}/.gemini`)
  const atlasPath = stripLeadingSlash(`${homeDir}/.atlasrc`)
  const envPath = stripLeadingSlash(`${workspaceDir}/.env`)
  const supabasePath = stripLeadingSlash(`${workspaceDir}/supabase`)
  const gossipPath = stripLeadingSlash(`${workspaceDir}/.gossip`)

  // Create the ephemeral tarball backup using Bun.spawnSync (No Node child_process used)
  console.log("Creating tarball archive...")
  const tarPack = Bun.spawnSync([
    "tar",
    "-czf",
    TEMP_TAR_PATH,
    "-C",
    "/",
    geminiPath,
    atlasPath,
    envPath,
    supabasePath,
    gossipPath,
  ])

  if (!tarPack.success) {
    const errorMsg = tarPack.stderr.toString()
    throw new Error(`Failed to create tarball archive: ${errorMsg}`)
  }
  console.log(`Tarball created successfully at ${TEMP_TAR_PATH}`)

  // Generate dynamic key name: dd-mm-hhmm-pedie-mg.tar.gz under migration/ prefix
  const now = new Date()
  const dd = String(now.getDate()).padStart(2, "0")
  const mm = String(now.getMonth() + 1).padStart(2, "0")
  const hh = String(now.getHours()).padStart(2, "0")
  const min = String(now.getMinutes()).padStart(2, "0")
  const backupKey = `migration/${dd}-${mm}-${hh}${min}-pedie-mg.tar.gz`

  // Upload tarball to Cloudflare R2 using Bun.file (No Node fs used)
  console.log(`Uploading archive to R2 under key: ${backupKey}...`)
  try {
    const file = Bun.file(TEMP_TAR_PATH)
    const fileBuffer = await file.arrayBuffer()
    await uploadAsset(backupKey, fileBuffer, "application/gzip")
    console.log("Archive uploaded to R2 successfully.")
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    throw new Error(`Failed to upload archive to R2: ${message}`)
  } finally {
    // Local cleanup using Bun native process spawn
    Bun.spawnSync(["rm", "-f", TEMP_TAR_PATH])
    console.log(`Cleaned up local file: ${TEMP_TAR_PATH}`)
  }

  console.log("Workspace migration backup completed successfully!")
}

async function runRestore(): Promise<void> {
  console.log("Starting workspace migration restore...")

  const accountId = process.env.R2_ACCOUNT_ID
  const accessKeyId = process.env.R2_ACCESS_KEY_ID
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY
  if (!accountId || !accessKeyId || !secretAccessKey) {
    throw new Error(
      "Missing Cloudflare R2 credentials (R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY) in environment.",
    )
  }

  // Find the migration backup in R2 under migration/
  console.log("Listing migration backups in R2...")
  const assets = await listAssets("migration/")
  const sortedBackupAssets = assets
    .filter(
      asset =>
        asset.key.endsWith("-pedie-mg.tar.gz") ||
        asset.key === "migration/pedie-developer-state.tar.gz",
    )
    .sort(
      (a, b) =>
        new Date(b.lastModified).getTime() - new Date(a.lastModified).getTime(),
    )

  const latestBackup = sortedBackupAssets[0]
  if (!latestBackup) {
    throw new Error("No backup package found in R2 under migration/ prefix.")
  }

  const backupKey = latestBackup.key
  console.log(
    `Found migration backup: ${backupKey} (last modified: ${latestBackup.lastModified})`,
  )

  // Fetch the backup file from R2 using extended downloadAsset in r2Edge
  console.log(`Downloading archive from R2 at key: ${backupKey}...`)
  try {
    const arrayBuffer = await downloadAsset(backupKey)
    await Bun.write(TEMP_TAR_PATH, arrayBuffer)
    console.log(`Archive downloaded successfully to ${TEMP_TAR_PATH}`)
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    throw new Error(`Failed to download archive from R2: ${message}`)
  }

  try {
    // Extract the tarball locally using Bun.spawnSync (No Node child_process used)
    console.log("Extracting archive...")
    const tarUnpack = Bun.spawnSync(["tar", "-xzf", TEMP_TAR_PATH, "-C", "/"])
    if (!tarUnpack.success) {
      const errorMsg = tarUnpack.stderr.toString()
      throw new Error(`Failed to extract tarball archive: ${errorMsg}`)
    }
    console.log("Archive extracted successfully.")
  } finally {
    // Clean up temporary local tarball using Bun native spawn (guaranteed to execute)
    Bun.spawnSync(["rm", "-f", TEMP_TAR_PATH])
    console.log(`Cleaned up local file: ${TEMP_TAR_PATH}`)
  }

  console.log("Workspace migration restore completed successfully!")
}

async function main(): Promise<void> {
  const args = process.argv.slice(2)
  const cmd = args[0]

  if (cmd === "backup") {
    await runBackup()
  } else if (cmd === "restore") {
    await runRestore()
  } else {
    console.error("Usage: bun run scripts/migrate.ts <backup|restore>")
    process.exit(1)
  }
}

main().catch((error: unknown) => {
  console.error("Migration error:", error)
  process.exit(1)
})
