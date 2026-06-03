'use client'

import { useState, useTransition, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@components/ui/button'
import {
  SmartUploader,
  type SelectedEntity,
} from '@/components/admin/media/smartUploader'
import { uploadMediaAction } from '@/lib/actions/media'
import {
  TbCloudUpload,
  TbAlertCircle,
  TbCircleCheck,
} from 'react-icons/tb'
import { Input } from '@/components/ui/inputs/input'

export function MediaClient() {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [successPath, setSuccessPath] = useState<string | null>(null)

  const [selectedEntity, setSelectedEntity] = useState<SelectedEntity | null>(
    null
  )
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [hotlinkUrl, setHotlinkUrl] = useState('')
  const [fileSelected, setFileSelected] = useState(false)
  const [fileName, setFileName] = useState('')

  const handleManualUpload = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setError(null)
    setSuccessPath(null)

    const file = fileInputRef.current?.files?.[0]
    const hasFile = !!file
    const hasHotlink = !!hotlinkUrl.trim()

    if (!hasFile && !hasHotlink) {
      setError('Please select a file or paste a hotlink URL.')
      return
    }

    if (hasFile && hasHotlink) {
      setError('Please provide EITHER a file OR a hotlink URL, not both.')
      return
    }

    if (!selectedEntity) {
      setError('Please select a target entity from the autocomplete.')
      return
    }

    const formData = new FormData()
    if (hasFile && file) {
      formData.append('file', file)
    } else {
      formData.append('hotlinkUrl', hotlinkUrl.trim())
    }
    formData.append('entityType', selectedEntity.type)
    formData.append(
      'identifier',
      selectedEntity.identifier.trim().toLowerCase()
    )

    startTransition(async () => {
      try {
        const res = await uploadMediaAction(formData)
        if (res.success && res.path) {
          setSuccessPath(res.path)
          setSelectedEntity(null) // Reset autocomplete selection after success
          setHotlinkUrl('') // Reset hotlink field
          setFileSelected(false)
          setFileName('')
          if (fileInputRef.current) fileInputRef.current.value = ''
          router.refresh() // Trigger router refresh to update the gallery grid
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Upload failed')
      }
    })
  }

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
        <section className='glass rounded-3xl p-8 space-y-6'>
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
                Select Local File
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
                  onChange={e => {
                    const file = e.target.files?.[0]
                    setFileSelected(!!file)
                    setFileName(file ? file.name : '')
                  }}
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
                <p className='text-xs font-bold text-ink-muted'>
                  {fileSelected
                    ? fileName || 'File selected'
                    : selectedEntity
                      ? hotlinkUrl.trim()
                        ? 'Local upload disabled (hotlink URL provided)'
                        : 'Drag and drop or click to choose'
                      : 'Please select a target entity first'}
                </p>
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
                  fileSelected
                    ? 'Hotlink disabled (local file selected)'
                    : 'https://swappa.com/images/...'
                }
                value={hotlinkUrl}
                onChange={e => setHotlinkUrl(e.target.value)}
                disabled={!selectedEntity || fileSelected}
              />
            </div>

            {error && (
              <div className='flex items-center gap-2 rounded-2xl bg-error/10 p-3.5 text-xs font-semibold text-error'>
                <TbAlertCircle className='h-4 w-4 shrink-0' />
                <span>{error}</span>
              </div>
            )}

            {successPath && (
              <div className='flex items-center gap-2 rounded-2xl bg-success/10 p-3.5 text-xs font-semibold text-success-dark'>
                <TbCircleCheck className='h-4 w-4 shrink-0' />
                <span className='break-all'>
                  Saved: <strong>{successPath}</strong>
                </span>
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
                  : 'Compressing & Uploading...'
              }
              disabled={!selectedEntity}
            >
              {hotlinkUrl.trim() ? 'Save Hotlink URL' : 'Upload'}
            </Button>
          </form>
        </section>
      </div>
    </div>
  )
}
