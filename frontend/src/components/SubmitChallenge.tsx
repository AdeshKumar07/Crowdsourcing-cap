import { useState } from 'react'
import { createChallenge, uploadChallengeAttachment } from '../api'
import type { Category, StorageStatus } from '../types'

type Props = {
  token: string
  categories: Category[]
  storageStatus: StorageStatus | null
  canCreate: boolean
  onSubmitted: (message: string) => void
}

const initialForm = {
  title: '',
  description: '',
  categoryId: '',
  city: '',
  region: '',
  country: '',
  address: '',
  postalCode: '',
  latitude: '',
  longitude: '',
  tags: '',
}

export function SubmitChallenge({ token, categories, storageStatus, canCreate, onSubmitted }: Props) {
  const [form, setForm] = useState(initialForm)
  const [files, setFiles] = useState<File[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    setError('')
    const selected = Array.from(event.target.files ?? [])
    if (!selected.length) return
    if (storageStatus) {
      const invalidType = selected.find((f) => !storageStatus.allowedMediaTypes.includes(f.type))
      if (invalidType) {
        setError(`Unsupported file type for "${invalidType.name}". Allowed: JPEG, PNG, WebP, PDF, TXT, DOCX.`)
        return
      }
      const oversized = selected.find((f) => f.size > storageStatus.maxSizeBytes)
      if (oversized) {
        setError(`"${oversized.name}" exceeds the ${Math.round(storageStatus.maxSizeBytes / (1024 * 1024))} MB limit.`)
        return
      }
    }
    setFiles(selected.slice(0, 5))
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    setError('')
    if ((form.latitude && !form.longitude) || (!form.latitude && form.longitude)) {
      setError('Latitude and longitude must be provided together.')
      return
    }
    setBusy(true)
    try {
      const created = await createChallenge(token, {
        title: form.title,
        description: form.description,
        categoryId: form.categoryId,
        location: {
          country: form.country,
          ...(form.city ? { city: form.city } : {}),
          ...(form.region ? { region: form.region } : {}),
          ...(form.address ? { address: form.address } : {}),
          ...(form.postalCode ? { postalCode: form.postalCode } : {}),
          ...(form.latitude ? { latitude: Number(form.latitude) } : {}),
          ...(form.longitude ? { longitude: Number(form.longitude) } : {}),
        },
        tags: form.tags.split(',').map((t) => t.trim()).filter(Boolean),
      })

      let attachmentNote = ''
      if (files.length > 0 && storageStatus?.configured) {
        for (const file of files) {
          await uploadChallengeAttachment(token, created.data.id, file)
        }
        attachmentNote = ` (${files.length} attachment${files.length > 1 ? 's' : ''} uploaded)`
      }

      setForm(initialForm)
      setFiles([])
      onSubmitted(`Your challenge was submitted${attachmentNote}.`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit challenge.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <aside id="submit" className="submit-card">
      <p className="eyebrow">YOUR COMMUNITY NEEDS YOU</p>
      <h2>Every solution begins with someone speaking up.</h2>
      <p className="muted">Describe the issue clearly. Include where it happens and who it affects.</p>
      {!canCreate && (
        <div className="notice error">Only accounts with the CITIZEN role can submit new challenges.</div>
      )}
      {error && <div className="notice error">{error}</div>}
      <form onSubmit={handleSubmit} className="stack-form">
        <label>
          Challenge title
          <input required minLength={8} maxLength={240} placeholder="e.g. Flooding on the east side after rain" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        </label>
        <label>
          What is happening?
          <textarea required minLength={30} maxLength={20000} rows={5} placeholder="Describe the problem, its impact, and what a better outcome would look like…" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </label>
        <label>
          Category
          <select required value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })}>
            <option value="">Choose a category</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </label>
        <div className="two-fields">
          <label>
            City
            <input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} placeholder="City" />
          </label>
          <label>
            Region
            <input value={form.region} onChange={(e) => setForm({ ...form, region: e.target.value })} placeholder="State / region" />
          </label>
        </div>
        <div className="two-fields">
          <label>
            Country
            <input required value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} placeholder="Country" />
          </label>
          <label>
            Postal code
            <input value={form.postalCode} onChange={(e) => setForm({ ...form, postalCode: e.target.value })} placeholder="Postal code" />
          </label>
        </div>
        <label>
          Street address
          <input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="Street address or landmark (optional)" />
        </label>
        <div className="two-fields">
          <label>
            Latitude
            <input type="number" min="-90" max="90" step="any" value={form.latitude} onChange={(e) => setForm({ ...form, latitude: e.target.value })} placeholder="Optional" />
          </label>
          <label>
            Longitude
            <input type="number" min="-180" max="180" step="any" value={form.longitude} onChange={(e) => setForm({ ...form, longitude: e.target.value })} placeholder="Optional" />
          </label>
        </div>
        <label>
          Tags <span className="label-hint">comma separated</span>
          <input value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} placeholder="water, accessibility, safety" />
        </label>

        {storageStatus?.configured ? (
          <label>
            Supporting evidence <span className="label-hint">up to 5 files, 10 MB each</span>
            <input type="file" multiple accept={storageStatus.allowedMediaTypes.join(',')} onChange={handleFileChange} />
            {files.length > 0 && (
              <span className="label-hint">{files.map((f) => f.name).join(', ')}</span>
            )}
          </label>
        ) : (
          <div className="upload-note">
            <span>↥</span>
            <p>
              <strong>Attachments</strong>
              <br />
              File uploads are disabled until a private Supabase Storage bucket is configured on the server.
            </p>
          </div>
        )}

        <button className="primary" type="submit" disabled={!canCreate || busy || categories.length === 0}>
          {busy ? 'Submitting…' : categories.length ? 'Submit challenge' : 'Categories unavailable'} <span>↗</span>
        </button>
        <p className="tiny muted">Submissions start in review. Your account cannot approve its own challenge.</p>
      </form>
    </aside>
  )
}
