import { useState } from 'react'
import { Bot, RotateCcw, Send, Sparkles, User } from 'lucide-react'
import { Badge, Button, Card, Input } from '@/components/ui'
import { formatTime } from '@/lib/format'
import { cn } from '@/lib/utils'
import { SUGGESTED_QUESTIONS, runClubAssistantQuery } from './intelligenceEngine'

function makeWelcomeMessage() {
  return {
    id: 'welcome',
    role: 'assistant',
    timestamp: new Date().toISOString(),
    text: 'Ask a question about attendance, performance gains, expiring memberships, training sessions, tournaments, facilities, or fees. Every answer is computed directly from live club records.',
    items: [],
  }
}

export default function ClubAssistant({ context, pendingPrompt, onConsumePendingPrompt }) {
  const [messages, setMessages] = useState([makeWelcomeMessage])
  const [input, setInput] = useState('')

  const askQuestion = (questionText) => {
    const trimmed = questionText.trim()
    if (!trimmed) return

    const now = new Date().toISOString()
    const userMsg = {
      id: `u-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      role: 'user',
      timestamp: now,
      text: trimmed,
      items: [],
    }
    const result = runClubAssistantQuery(trimmed, context)
    const botMsg = {
      id: `a-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      role: 'assistant',
      timestamp: new Date().toISOString(),
      text: result.answer,
      items: result.items || [],
    }
    setMessages((prev) => [...prev, userMsg, botMsg])
    setInput('')
  }

  // Triggered when clicking "Ask Assistant" from a Club Health Insight card
  if (pendingPrompt) {
    setTimeout(() => {
      askQuestion(pendingPrompt)
      onConsumePendingPrompt?.()
    }, 0)
  }

  const handleSubmit = (e) => {
    e?.preventDefault()
    askQuestion(input)
  }

  return (
    <div className="grid gap-6 xl:grid-cols-3">
      <Card
        className="xl:col-span-2 flex flex-col"
        title="AI Club Assistant"
        description="Rule-based query engine running against live shared club data."
        actions={
          <Button
            variant="ghost"
            size="sm"
            icon={RotateCcw}
            onClick={() => setMessages([makeWelcomeMessage()])}
          >
            Clear
          </Button>
        }
      >
        <div className="max-h-[460px] space-y-4 overflow-y-auto pr-1">
          {messages.map((msg) => {
            const isUser = msg.role === 'user'
            return (
              <div
                key={msg.id}
                className={cn('flex gap-3', isUser ? 'flex-row-reverse' : 'flex-row')}
              >
                <span
                  className={cn(
                    'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border',
                    isUser
                      ? 'border-line bg-elevated text-muted'
                      : 'border-accent/25 bg-accent-soft text-accent',
                  )}
                >
                  {isUser ? <User size={15} /> : <Bot size={15} />}
                </span>

                <div
                  className={cn(
                    'max-w-2xl rounded-[var(--radius-control)] border px-4 py-3',
                    isUser
                      ? 'border-accent/30 bg-accent-soft text-fg'
                      : 'border-line bg-elevated text-fg',
                  )}
                >
                  <p className="text-sm leading-relaxed">{msg.text}</p>

                  {msg.items?.length > 0 && (
                    <ul className="mt-3 space-y-2 border-t border-line pt-3">
                      {msg.items.map((item, idx) => (
                        <li
                          key={`${item.label}-${idx}`}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-surface px-3 py-2 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-medium text-fg">{item.label}</p>
                            {item.meta && <p className="text-muted">{item.meta}</p>}
                          </div>
                          {item.badge && <Badge tone={item.tone || 'neutral'}>{item.badge}</Badge>}
                        </li>
                      ))}
                    </ul>
                  )}

                  <p className="mt-2 text-[11px] text-subtle">{formatTime(msg.timestamp)}</p>
                </div>
              </div>
            )
          })}
        </div>

        <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-2 border-t border-line pt-4 sm:flex-row">
          <Input
            aria-label="Ask the club assistant"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about attendance, improvements, memberships, tournaments..."
            className="flex-1"
          />
          <Button type="submit" icon={Send} disabled={!input.trim()}>
            Ask
          </Button>
        </form>
      </Card>

      <Card
        title="Suggested questions"
        description="Click any question to query the current club dataset."
      >
        <div className="space-y-2">
          {SUGGESTED_QUESTIONS.map((q) => (
            <Button
              key={q}
              variant="secondary"
              size="sm"
              icon={Sparkles}
              className="h-auto w-full justify-start py-2.5 text-left whitespace-normal"
              onClick={() => askQuestion(q)}
            >
              {q}
            </Button>
          ))}
        </div>
      </Card>
    </div>
  )
}
