import { AwsClient } from "aws4fetch"

const R2_BUCKET = "pedie-stuff"
const TEMP_TAR_PATH = "/tmp/migration.tar.gz"
const EVERSHOP_REPO = "https://github.com/evershopcommerce/evershop.git"

function getR2Client(): AwsClient {
  const accountId = process.env.R2_ACCOUNT_ID
  const accessKeyId = process.env.R2_ACCESS_KEY_ID
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY
  if (!accountId || !accessKeyId || !secretAccessKey) {
    throw new Error(
      "Missing Cloudflare R2 credentials (R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY) in environment.",
    )
  }
  return new AwsClient({
    accessKeyId,
    secretAccessKey,
    service: "s3",
    region: "auto",
  })
}

function r2Endpoint(key: string): string {
  const sanitized = key.replace(/^\/+/, "")
  const encoded = sanitized.split("/").map(encodeURIComponent).join("/")
  return `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${R2_BUCKET}/${encoded}`
}

type R2Asset = { key: string; size: number; etag: string; lastModified: string }

function parseContentBlock(b: string): R2Asset | null {
  const getVal = (re: RegExp) => {
    const m = b.match(re)
    return m?.[1] ?? ""
  }
  const key = getVal(/<Key>(.*?)<\/Key>/)
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
  if (!key) return null
  return {
    key,
    size: Number(getVal(/<Size>(.*?)<\/Size>/) || 0),
    etag: getVal(/<ETag>(.*?)<\/ETag>/).replace(/"/g, ""),
    lastModified: getVal(/<LastModified>(.*?)<\/LastModified>/),
  }
}

async function r2List(prefix?: string): Promise<R2Asset[]> {
  const client = getR2Client()
  const results: R2Asset[] = []
  let token: string | null = null
  for (;;) {
    const q = new URLSearchParams({ "list-type": "2" })
    if (prefix) q.append("prefix", prefix)
    if (token) q.append("continuation-token", token)
    const url = `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${R2_BUCKET}?${q}`
    const res = await client.fetch(url, { method: "GET" })
    if (!res.ok)
      throw new Error(`R2 list failed: ${res.status} ${await res.text()}`)
    const xml = await res.text()
    for (const m of xml.matchAll(/<Contents>([\s\S]*?)<\/Contents>/g)) {
      const asset = parseContentBlock(m[1] ?? "")
      if (asset) results.push(asset)
    }
    if (!xml.includes("<IsTruncated>true</IsTruncated>")) break
    token = (xml.match(
      /<NextContinuationToken>(.*?)<\/NextContinuationToken>/,
    ) ?? ["", null])[1]
    if (!token) break
  }
  return results
}

async function r2Download(key: string): Promise<ArrayBuffer> {
  const client = getR2Client()
  const res = await client.fetch(r2Endpoint(key), { method: "GET" })
  if (!res.ok)
    throw new Error(`R2 download failed: ${res.status} ${await res.text()}`)
  return res.arrayBuffer()
}

async function r2Upload(
  key: string,
  body: ArrayBuffer | string,
  contentType: string,
): Promise<void> {
  const client = getR2Client()
  const res = await client.fetch(r2Endpoint(key), {
    method: "PUT",
    headers: {
      "Content-Type": contentType,
      "x-amz-content-sha256": "UNSIGNED-PAYLOAD",
    },
    body: body as BodyInit,
  })
  if (!res.ok)
    throw new Error(`R2 upload failed: ${res.status} ${await res.text()}`)
}

async function r2Delete(key: string): Promise<void> {
  const client = getR2Client()
  const res = await client.fetch(r2Endpoint(key), { method: "DELETE" })
  if (!res.ok)
    throw new Error(`R2 delete failed: ${res.status} ${await res.text()}`)
}

const s = (p: string) => (p.startsWith("/") ? p.slice(1) : p)

async function runBackup(): Promise<void> {
  console.log("Starting workspace migration backup...")

  const homeDir = process.env.HOME ?? "/root"
  const workspaceDir = process.cwd()

  const includePaths = [
    s(`${homeDir}/.gemini/config`),
    s(`${homeDir}/.gemini/antigravity-cli/antigravity-oauth-token`),
    s(`${homeDir}/.gemini/antigravity-cli/settings.json`),
    s(`${homeDir}/.gemini/antigravity-cli/jetski_state.pbtxt`),
    s(`${homeDir}/.atlasrc`),
    s(`${homeDir}/.rlscleanerrc `),
    s(`${homeDir}/.omniroute`),
    s(`${homeDir}/.openwiki`),
    s(`${workspaceDir}/.env`),
    s(`${workspaceDir}/supabase/.temp`),
    s(`${workspaceDir}/supabase/seed.sql`),
    s(`${homeDir}/.config/opencode/opencode.json`),
    s(`${workspaceDir}/.opencode/plugins`),
    s(`${workspaceDir}/.opencode/package.json`),
    s(`${workspaceDir}/opencode.json`),
    s(`${workspaceDir}/.gossip`),
  ]

  console.log("Creating tarball archive...")
  const tarPack = Bun.spawnSync([
    "tar",
    "-czf",
    TEMP_TAR_PATH,
    "--ignore-failed-read",
    "--exclude",
    "*/evershop*",
    "-C",
    "/",
    ...includePaths,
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
    await r2Upload(backupKey, fileBuffer, "application/gzip")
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
    const assets = await r2List("migration/")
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
        await r2Delete(asset.key)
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

async function fetchLatestBackup(): Promise<string> {
  console.log("Listing migration backups in R2...")
  const assets = await r2List("migration/")
  const latest = assets
    .filter(
      asset =>
        asset.key.endsWith(".tar.gz") ||
        asset.key === "migration/pedie-developer-state.tar.gz",
    )
    .sort(
      (a, b) =>
        new Date(b.lastModified).getTime() - new Date(a.lastModified).getTime(),
    )[0]

  if (!latest) {
    throw new Error("No backup package found in R2 under migration/ prefix.")
  }

  console.log(
    `Found migration backup: ${latest.key} (last modified: ${latest.lastModified})`,
  )

  console.log(`Downloading archive from R2 at key: ${latest.key}...`)
  try {
    const arrayBuffer = await r2Download(latest.key)
    await Bun.write(TEMP_TAR_PATH, arrayBuffer)
    console.log(`Archive downloaded successfully to ${TEMP_TAR_PATH}`)
    return TEMP_TAR_PATH
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    throw new Error(`Failed to download archive from R2: ${message}`)
  }
}

function restoreSupabaseOnly(workspaceDir: string): void {
  const extractDir = `/tmp/migration-extract`
  const stagedSupabase = `${extractDir}/workspaces/pedie/supabase`
  const targetSupabase = `${workspaceDir}/supabase`
  console.log(`Restoring supabase files to ${targetSupabase}...`)
  const copyResult = Bun.spawnSync([
    "cp",
    "-a",
    stagedSupabase + "/.",
    targetSupabase,
  ])
  Bun.spawnSync(["rm", "-rf", extractDir])
  if (!copyResult.success) {
    throw new Error(
      `Failed to copy supabase files: ${copyResult.stderr.toString()}`,
    )
  }
  console.log("Supabase-only restore completed successfully!")
}

async function runRestore(supabaseOnly = false): Promise<void> {
  console.log(
    supabaseOnly
      ? "Starting supabase-only restore..."
      : "Starting workspace migration restore...",
  )

  const homeDir = process.env.HOME ?? "/root"
  const workspaceDir = process.cwd()

  await fetchLatestBackup()

  const extractDir = supabaseOnly ? `/tmp/migration-extract` : `/`
  if (supabaseOnly) {
    Bun.spawnSync(["rm", "-rf", extractDir])
    Bun.spawnSync(["mkdir", "-p", extractDir])
  }

  try {
    // Extract the tarball locally using Bun.spawnSync (No Node child_process used).
    // In supabase-only mode we extract to a staging dir and copy just the
    // supabase subtree, so unrelated files are never clobbered.
    console.log(
      supabaseOnly
        ? `Extracting supabase files (staging at ${extractDir})...`
        : "Extracting archive...",
    )
    const tarUnpack = Bun.spawnSync([
      "tar",
      "-xzf",
      TEMP_TAR_PATH,
      "-C",
      extractDir,
    ])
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

  if (supabaseOnly) {
    restoreSupabaseOnly(workspaceDir)
    return
  }

  // Recreate the Hermes -> workspace skill symlink so project skills and hooks
  // (wired through .agents/hooks.json) load on the restored machine. The .agents
  // content is git-tracked in the pedie repo, so only the symlink must be restored.
  const hermesSkillsDir = `${homeDir}/.hermes/skills`
  const pedieAgentsLink = `${hermesSkillsDir}/pedie-agents`
  Bun.spawnSync(["mkdir", "-p", hermesSkillsDir])
  const linkResult = Bun.spawnSync([
    "ln",
    "-sfn",
    `${workspaceDir}/.agents`,
    pedieAgentsLink,
  ])
  if (!linkResult.success) {
    console.warn(
      "Warning: Failed to recreate ~/.hermes/skills/pedie-agents symlink. Project skills/hooks may not load.",
    )
  } else {
    console.log(
      "Recreated ~/.hermes/skills/pedie-agents -> workspace/.agents symlink.",
    )
  }

  // Clone evershop repo fresh into .gossip/evershop/ (public repo, no backup needed).
  // Always pull a clean copy since the remote is the source of truth.
  const gossipDir = `${workspaceDir}/.gossip`
  const evershopDir = `${gossipDir}/evershop`
  console.log("Refreshing evershop repo into .gossip/evershop/...")
  Bun.spawnSync(["rm", "-rf", evershopDir])
  const cloneResult = Bun.spawnSync(
    ["git", "clone", EVERSHOP_REPO, evershopDir],
    { stdout: "inherit", stderr: "inherit" },
  )
  if (!cloneResult.success) {
    console.warn(
      "Warning: Failed to clone evershop repo. You can clone manually later.",
    )
  } else {
    console.log("Evershop repo cloned successfully.")
  }

  console.log("Workspace migration restore completed successfully!")
}

async function main(): Promise<void> {
  const args = process.argv.slice(2)
  const cmd = args[0]

  if (cmd === "backup") {
    await runBackup()
  } else if (cmd === "restore") {
    const supabaseOnly = args.includes("--supabase") || args.includes("-s")
    await runRestore(supabaseOnly)
  } else {
    console.error(
      "Usage: bun run scripts/migrate.ts <backup|restore> [--supabase]",
    )
    process.exit(1)
  }
}

main().catch((error: unknown) => {
  console.error("Migration error:", error)
  process.exit(1)
})
