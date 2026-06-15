'use client'

import { useState, useTransition, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@components/ui/button'
import {
  SmartUploader,
  type SelectedEntity,
} from '@/components/admin/media/smartUploader'
import { uploadMediaAction } from '@/lib/actions/media'
import { TbCloudUpload, TbAlertCircle, TbCircleCheck } from 'react-icons/tb'
import { Input } from '@/components/ui/inputs/input'
import { useToastStore } from '@/store/toastStore'

export function MediaClient() {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const addToast = useToastStore(s => s.addToast)

  const [error, setError] = useState<string | null>(null)
  const [successLogs, setSuccessLogs] = useState<string[]>([])
  const [uploadStatusMsg, setUploadStatusMsg] = useState<string>('')

  const [selectedEntity, setSelectedEntity] = useState<SelectedEntity | null>(
    null
  )
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [hotlinkUrl, setHotlinkUrl] = useState('')
  const [selectedFiles, setSelectedFiles] = useState<File[]>([])

  const handleManualUpload = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setError(null)
    setSuccessLogs([])
    setUploadStatusMsg('')

    const hasFiles = selectedFiles.length > 0
    const hasHotlink = !!hotlinkUrl.trim()

    if (!hasFiles && !hasHotlink) {
      setError('Please select one or more files or paste a hotlink URL.')
      return
    }

    if (hasFiles && hasHotlink) {
      setError('Please provide EITHER files OR a hotlink URL, not both.')
      return
    }

    if (!selectedEntity) {
      setError('Please select a target entity from the autocomplete.')
      return
    }

    startTransition(async () => {
      try {
        if (hasHotlink) {
          setUploadStatusMsg('Saving hotlink URL...')
          const formData = new FormData()
          formData.append('hotlinkUrl', hotlinkUrl.trim())
          formData.append('entityType', selectedEntity.type)
          formData.append(
            'identifier',
            selectedEntity.identifier.trim().toLowerCase()
          )

          const res = await uploadMediaAction(formData)
          if (res.success && res.path) {
            setSuccessLogs([`Saved hotlink URL: ${res.path}`])
            setHotlinkUrl('')
            setSelectedEntity(null)
            router.refresh()
          } else if (!res.success) {
            setError(res.message)
          }
        } else {
          // Multi-file upload
          const logs: string[] = []
          let successCount = 0
          let skipCount = 0
          let failCount = 0

          for (let i = 0; i < selectedFiles.length; i++) {
            const file = selectedFiles[i]
            if (!file) continue
            setUploadStatusMsg(
              `Uploading file ${i + 1} of ${selectedFiles.length}: ${file.name}...`
            )

            const formData = new FormData()
            formData.append('file', file)
            formData.append('entityType', selectedEntity.type)
            formData.append(
              'identifier',
              selectedEntity.identifier.trim().toLowerCase()
            )

            try {
              const res = await uploadMediaAction(formData)
              if (res.success && res.path) {
                successCount++
                logs.push(`Successfully uploaded: ${file.name} -> ${res.path}`)
              } else {
                if (res.error === 'DUPLICATE_ERROR') {
                  skipCount++
                  logs.push(`Skipped duplicate: ${file.name}`)
                } else {
                  failCount++
                  logs.push(`Failed to upload ${file.name}: ${res.message}`)
                }
              }
            } catch (err) {
              const errMsg =
                err instanceof Error ? err.message : 'Upload failed'
              failCount++
              logs.push(`Failed to upload ${file.name}: ${errMsg}`)
            }
          }

          setSuccessLogs(logs)
          setUploadStatusMsg('')
          setSelectedFiles([])
          if (fileInputRef.current) fileInputRef.current.value = ''

          addToast({
            title: 'Upload Run Complete',
            description: `Uploaded: ${successCount}, Duplicates Skipped: ${skipCount}, Failed: ${failCount}`,
            type: failCount > 0 ? 'warning' : 'success',
          })

          if (successCount > 0) {
            setSelectedEntity(null)
            router.refresh()
          }
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Upload failed')
      }
    })
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || [])
    setSelectedFiles(files)
  }

  const hasFilesSelected = selectedFiles.length > 0

  return (
    <div className='space-y-8 py-4 max-w-4xl mx-auto'>
      <div className='flex items-center gap-4'>
        <div className='flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary'>
          <TbCloudUpload className='h-6 w-6' />
        </div>
        <div>
          <h2 className='font-heading text-2xl font-black text-ink'>Media</h2>
          <p className='text-sm text-ink-muted'>
            Manage Cloudflare R2 media uploads and bulk image pipelines
          </p>
        </div>
      </div>

      <div className='mx-auto max-w-2xl'>
        <section className='glass rounded-3xl p-8 space-y-6 bg-surface'>
          <div className='flex items-center gap-3 text-ink'>
            <div className='flex h-10 w-10 items-center justify-center rounded-full bg-primary/10'>
              <TbCloudUpload className='h-5 w-5 text-primary' />
            </div>
            <div>
              <h3 className='font-heading text-lg font-bold'>
                Direct R2 Upload
              </h3>
              <p className='text-xs text-ink-muted'>
                Optimize and upload local assets to specific entities
              </p>
            </div>
          </div>

          <form onSubmit={handleManualUpload} className='flex flex-col gap-5'>
            {/* Relational Autocomplete targets both Products and Listings */}
            <SmartUploader
              selectedEntity={selectedEntity}
              onSelect={setSelectedEntity}
            />

            {/* File input / dropzone is disabled until selectedEntity is set or if hotlinkUrl is pasted */}
            <div className='flex flex-col gap-2'>
              <label className='text-xs font-bold uppercase tracking-wider text-ink-muted'>
                Select Local File(s)
              </label>
              <div
                className={`relative flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-6 transition-all ${
                  selectedEntity && !hotlinkUrl.trim()
                    ? 'border-border/80 bg-surface-variant/30 hover:bg-surface-variant/50 cursor-pointer'
                    : 'border-border/40 bg-surface-variant/10 cursor-not-allowed opacity-50'
                }`}
              >
                <input
                  type='file'
                  ref={fileInputRef}
                  accept='image/*'
                  multiple
                  onChange={handleFileChange}
                  className={`absolute inset-0 w-full h-full opacity-0 ${
                    selectedEntity && !hotlinkUrl.trim()
                      ? 'cursor-pointer'
                      : 'cursor-not-allowed'
                  }`}
                  disabled={!selectedEntity || !!hotlinkUrl.trim()}
                />
                <TbCloudUpload
                  className={`h-8 w-8 mb-2 ${selectedEntity && !hotlinkUrl.trim() ? 'text-ink-muted/50' : 'text-ink-muted/20'}`}
                />
                <p className='text-xs font-bold text-ink-muted text-center'>
                  {hasFilesSelected
                    ? `${selectedFiles.length} file(s) selected`
                    : selectedEntity
                      ? hotlinkUrl.trim()
                        ? 'Local upload disabled (hotlink URL provided)'
                        : 'Drag and drop or click to choose multiple files'
                      : 'Please select a target entity first'}
                </p>
                {hasFilesSelected && (
                  <div className='mt-2 max-h-24 overflow-y-auto w-full max-w-md bg-surface border border-border rounded-lg p-2 text-[10px] text-ink-muted font-mono space-y-0.5'>
                    {selectedFiles.map((file, idx) => (
                      <div key={idx} className='truncate'>
                        • {file.name} ({(file.size / 1024).toFixed(0)} KB)
                      </div>
                    ))}
                  </div>
                )}
                <p className='text-[10px] text-ink-muted/60 mt-1'>
                  Images will be compressed and converted to WebP format
                </p>
              </div>
            </div>

            {/* Paste Hotlink URL */}
            <div className='flex flex-col gap-2'>
              <label className='text-xs font-bold uppercase tracking-wider text-ink-muted'>
                Or Paste External Hotlink URL
              </label>
              <Input
                type='url'
                name='hotlinkUrl'
                placeholder={
                  hasFilesSelected
                    ? 'Hotlink disabled (local file(s) selected)'
                    : 'https://swappa.com/images/...'
                }
                value={hotlinkUrl}
                onChange={e => {
                  setHotlinkUrl(e.target.value)
                }}
                disabled={!selectedEntity || hasFilesSelected}
              />
            </div>

            {error && (
              <div className='flex items-center gap-2 rounded-2xl bg-error/10 p-3.5 text-xs font-semibold text-error'>
                <TbAlertCircle className='h-4 w-4 shrink-0' />
                <span>{error}</span>
              </div>
            )}

            {uploadStatusMsg && (
              <div className='flex items-center gap-2.5 rounded-2xl bg-primary/10 p-3.5 text-xs font-semibold text-primary animate-pulse'>
                <span className='h-2.5 w-2.5 rounded-full bg-primary animate-ping shrink-0' />
                <span>{uploadStatusMsg}</span>
              </div>
            )}

            {successLogs.length > 0 && (
              <div className='flex flex-col gap-1.5 rounded-2xl bg-success/10 p-3.5 text-xs font-semibold text-success-dark max-h-48 overflow-y-auto font-mono border border-success/20'>
                <div className='flex items-center gap-2 text-success font-bold mb-1'>
                  <TbCircleCheck className='h-4 w-4 shrink-0' />
                  <span>Run logs:</span>
                </div>
                {successLogs.map((log, idx) => (
                  <div
                    key={idx}
                    className='break-all text-[11px] leading-relaxed border-b border-success/10 last:border-0 pb-1 last:pb-0'
                  >
                    {log}
                  </div>
                ))}
              </div>
            )}

            {/* Submit button is disabled until selectedEntity is set */}
            <Button
              type='submit'
              variant='premium'
              className='mt-4 w-full'
              status={isPending ? 'loading' : 'idle'}
              loadingText={
                hotlinkUrl.trim()
                  ? 'Saving Hotlink...'
                  : 'Processing Bulk Pipeline...'
              }
              disabled={!selectedEntity}
            >
              {hotlinkUrl.trim()
                ? 'Save Hotlink URL'
                : `Upload ${selectedFiles.length > 0 ? `${selectedFiles.length} file(s)` : ''}`}
            </Button>
          </form>
        </section>
      </div>
    </div>
  )
}
