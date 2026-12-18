import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useEffect, useId, useState, type ChangeEvent } from 'react'

import { removeAvatar, uploadAvatar } from '../../api/auth'
import type { Me } from '../../api/types'
import { Avatar } from '../../components/Avatar'
import { Button } from '../../components/Button'
import { fieldErrors } from '../../lib/errors'
import { useAuth } from '../auth/useAuth'

const ACCEPTED = 'image/jpeg,image/png,image/webp'

/** Profile photo controls for Edit profile: change (with local preview) and remove. */
export function AvatarEditor({ me }: { me: Me }) {
  const { setUser } = useAuth()
  const queryClient = useQueryClient()
  const inputId = useId()
  const [localPreview, setLocalPreview] = useState<string | null>(null)

  useEffect(() => () => void (localPreview && URL.revokeObjectURL(localPreview)), [localPreview])

  const onSaved = (updated: Me) => {
    setUser(updated)
    setLocalPreview(null)
    // Every feed and profile embeds avatars; refetch them with the new URLs.
    void queryClient.invalidateQueries()
  }

  const upload = useMutation({
    mutationFn: uploadAvatar,
    onSuccess: onSaved,
    onError: () => setLocalPreview(null),
  })
  const remove = useMutation({ mutationFn: removeAvatar, onSuccess: onSaved })
  const busy = upload.isPending || remove.isPending
  const error = upload.error ?? remove.error

  function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = '' // allow re-selecting the same file after an error
    if (!file) return
    if (typeof URL.createObjectURL === 'function') setLocalPreview(URL.createObjectURL(file))
    upload.mutate(file)
  }

  const shown = localPreview
    ? { ...me, avatar_url: localPreview, avatar_large_url: localPreview }
    : me

  return (
    <div className="flex items-center gap-4">
      <div className={busy ? 'opacity-60' : undefined}>
        <Avatar user={shown} size="lg" />
      </div>
      <div className="flex flex-col items-start gap-2">
        {!me.avatar_url && !localPreview && <p className="text-sm text-slate-500">No photo yet</p>}
        <div className="flex flex-wrap gap-2">
          <label
            htmlFor={inputId}
            className="cursor-pointer rounded-full border border-slate-300 px-4 py-1.5 text-sm font-semibold hover:bg-slate-100 focus-within:outline focus-within:outline-2 focus-within:outline-brand-500"
          >
            Change photo
            <input
              id={inputId}
              type="file"
              accept={ACCEPTED}
              disabled={busy}
              onChange={handleFile}
              className="sr-only"
            />
          </label>
          {me.avatar_url && (
            <Button type="button" variant="ghost" disabled={busy} onClick={() => remove.mutate()}>
              Remove photo
            </Button>
          )}
        </div>
        <p className="text-xs text-slate-500">JPEG, PNG or WebP, up to 2 MB.</p>
        {error && (
          <p role="alert" className="text-sm text-red-600">
            {Object.values(fieldErrors(error))[0]}
          </p>
        )}
      </div>
    </div>
  )
}
