import { Pencil, Trophy } from 'lucide-react'
import { cn } from '@/lib/utils'
import { canEditMatch, groupByRound, roundName } from '@/lib/bracket'

function Side({ name, seed, score, winner, loser, muted }) {
  return (
    <div className={cn('flex items-center justify-between gap-3 px-3 py-2', winner && 'bg-brand-soft', loser && 'opacity-60')}>
      <span className="flex min-w-0 items-center gap-2">
        <span className="tabular w-4 shrink-0 text-[11px] text-subtle">{seed ?? ''}</span>
        <span className={cn('truncate text-sm', winner ? 'font-semibold text-fg' : 'text-fg', muted && 'text-subtle italic')}>{name}</span>
        {winner && <Trophy size={13} className="shrink-0 text-accent" aria-label="Winner" />}
      </span>
      <span className={cn('tabular text-sm font-semibold', winner ? 'text-fg' : 'text-muted')}>{score ?? ''}</span>
    </div>
  )
}

/**
 * Knockout bracket: one column per round, matches stacked and evenly spaced so each match sits
 * between the two that feed it. Staff can click a playable match to enter its result.
 */
export function BracketView({ matches, entriesById, canEnterResults, onSelect }) {
  const rounds = groupByRound(matches)
  const total = rounds.length
  const nameOf = (id) => entriesById[id]?.name ?? 'To be decided'

  return (
    <div className="overflow-x-auto pb-2">
      <div className="flex min-w-max gap-8">
        {rounds.map(({ round, matches: list }) => (
          <div key={round} className="flex w-60 shrink-0 flex-col">
            <p className="mb-3 text-xs font-semibold tracking-[0.08em] text-muted uppercase">{roundName(round, total)}</p>
            <div className="flex flex-1 flex-col justify-around gap-4">
              {list.map((m) => {
                const editable = canEnterResults && canEditMatch(matches, m)
                const done = m.status === 'completed'
                const a = entriesById[m.entry_a_id]
                const b = entriesById[m.entry_b_id]
                return (
                  <div
                    key={`${m.round}-${m.position}`}
                    className={cn(
                      'overflow-hidden rounded-[var(--radius-control)] border bg-surface',
                      done ? 'border-line-strong' : 'border-line',
                      editable && 'cursor-pointer transition-colors hover:border-brand-line',
                    )}
                    onClick={editable ? () => onSelect(m) : undefined}
                    role={editable ? 'button' : undefined}
                    tabIndex={editable ? 0 : undefined}
                    onKeyDown={editable ? (e) => (e.key === 'Enter' || e.key === ' ') && onSelect(m) : undefined}
                    aria-label={editable ? `Enter result: ${nameOf(m.entry_a_id)} versus ${nameOf(m.entry_b_id)}` : undefined}
                  >
                    <Side name={nameOf(m.entry_a_id)} seed={a?.seed} score={m.score_a} winner={done && m.winner_entry_id === m.entry_a_id} loser={done && m.winner_entry_id !== m.entry_a_id} muted={!a} />
                    <div className="h-px bg-line" />
                    <Side name={m.status === 'bye' && !b ? 'Bye' : nameOf(m.entry_b_id)} seed={b?.seed} score={m.score_b} winner={done && m.winner_entry_id === m.entry_b_id} loser={done && m.winner_entry_id !== m.entry_b_id} muted={!b} />
                    <div className="flex items-center justify-between border-t border-line bg-elevated px-3 py-1 text-[11px] text-muted">
                      <span>{m.status === 'bye' ? 'Bye: advances' : done ? 'Final score' : a && b ? 'Ready to play' : 'Waiting for teams'}</span>
                      {editable && <Pencil size={11} className="text-accent" />}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
