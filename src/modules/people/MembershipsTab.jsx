import { useMemo, useState } from 'react'
import { CheckCircle2, CreditCard, MoreHorizontal, Pencil, RefreshCw, Search, ShieldAlert } from 'lucide-react'
import { AvatarLabel, Badge, Card, DataTable, Dropdown, EmptyState, IconButton, Input, Select } from '@/components/ui'
import { MEMBERSHIP_STATUSES } from '@/lib/contracts'
import { formatCurrency, formatDate } from '@/lib/format'
import { humanize } from '@/lib/utils'
import { daysUntilDate, formatPassCode, MEMBERSHIP_PLANS } from './peopleUtils'

export default function MembershipsTab({
  memberships = [],
  loading = false,
  athletesById = {},
  transactionsByMembership = {},
  transactionsByAthlete = {},
  isAdmin = false,
  saving = false,
  onEditMembership,
  onRenewMembership,
  onSimulatePayment,
  onViewAthlete,
}) {
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('')

  const planCounts = useMemo(() => {
    const counts = {}
    for (const m of memberships) {
      if (m.status === 'active') counts[m.plan] = (counts[m.plan] || 0) + 1
    }
    return counts
  }, [memberships])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return memberships.filter((m) => {
      const athlete = athletesById[m.athlete_id]
      const days = daysUntilDate(m.end_date)
      if (statusFilter === 'expiring_soon') {
        if (m.status !== 'active' || days == null || days < 0 || days > 30) return false
      } else if (statusFilter && m.status !== statusFilter) {
        return false
      }
      if (!q) return true
      const passCode = formatPassCode('MEM', m.id).toLowerCase()
      return (
        m.plan?.toLowerCase().includes(q) ||
        athlete?.full_name?.toLowerCase().includes(q) ||
        athlete?.email?.toLowerCase().includes(q) ||
        passCode.includes(q)
      )
    })
  }, [memberships, athletesById, query, statusFilter])

  if (!loading && !isAdmin && memberships.length === 0) {
    return (
      <Card>
        <EmptyState
          icon={ShieldAlert}
          title="Memberships restricted to administrators"
          description="Membership plans, renewals and payment statuses are visible only to club owners, admins and the individual athlete."
        />
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      {/* Plan overview strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {MEMBERSHIP_PLANS.map((p) => (
          <Card key={p.plan} className="p-4">
            <p className="text-xs font-medium text-muted">{p.plan}</p>
            <p className="tabular mt-2 text-xl font-semibold text-fg">{formatCurrency(p.price, 'GBP')}</p>
            <p className="mt-1 text-xs text-subtle">
              {p.months === 12 ? 'Per year' : 'Per month'} · {planCounts[p.plan] || 0} active
            </p>
          </Card>
        ))}
      </div>

      <Card padding="none">
        <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-center">
          <Input
            icon={Search}
            placeholder="Search athlete, plan or MEM-ID"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="sm:max-w-xs sm:flex-1"
          />
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            placeholder="All statuses"
            options={[
              ...MEMBERSHIP_STATUSES.map((s) => ({ value: s, label: humanize(s) })),
              { value: 'expiring_soon', label: 'Expiring within 30 days' },
            ]}
            className="sm:w-52"
          />
        </div>

        <DataTable
          loading={loading}
          rows={filtered}
          emptyIcon={CreditCard}
          emptyTitle="No memberships match"
          emptyDescription="Create a membership plan or adjust your filters."
          onRowClick={(m) => {
            const a = athletesById[m.athlete_id]
            if (a) onViewAthlete?.(a)
          }}
          columns={[
            {
              key: 'athlete',
              header: 'Athlete',
              sortable: true,
              sortValue: (m) => athletesById[m.athlete_id]?.full_name || '',
              render: (m) => {
                const a = athletesById[m.athlete_id]
                return (
                  <AvatarLabel
                    name={a?.full_name || 'Athlete'}
                    src={a?.avatar_url}
                    secondary={formatPassCode('MEM', m.id)}
                  />
                )
              },
            },
            {
              key: 'plan',
              header: 'Plan',
              sortable: true,
              render: (m) => (
                <div>
                  <p className="font-medium text-fg">{m.plan}</p>
                  <p className="tabular text-xs text-muted">{formatCurrency(m.price, m.currency)}</p>
                </div>
              ),
            },
            {
              key: 'end_date',
              header: 'Validity & expiry',
              sortable: true,
              hideOnMobile: true,
              render: (m) => {
                const days = daysUntilDate(m.end_date)
                let expiryHint = null
                if (days != null) {
                  if (days < 0) expiryHint = <span className="text-danger">Expired {Math.abs(days)}d ago</span>
                  else if (days <= 30) expiryHint = <span className="text-warning">Expires in {days}d</span>
                  else expiryHint = <span className="text-subtle">{days}d remaining</span>
                }
                return (
                  <div className="text-xs">
                    <p className="text-fg">
                      {formatDate(m.start_date)} – {formatDate(m.end_date)}
                    </p>
                    {expiryHint && <p className="mt-0.5">{expiryHint}</p>}
                  </div>
                )
              },
            },
            {
              key: 'status',
              header: 'Status',
              sortable: true,
              render: (m) => <Badge status={m.status} dot />,
            },
            {
              key: 'payment',
              header: 'Payment',
              hideOnMobile: true,
              render: (m) => {
                const tx = transactionsByMembership[m.id] || transactionsByAthlete[m.athlete_id]
                const payStatus = tx?.status || (m.status === 'active' ? 'paid' : m.status === 'pending' ? 'pending' : 'overdue')
                return <Badge status={payStatus} />
              },
            },
            ...(isAdmin
              ? [
                  {
                    key: 'actions',
                    header: '',
                    align: 'right',
                    width: '56px',
                    render: (m) => {
                      const tx = transactionsByMembership[m.id] || transactionsByAthlete[m.athlete_id]
                      const needsPayment = tx?.status !== 'paid' || m.status === 'pending'
                      return (
                        <div onClick={(e) => e.stopPropagation()}>
                          <Dropdown
                            trigger={<IconButton icon={MoreHorizontal} label={`Membership actions`} size="sm" />}
                            items={[
                              {
                                label: 'Renew (+1 month)',
                                icon: RefreshCw,
                                disabled: saving,
                                onSelect: () => onRenewMembership?.(m, 1),
                              },
                              ...(needsPayment
                                ? [
                                    {
                                      label: 'Record simulated payment',
                                      icon: CheckCircle2,
                                      disabled: saving,
                                      onSelect: () => onSimulatePayment?.(m, tx),
                                    },
                                  ]
                                : []),
                              { type: 'separator' },
                              {
                                label: 'Edit membership',
                                icon: Pencil,
                                onSelect: () => onEditMembership?.(m),
                              },
                            ]}
                          />
                        </div>
                      )
                    },
                  },
                ]
              : []),
          ]}
        />
      </Card>
    </div>
  )
}
