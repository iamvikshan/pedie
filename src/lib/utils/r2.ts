import type { S3Client as S3ClientType } from '@aws-sdk/client-s3'

let s3ClientInstance: S3ClientType | null = null
let s3ClientPromise: Promise<S3ClientType> | null = null

export async function getR2Client(): Promise<S3ClientType> {
  if (s3ClientInstance) return s3ClientInstance
  if (s3ClientPromise) return s3ClientPromise

  s3ClientPromise = (async () => {
    const accountId = process.env.R2_ACCOUNT_ID
    const accessKeyId = process.env.R2_ACCESS_KEY_ID
    const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY

    if (!accountId) {
      throw new Error('Missing R2_ACCOUNT_ID environment variable')
    }
    if (!accessKeyId) {
      throw new Error('Missing R2_ACCESS_KEY_ID environment variable')
    }
    if (!secretAccessKey) {
      throw new Error('Missing R2_SECRET_ACCESS_KEY environment variable')
    }

    const { S3Client } = await import('@aws-sdk/client-s3')
    s3ClientInstance = new S3Client({
      region: 'auto',
      endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId,
        secretAccessKey,
      },
    })
    return s3ClientInstance
  })()

  try {
    return await s3ClientPromise
  } catch (error) {
    s3ClientPromise = null
    throw error
  }
}
