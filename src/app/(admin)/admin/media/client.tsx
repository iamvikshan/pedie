'use client'

import { useState, useTransition, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { AnimatedTabSlider } from '@/components/ui/animatedTabSlider'
import { Button } from '@components/ui/button'
import {
  SmartUploader,
  type SelectedEntity,
} from '@/components/admin/media/smartUploader'
import { uploadMediaAction } from '@/lib/actions/media'
import {
  TbCloudUpload,
  TbCode,
  TbAlertCircle,
  TbCircleCheck,
} from 'react-icons/tb'

export function MediaClient() {
  const router = useRouter()
  const [activeTab, setActiveTab] = useState('manual')
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [successPath, setSuccessPath] = useState<string | null>(null)

  const [selectedEntity, setSelectedEntity] = useState<SelectedEntity | null>(
    null
  )
  const fileInputRef = useRef<HTMLInputElement>(null)

  // JSON Ingestion state
  const [jsonText, setJsonText] = useState('')
  const [jsonSuccess, setJsonSuccess] = useState<string | null>(null)

  const handleManualUpload = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setError(null)
    setSuccessPath(null)

    const file = fileInputRef.current?.files?.[0]
    if (!file) {
      setError('Please select a file to upload.')
      return
    }

    if (!selectedEntity) {
      setError('Please select a target entity from the autocomplete.')
      return
    }

    const formData = new FormData()
    formData.append('file', file)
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
          if (fileInputRef.current) fileInputRef.current.value = ''
          router.refresh() // Trigger router refresh to update the gallery grid
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Upload failed')
      }
    })
  }

  const handleJsonIngestion = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setError(null)
    setJsonSuccess(null)

    if (!jsonText.trim()) {
      setError('Please paste your scraped listing JSON payload.')
      return
    }

    startTransition(async () => {
      try {
        // Validate JSON structure
        const parsed = JSON.parse(jsonText)
        if (!parsed.listings || !Array.isArray(parsed.listings)) {
          throw new Error(
            'Invalid JSON schema: Root must contain a "listings" array.'
          )
        }

        // Mock bulk ingestion success or alert for now
        setJsonSuccess(
          `Successfully validated and staged ${parsed.listings.length} listings for R2 ingestion pipeline.`
        )
        setJsonText('')
      } catch (err) {
        setError(err instanceof Error ? err.message : 'JSON parsing failed')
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
          <h2 className='font-heading text-2xl font-black text-ink'>
            Media Manager
          </h2>
          <p className='text-sm text-ink-muted'>
            Manage Cloudflare R2 media uploads and bulk image pipelines
          </p>
        </div>
      </div>

      <div className='flex justify-center mb-6'>
        <AnimatedTabSlider
          tabs={[
            { id: 'manual', label: 'Manual Upload' },
            { id: 'bulk', label: 'JSON Ingest' },
          ]}
          activeTabId={activeTab}
          onTabChange={id => {
            setActiveTab(id)
            setError(null)
            setSuccessPath(null)
            setJsonSuccess(null)
          }}
          className='w-full max-w-sm'
        />
      </div>

      <div className='mx-auto max-w-2xl'>
        {activeTab === 'manual' && (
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

              {/* File input / dropzone is disabled until selectedEntity is set */}
              <div className='flex flex-col gap-2'>
                <label className='text-xs font-bold uppercase tracking-wider text-ink-muted'>
                  Select Asset
                </label>
                <div
                  className={`relative flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-6 transition-all ${
                    selectedEntity
                      ? 'border-border/80 bg-surface-variant/30 hover:bg-surface-variant/50 cursor-pointer'
                      : 'border-border/40 bg-surface-variant/10 cursor-not-allowed opacity-50'
                  }`}
                >
                  <input
                    type='file'
                    ref={fileInputRef}
                    accept='image/*'
                    className={`absolute inset-0 w-full h-full opacity-0 ${
                      selectedEntity ? 'cursor-pointer' : 'cursor-not-allowed'
                    }`}
                    disabled={!selectedEntity}
                  />
                  <TbCloudUpload
                    className={`h-8 w-8 mb-2 ${selectedEntity ? 'text-ink-muted/50' : 'text-ink-muted/20'}`}
                  />
                  <p className='text-xs font-bold text-ink-muted'>
                    {selectedEntity
                      ? 'Drag and drop or click to choose'
                      : 'Please select a target entity first'}
                  </p>
                  <p className='text-[10px] text-ink-muted/60 mt-1'>
                    Images will be compressed and converted to WebP format
                  </p>
                </div>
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
                    Uploaded: <strong>{successPath}</strong>
                  </span>
                </div>
              )}

              {/* Submit button is disabled until selectedEntity is set */}
              <Button
                type='submit'
                variant='premium'
                className='mt-4 w-full'
                status={isPending ? 'loading' : 'idle'}
                loadingText='Compressing & Uploading...'
                disabled={!selectedEntity}
              >
                Upload to Cloudflare R2
              </Button>
            </form>
          </section>
        )}

        {activeTab === 'bulk' && (
          <section className='glass rounded-3xl p-8 space-y-6'>
            <div className='flex items-center gap-3 text-ink'>
              <div className='flex h-10 w-10 items-center justify-center rounded-full bg-primary/10'>
                <TbCode className='h-5 w-5 text-primary' />
              </div>
              <div>
                <h3 className='font-heading text-lg font-bold'>
                  JSON Bulk Ingestion
                </h3>
                <p className='text-xs text-ink-muted'>
                  Stage and process listings arrays from scraped files
                </p>
              </div>
            </div>

            <form
              onSubmit={handleJsonIngestion}
              className='flex flex-col gap-5'
            >
              <div className='flex flex-col gap-2'>
                <label className='text-xs font-bold uppercase tracking-wider text-ink-muted'>
                  JSON Payload
                </label>
                <textarea
                  name='jsonText'
                  rows={8}
                  placeholder={`{\n  "listings": [\n    {\n      "title": "iPhone 15 Pro",\n      "price_usd": 799,\n      "color": "Blue Titanium",\n      "images": ["https://..."]\n    }\n  ]\n}`}
                  className='w-full rounded-2xl border border-border/50 bg-surface px-4 py-3 text-xs font-mono text-ink placeholder-ink-muted/50 focus:border-primary/50 focus:outline-none'
                  value={jsonText}
                  onChange={e => setJsonText(e.target.value)}
                />
              </div>

              {error && (
                <div className='flex items-center gap-2 rounded-2xl bg-error/10 p-3.5 text-xs font-semibold text-error'>
                  <TbAlertCircle className='h-4 w-4 shrink-0' />
                  <span>{error}</span>
                </div>
              )}

              {jsonSuccess && (
                <div className='flex items-center gap-2 rounded-2xl bg-success/10 p-3.5 text-xs font-semibold text-success-dark'>
                  <TbCircleCheck className='h-4 w-4 shrink-0' />
                  <span>{jsonSuccess}</span>
                </div>
              )}

              <Button
                type='submit'
                variant='premium'
                className='mt-4 w-full'
                status={isPending ? 'loading' : 'idle'}
                loadingText='Ingesting Pipeline...'
              >
                Execute Bulk Ingestion
              </Button>
            </form>
          </section>
        )}
      </div>
    </div>
  )
}
