'use client'

import { useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { renameMediaAction } from '@/lib/actions/media'

interface RenameButtonProps {
  oldKey: string
  entityType: string
  identifier: string
}

export function RenameButton({
  oldKey,
  entityType,
  identifier,
}: RenameButtonProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()

  // Helper to extract the filename without extension
  const getFilenameWithoutExtension = (key: string) => {
    const parts = key.split('/')
    const filename = parts[parts.length - 1] || ''
    return filename.replace(/\.[^/.]+$/, '')
  }

  const handleRename = () => {
    const currentName = getFilenameWithoutExtension(oldKey)
    const newName = prompt(
      'Enter a new filename (without extension):',
      currentName
    )

    if (newName === null) return // User cancelled

    const trimmedName = newName.trim()
    if (!trimmedName) {
      alert('Filename cannot be empty')
      return
    }

    if (trimmedName === currentName) {
      return // No change
    }

    const parts = oldKey.split('/')
    const baseDir = parts.slice(0, -1).join('/')
    const cleanName = trimmedName
      .replace(/\.[^/.]+$/, '') // remove extension if entered
      .toLowerCase()
      .replace(/\s+/g, '-')
      .replace(/[^a-z0-9-_]/g, '') // sanitize characters

    if (!cleanName) {
      alert(
        'Filename must contain at least one letter, number, dash, or underscore'
      )
      return
    }

    const newKey = baseDir
      ? `${baseDir}/${cleanName}.webp`
      : `${cleanName}.webp`

    startTransition(async () => {
      try {
        const formData = new FormData()
        formData.append('oldKey', oldKey)
        formData.append('newKey', newKey)
        formData.append('entityType', entityType)
        formData.append('identifier', identifier)

        const result = await renameMediaAction(formData)
        if (result?.success) {
          router.refresh()
        }
      } catch (err: unknown) {
        const message =
          err instanceof Error
            ? err.message
            : 'An error occurred while renaming the asset'
        alert(message)
      }
    })
  }

  return (
    <button
      onClick={handleRename}
      disabled={isPending}
      className='text-xs text-primary hover:text-primary-hover font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed'
    >
      {isPending ? 'Renaming...' : 'Rename'}
    </button>
  )
}
