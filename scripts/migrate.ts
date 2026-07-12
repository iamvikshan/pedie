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

  const homeDir = process.env.HOME ?? "/root"
  const workspaceDir = process.cwd()

  const stripLeadingSlash = (p: string) => (p.startsWith("/") ? p.slice(1) : p)
  const geminiPath = stripLeadingSlash(`${homeDir}/.gemini`)
  const hermesPath = stripLeadingSlash(`${homeDir}/.hermes`)
  const atlasPath = stripLeadingSlash(`${homeDir}/.atlasrc`)
  const envPath = stripLeadingSlash(`${workspaceDir}/.env`)
  const supabasePath = stripLeadingSlash(`${workspaceDir}/supabase`)
  const gossipPath = stripLeadingSlash(`${workspaceDir}/.gossip`)
  const opencodeConfigPath = stripLeadingSlash(`${homeDir}/.config/opencode`)
  const opencodeProjectPath = stripLeadingSlash(`${workspaceDir}/.opencode`)
  const opencodeProjectCfg = stripLeadingSlash(`${workspaceDir}/opencode.json`)

  // Create the ephemeral tarball backup using Bun.spawnSync (No Node child_process used)
  console.log("Creating tarball archive...")
  const tarPack = Bun.spawnSync([
    "tar",
    "-czf",
    TEMP_TAR_PATH,
    "-C",
    "/",
    geminiPath,
    hermesPath,
    atlasPath,
    envPath,
    supabasePath,
    gossipPath,
    opencodeConfigPath,
    opencodeProjectPath,
    opencodeProjectCfg,
  ])

  if (!tarPack.success) {
    const errorMsg = tarPack.stderr.toString()
    throw new Error(`Failed to create tarball archive: ${errorMsg}`)
  }
  console.log(`Tarball created successfully at ${TEMP_TAR_PATH}`)

  // Generate dynamic key name under migration/ prefix using a robust UTC timestamp
  const now = new Date()
  const backupKey = `migration/${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}-${String(now.getUTCDate()).padStart(2, "0")}T${String(now.getUTCHours()).padStart(2, "0")}-${String(now.getUTCMinutes()).padStart(2, "0")}Z.tar.gz`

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

  // Safe Retention Cleanup: list and delete older packages keeping the 5 most recent
  console.log(
    "Checking and cleaning up older remote backup packages in R2 (keeping the 5 most recent)...",
  )
  try {
    const assets = await listAssets("migration/")
    const migrationAssets = assets
      .filter(
        asset =>
          asset.key.startsWith("migration/") && asset.key.endsWith(".tar.gz"),
      )
      .sort(
        (a, b) =>
          new Date(b.lastModified).getTime() -
          new Date(a.lastModified).getTime(),
      )

    if (migrationAssets.length > 5) {
      const assetsToDelete = migrationAssets.slice(5)
      console.log(
        `Found ${migrationAssets.length} backups. Deleting the oldest ${assetsToDelete.length} backup(s)...`,
      )
      for (const asset of assetsToDelete) {
        console.log(
          `Deleting old remote backup: ${asset.key} (modified: ${asset.lastModified})`,
        )
        await deleteAsset(asset.key)
      }
    } else {
      console.log(
        `Only ${migrationAssets.length} backup(s) exist. No cleanup needed.`,
      )
    }
  } catch (error) {
    console.warn(
      "Warning: Failed to clean up older remote backups. Proceeding...",
      error,
    )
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
        asset.key.endsWith(".tar.gz") ||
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
