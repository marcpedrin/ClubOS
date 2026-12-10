import { useEffect, useMemo, useRef, useState } from 'react'
import { Bot, Eraser, Send, ShieldCheck, Sparkles } from 'lucide-react'
import { Button, Card, DataTable, Input, LoadingState } from '@/components/ui'
import { useCollection, usePermissions } from '@/hooks'
import { SUGGESTED_QUESTIONS, answerQuestion } from './assistantEngine'

const GREETING = {
  id: 'hello',
  role: 'assistant',
  answer: {
    intent: 'hello',
    title: 'Ask CLUBOS',
    summary: "I answer questions about your club using its own data: attendance, performance, memberships, tournaments, facilities and finance. I don't guess, so if the data can't support an answer I'll say so.",
    source: 'Every answer is computed live from your club records.',
  },
}

function AnswerCard({ answer }) {
  return (
    <div className="max-w-full rounded-[var(--radius-card)] border border-line bg-surface p-4 sm:max-w-[92%]">
      <p className="flex items-center gap-2 text-sm font-semibold text-fg">
        <Sparkles size={15} className="text-accent" /> {answer.title}
      </p>
      <p className="mt-2 text-sm leading-relaxed text-muted">{answer.summary}</p>
      {answer.bullets?.length > 0 && (
        <ul className="mt-3 space-y-1.5">
          {answer.bullets.map((b) => (
            <li key={b} className="flex gap-2 text-sm text-fg">
              <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-accent" />
              {b}
            </li>
          ))}
        </ul>
      )}
      {answer.table && (
        <div className="mt-4 overflow-hidden rounded-[var(--radius-control)] border border-line">
          <DataTable columns={answer.table.columns} rows={answer.table.rows} />
        </div>
      )}
      <p className="mt-3 flex items-start gap-1.5 text-xs text-subtle">
        <ShieldCheck size={13} className="mt-px shrink-0" /> {answer.source}
      </p>
    </div>
  )
}

/** Conversational interface over the rule-based query engine. All answers come from real club data. */
export default function ClubAssistant() {
  const { isAdmin } = usePermissions()
  const athletes = useCollection('athletes')
  const teams = useCollection('teams')
  const sessions = useCollection('training_sessions')
  const attendance = useCollection('attendance')
  const performance = useCollection('performance_records')
  const memberships = useCollection('memberships')
  const transactions = useCollection('transactions')
  const events = useCollection('events')
  const tournaments = useCollection('tournaments')
  const entries = useCollection('tournament_entries')
  const matches = useCollection('tournament_matches')
  const facilities = useCollection('facilities')
  const bookings = useCollection('bookings')
  const achievements = useCollection('achievements')

  const all = [athletes, teams, sessions, attendance, performance, memberships, transactions, events, tournaments, entries, matches, facilities, bookings, achievements]
  const loading = all.some((c) => c.loading)

  const ctx = useMemo(
    () => ({
      now: new Date(),
      isAdmin,
      athletes: athletes.data, teams: teams.data, sessions: sessions.data, attendance: attendance.data, performance: performance.data,
      memberships: memberships.data, transactions: transactions.data, events: events.data, tournaments: tournaments.data, entries: entries.data,
      matches: matches.data, facilities: facilities.data, bookings: bookings.data, achievements: achievements.data,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isAdmin, ...all.map((c) => c.data)],
  )

  const [messages, setMessages] = useState([GREETING])
  const [input, setInput] = useState('')
  const endRef = useRef(null)

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages])

  const ask = (question) => {
    const q = question.trim()
    if (!q || loading) return
    const answer = answerQuestion(q, ctx)
    setMessages((m) => [...m, { id: `u${m.length}`, role: 'user', text: q }, { id: `a${m.length}`, role: 'assistant', answer }])
    setInput('')
  }

  if (loading && messages.length === 1) return <LoadingState label="Loading club data for the assistant" />

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
      <Card className="xl:col-span-2" padding="none">
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <p className="flex items-center gap-2 text-[15px] font-semibold text-fg">
            <Bot size={18} className="text-accent" /> Club assistant
          </p>
          <Button variant="ghost" size="sm" icon={Eraser} onClick={() => setMessages([GREETING])} disabled={messages.length === 1}>
            Clear
          </Button>
        </div>
        <div className="max-h-[32rem] min-h-[20rem] space-y-4 overflow-y-auto px-5 py-5" aria-live="polite">
          {messages.map((m) =>
            m.role === 'user' ? (
              <div key={m.id} className="flex justify-end">
                <p className="max-w-[85%] rounded-2xl rounded-br-md bg-brand px-4 py-2.5 text-sm text-white">{m.text}</p>
              </div>
            ) : (
              <AnswerCard key={m.id} answer={m.answer} />
            ),
          )}
          <div ref={endRef} />
        </div>
        <form
          className="flex items-end gap-2 border-t border-line p-4"
          onSubmit={(e) => {
            e.preventDefault()
            ask(input)
          }}
        >
          <Input aria-label="Ask a question" className="flex-1" value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask about attendance, improvement, memberships, tournaments..." disabled={loading} />
          <Button type="submit" icon={Send} disabled={!input.trim() || loading}>
            Ask
          </Button>
        </form>
      </Card>

      <Card title="Try asking" description="Tap a question. Answers use your club's real data.">
        <div className="flex flex-col gap-2">
          {SUGGESTED_QUESTIONS.map((q) => (
            <Button key={q} variant="secondary" size="sm" className="h-auto justify-start py-2 text-left whitespace-normal" onClick={() => ask(q)} disabled={loading}>
              {q}
            </Button>
          ))}
        </div>
        <p className="mt-5 text-xs leading-relaxed text-subtle">
          This assistant uses fixed, transparent rules, not a language model, so it never invents an answer. Finance and membership questions are only answered for administrators.
        </p>
      </Card>
    </div>
  )
}
