import { useState } from 'react'
import { updateChallenge } from '../api'
import type { Category, Challenge } from '../types'

type Props = {
  token: string
  challenge: Challenge
  categories: Category[]
  onClose: () => void
  onUpdated: (updated: Challenge) => void
}

export function EditChallengeModal({ token, challenge, categories, onClose, onUpdated }: Props) {
  const [title, setTitle] = useState(challenge.title)
  const [description, setDescription] = useState(challenge.description)
  const [categoryId, setCategoryId] = useState(challenge.categoryId ?? challenge.category.id ?? '')
  const [city, setCity] = useState(challenge.location?.city ?? '')
  const [region, setRegion] = useState(challenge.location?.region ?? '')
  const [country, setCountry] = useState(challenge.location?.country ?? '')
  const [address, setAddress] = useState(challenge.location?.address ?? '')
  const [postalCode, setPostalCode] = useState(challenge.location?.postalCode ?? '')
  const [tags, setTags] = useState(challenge.tags.map(({ tag }) => tag.name).join(', '))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function handleSave(event: React.FormEvent) {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      const result = await updateChallenge(token, challenge.id, {
        title,
        description,
        ...(categoryId ? { categoryId } : {}),
        ...(country
          ? {
              location: {
                country,
                ...(city ? { city } : {}),
                ...(region ? { region } : {}),
                ...(address ? { address } : {}),
                ...(postalCode ? { postalCode } : {}),
              },
            }
          : {}),
        tags: tags.split(',').map((t) => t.trim()).filter(Boolean),
      })
      onUpdated(result.data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update challenge.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <article className="detail-modal" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="close" onClick={onClose}>
          ×
        </button>
        <p className="eyebrow">UPDATE CHALLENGE</p>
        <h2>Edit your submission</h2>
        {error && <div className="notice error">{error}</div>}
        <form onSubmit={handleSave} className="stack-form">
          <label>
            Challenge title
            <input required minLength={8} maxLength={240} value={title} onChange={(e) => setTitle(e.target.value)} />
          </label>
          <label>
            Description
            <textarea required minLength={30} maxLength={20000} rows={5} value={description} onChange={(e) => setDescription(e.target.value)} />
          </label>
          <label>
            Category
            <select required value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </label>
          <div className="two-fields">
            <label>
              City
              <input value={city} onChange={(e) => setCity(e.target.value)} />
            </label>
            <label>
              Region
              <input value={region} onChange={(e) => setRegion(e.target.value)} />
            </label>
          </div>
          <div className="two-fields">
            <label>
              Country
              <input value={country} onChange={(e) => setCountry(e.target.value)} />
            </label>
            <label>
              Postal code
              <input value={postalCode} onChange={(e) => setPostalCode(e.target.value)} />
            </label>
          </div>
          <label>
            Street address
            <input value={address} onChange={(e) => setAddress(e.target.value)} />
          </label>
          <label>
            Tags <span className="label-hint">comma separated</span>
            <input value={tags} onChange={(e) => setTags(e.target.value)} />
          </label>
          <button type="submit" className="primary" disabled={busy}>
            {busy ? 'Saving…' : 'Save changes'} <span>↗</span>
          </button>
        </form>
      </article>
    </div>
  )
}
