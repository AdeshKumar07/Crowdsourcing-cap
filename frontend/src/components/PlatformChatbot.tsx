import { useState } from 'react'
import { sendAssistantMessage } from '../api'

type ChatEntry = {
  role: 'user' | 'assistant'
  content: string
}

const STARTERS = [
  'How do I submit a societal challenge?',
  'How does email OTP verification work?',
  'What are the 7 platform roles?',
  'How do universities and students collaborate?',
]

export function PlatformChatbot({ currentPath, userRole }: { currentPath: string; userRole?: string }) {
  const [open, setOpen] = useState(false)
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [messages, setMessages] = useState<ChatEntry[]>([
    {
      role: 'assistant',
      content:
        'Hi! I am the ChallengeCommons Assistant. Ask me anything about roles, email OTP verification, challenge submission, AI triage, or project collaboration.',
    },
  ])

  async function ask(text: string) {
    const trimmed = text.trim()
    if (!trimmed || busy) return
    const nextHistory = [...messages, { role: 'user' as const, content: trimmed }]
    setMessages(nextHistory)
    setInput('')
    setBusy(true)
    try {
      const res = await sendAssistantMessage({
        message: trimmed,
        currentPath,
        ...(userRole ? { userRole } : {}),
        history: nextHistory.slice(-6),
      })
      setMessages((prev) => [...prev, { role: 'assistant', content: res.data.reply }])
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: 'I could not reach the assistant right now. Please try again in a moment.',
        },
      ])
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="cb-root">
      {open && (
        <section className="cb-panel" aria-label="ChallengeCommons Assistant">
          <header className="cb-head">
            <div>
              <strong>ChallengeCommons Assistant</strong>
              <small>Platform Help &amp; Guidance</small>
            </div>
            <button type="button" className="cb-close" aria-label="Close assistant" onClick={() => setOpen(false)}>
              ✕
            </button>
          </header>

          <div className="cb-messages">
            {messages.map((m, idx) => (
              <div key={idx} className={`cb-msg ${m.role === 'user' ? 'user' : 'bot'}`}>
                {m.content}
              </div>
            ))}
            {busy && <div className="cb-msg bot">Thinking…</div>}
          </div>

          <div className="cb-starters">
            {STARTERS.map((q) => (
              <button key={q} type="button" className="cb-chip" disabled={busy} onClick={() => void ask(q)}>
                {q}
              </button>
            ))}
          </div>

          <form
            className="cb-form"
            onSubmit={(e) => {
              e.preventDefault()
              void ask(input)
            }}
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about ChallengeCommons…"
              aria-label="Ask ChallengeCommons Assistant"
              maxLength={1000}
            />
            <button type="submit" className="action-btn approve" disabled={busy || !input.trim()}>
              Send
            </button>
          </form>
        </section>
      )}

      <button
        type="button"
        className="cb-fab"
        aria-expanded={open}
        aria-label="Toggle ChallengeCommons Assistant"
        onClick={() => setOpen((prev) => !prev)}
      >
        <span className="cb-fab-dot" aria-hidden="true">
          SC
        </span>
        <span>{open ? 'Close Help' : 'Ask Assistant'}</span>
      </button>
    </div>
  )
}
