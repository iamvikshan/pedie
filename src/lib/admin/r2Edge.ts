import { AwsClient } from "aws4fetch"
import { R2_BUCKET } from "@/config"

export type R2AssetMetadata = {
  key: string
  size: number
  etag: string
  lastModified: string
}

let clientInstance: AwsClient | null = null
let clientPromise: Promise<AwsClient> | null = null

export async function getR2EdgeClient(): Promise<AwsClient> {
  if (clientInstance) return clientInstance
  if (clientPromise) return clientPromise

  clientPromise = Promise.resolve().then(() => {
    const accountId = process.env.R2_ACCOUNT_ID
    const accessKeyId = process.env.R2_ACCESS_KEY_ID
    const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY

    if (!accountId) {
      throw new Error("Missing R2_ACCOUNT_ID environment variable")
    }
    if (!accessKeyId) {
      throw new Error("Missing R2_ACCESS_KEY_ID environment variable")
    }
    if (!secretAccessKey) {
      throw new Error("Missing R2_SECRET_ACCESS_KEY environment variable")
    }

    clientInstance = new AwsClient({
      accessKeyId,
      secretAccessKey,
      service: "s3",
      region: "auto",
    })
    return clientInstance
  })

  try {
    return await clientPromise
  } catch (error) {
    clientPromise = null
    throw error
  }
}

function sanitizeR2Key(key: string): string {
  const cleanKey = key.replace(/^\/+/, "")
  const segments = cleanKey.split("/")
  for (const segment of segments) {
    if (segment === "." || segment === "..") {
      throw new Error(
        "Invalid R2 key: Path traversal segments ('.' or '..') are not allowed",
      )
    }
  }
  return cleanKey
}

function getEndpointUrl(key: string): string {
  const sanitized = sanitizeR2Key(key)
  const accountId = process.env.R2_ACCOUNT_ID
  const bucket = R2_BUCKET
  const encodedKey = sanitized.split("/").map(encodeURIComponent).join("/")
  return `https://${accountId}.r2.cloudflarestorage.com/${bucket}/${encodedKey}`
}

export async function uploadAsset(
  key: string,
  body: ArrayBuffer | Uint8Array | string | ReadableStream,
  contentType: string,
): Promise<void> {
  const client = await getR2EdgeClient()
  const url = getEndpointUrl(key)

  const requestInit: RequestInit & { duplex?: "half" } = {
    method: "PUT",
    headers: {
      "Content-Type": contentType,
      "x-amz-content-sha256": "UNSIGNED-PAYLOAD",
    },
    body: body as unknown as BodyInit,
  }

  if (body instanceof ReadableStream) {
    requestInit.duplex = "half"
  }

  const res = await client.fetch(url, requestInit)

  if (!res.ok) {
    throw new Error(`Failed to upload asset: ${res.status} ${await res.text()}`)
  }
}

export async function deleteAsset(key: string): Promise<void> {
  const client = await getR2EdgeClient()
  const url = getEndpointUrl(key)

  const res = await client.fetch(url, {
    method: "DELETE",
  })

  if (!res.ok) {
    throw new Error(`Failed to delete asset: ${res.status} ${await res.text()}`)
  }
}

export async function copyAsset(
  sourceKey: string,
  destinationKey: string,
): Promise<void> {
  const client = await getR2EdgeClient()
  const sanitizedDest = sanitizeR2Key(destinationKey)
  const sanitizedSource = sanitizeR2Key(sourceKey)
  const url = getEndpointUrl(sanitizedDest)
  const bucket = R2_BUCKET
  const copySource = `/${bucket}/${sanitizedSource.split("/").map(encodeURIComponent).join("/")}`

  const res = await client.fetch(url, {
    method: "PUT",
    headers: {
      "x-amz-copy-source": copySource,
    },
  })

  if (!res.ok) {
    throw new Error(`Failed to copy asset: ${res.status} ${await res.text()}`)
  }
}

function decodeXmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
}

export async function listAssets(prefix?: string): Promise<R2AssetMetadata[]> {
  const accountId = process.env.R2_ACCOUNT_ID
  const bucket = R2_BUCKET
  const client = await getR2EdgeClient()

  const results: R2AssetMetadata[] = []
  let isTruncated = true
  let continuationToken: string | null = null

  while (isTruncated) {
    const queryParams = new URLSearchParams({ "list-type": "2" })
    if (prefix) {
      queryParams.append("prefix", prefix)
    }
    if (continuationToken) {
      queryParams.append("continuation-token", continuationToken)
    }
    const url = `https://${accountId}.r2.cloudflarestorage.com/${bucket}?${queryParams.toString()}`

    const res = await client.fetch(url, {
      method: "GET",
    })

    if (!res.ok) {
      throw new Error(
        `Failed to list assets: ${res.status} ${await res.text()}`,
      )
    }

    const xmlText = await res.text()
    const contentsMatches = xmlText.matchAll(
      /<Contents>([\s\S]*?)<\/Contents>/g,
    )

    for (const match of contentsMatches) {
      const contentBlock = match[1]
      if (!contentBlock) continue
      const rawKey = /<Key>(.*?)<\/Key>/.exec(contentBlock)?.[1] ?? ""
      const key = decodeXmlEntities(rawKey)
      const size = Number(/<Size>(.*?)<\/Size>/.exec(contentBlock)?.[1] ?? 0)
      const etag = (
        /<ETag>(.*?)<\/ETag>/.exec(contentBlock)?.[1] ?? ""
      ).replace(/"/g, "")
      const lastModified =
        /<LastModified>(.*?)<\/LastModified>/.exec(contentBlock)?.[1] ?? ""
      results.push({ key, size, etag, lastModified })
    }

    isTruncated = xmlText.includes("<IsTruncated>true</IsTruncated>")
    if (isTruncated) {
      const rawToken =
        /<NextContinuationToken>(.*?)<\/NextContinuationToken>/.exec(
          xmlText,
        )?.[1] ?? null
      continuationToken = rawToken ? decodeXmlEntities(rawToken) : null
      if (!continuationToken) {
        isTruncated = false
      }
    }
  }

  return results
}

export async function downloadAsset(key: string): Promise<ArrayBuffer> {
  const client = await getR2EdgeClient()
  const url = getEndpointUrl(key)

  const res = await client.fetch(url, {
    method: "GET",
  })

  if (!res.ok) {
    throw new Error(
      `Failed to download asset: ${res.status} ${await res.text()}`,
    )
  }

  return res.arrayBuffer()
}
