import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useId, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'

import { updateMe } from '../../api/auth'
import { Button } from '../../components/Button'
import { FormField } from '../../components/FormField'
import { PageHeader } from '../../components/PageHeader'
import { fieldErrors } from '../../lib/errors'
import { useAuth } from '../auth/useAuth'
import { AvatarEditor } from './AvatarEditor'

const BIO_MAX_LENGTH = 160

export function EditProfilePage() {
  const { user, setUser } = useAuth()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const bioId = useId()
  const [displayName, setDisplayName] = useState(user?.display_name ?? '')
  const [bio, setBio] = useState(user?.bio ?? '')

  const save = useMutation({
    mutationFn: () => updateMe({ display_name: displayName, bio }),
    onSuccess: async (me) => {
      setUser(me)
      await queryClient.invalidateQueries({ queryKey: ['profile'] })
      navigate(`/${me.username}`)
    },
  })
  const errors = save.error ? fieldErrors(save.error) : {}

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    save.mutate()
  }

  return (
    <section>
      <PageHeader title="Edit profile" />
      {user && (
        <div className="border-b border-line p-4">
          <AvatarEditor me={user} />
        </div>
      )}
      <form onSubmit={handleSubmit} className="flex flex-col gap-4 p-4" noValidate>
        <FormField
          label="Display name"
          maxLength={50}
          value={displayName}
          error={errors.display_name}
          onChange={(e) => setDisplayName(e.target.value)}
        />
        <div className="flex flex-col gap-1">
          <div className="flex justify-between">
            <label htmlFor={bioId} className="text-sm font-medium text-fg-secondary">
              Bio
            </label>
            <span className="text-sm tabular-nums text-fg-muted">
              {BIO_MAX_LENGTH - bio.length}
            </span>
          </div>
          <textarea
            id={bioId}
            rows={3}
            value={bio}
            aria-invalid={Boolean(errors.bio)}
            onChange={(e) => setBio(e.target.value)}
            className="resize-none rounded-lg border border-line-strong bg-surface px-3 py-2 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/25 aria-[invalid=true]:border-red-500"
          />
          {errors.bio && <p className="text-sm text-danger">{errors.bio}</p>}
        </div>
        {errors.detail && (
          <p role="alert" className="text-sm text-danger">
            {errors.detail}
          </p>
        )}
        <div className="flex justify-end">
          <Button type="submit" disabled={save.isPending}>
            Save
          </Button>
        </div>
      </form>
    </section>
  )
}
