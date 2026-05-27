'use client'

import { Button } from '@components/ui/button'
import { Select } from '@/components/ui/inputs/select'
import { useRouter } from 'next/navigation'
import { useState } from 'react'

interface CustomerRoleSwitcherProps {
  customerId: string
  currentRole: string
}

export function CustomerRoleSwitcher({
  customerId,
  currentRole,
}: CustomerRoleSwitcherProps) {
  const router = useRouter()
  const [role, setRole] = useState(currentRole)
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState<{
    text: string
    type: 'success' | 'error'
  } | null>(null)

  async function handleSubmit() {
    if (role === currentRole) return

    const confirmed = confirm(
      `Change user role from "${currentRole}" to "${role}"?`
    )
    if (!confirmed) return

    setLoading(true)
    setMessage(null)

    try {
      const res = await fetch(`/api/admin/customers/${customerId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role }),
      })

      if (!res.ok) {
        let message = 'Failed to update role'
        try {
          const data = await res.json()
          message = data.error ?? 'Failed to update role'
        } catch {
          // Response was not JSON
        }
        throw new Error(message)
      }

      setMessage({ text: 'Role updated successfully', type: 'success' })
      router.refresh()
    } catch (error) {
      setMessage({
        text: error instanceof Error ? error.message : 'Failed to update role',
        type: 'error',
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className='rounded-lg border border-border bg-surface-variant p-4'>
      <h3 className='mb-3 font-medium text-ink'>Role Management</h3>
      <div className='flex items-center gap-3'>
        <Select
          value={role}
          onChange={e => setRole(e.target.value)}
          disabled={loading}
          className='w-auto'
          aria-label='User role'
        >
          <option value='customer'>Customer</option>
          <option value='support'>Support</option>
          <option value='editor'>Editor</option>
          <option value='admin'>Admin</option>
        </Select>
        <Button
          type='button'
          onClick={handleSubmit}
          disabled={loading || role === currentRole}
          variant='primary'
        >
          {loading ? 'Updating…' : 'Update Role'}
        </Button>
      </div>
      {message && (
        <p
          className={`mt-2 text-sm ${message.type === 'success' ? 'text-success' : 'text-error'}`}
        >
          {message.text}
        </p>
      )}
    </div>
  )
}
