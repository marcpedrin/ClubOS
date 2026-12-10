import { useMemo, useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  MoreHorizontal,
  Plus,
  Search,
  Trophy,
  Users,
  Wallet,
} from 'lucide-react'
import {
  Badge,
  Button,
  Card,
  DataTable,
  Dropdown,
  EmptyState,
  ErrorState,
  IconButton,
  Input,
  LoadingState,
  Modal,
  PageHeader,
  Select,
  StatCard,
} from '@/components/ui'
import { BarChart, ChartLegend, DonutChart } from '@/components/charts'
import { useCollection, useDataActions, useLookup, usePermissions } from '@/hooks'
import { TRANSACTION_STATUSES, TRANSACTION_TYPES } from '@/lib/contracts'
import { formatCompactCurrency, formatCurrency, formatDate } from '@/lib/format'
import { humanize, sumBy } from '@/lib/utils'

const CATEGORIES = [
  'membership',
  'events',
  'facility_hire',
  'sponsorship',
  'coaching',
  'facilities',
  'equipment',
  'travel',
  'utilities',
]

const EMPTY_TX = {
  type: 'income',
  category: 'events',
  athlete_id: '',
  description: '',
  amount: '',
  status: 'paid',
  occurred_at: new Date().toISOString().slice(0, 10),
}

export default function Finance() {
  const { isAdmin } = usePermissions()
  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [txOpen, setTxOpen] = useState(false)
  const [form, setForm] = useState(EMPTY_TX)
  const [formErrors, setFormErrors] = useState({})

  const transactions = useCollection('transactions', { orderBy: 'occurred_at', ascending: false })
  const memberships = useCollection('memberships')
  const athletes = useCollection('athletes', { orderBy: 'full_name' })
  const { byId: athletesById } = useLookup('athletes')
  const { create, update, saving, error: actionError } = useDataActions('transactions')

  const summary = useMemo(() => {
    const valid = transactions.data.filter((t) => t.status !== 'refunded')
    const paidIncome = valid.filter((t) => t.type === 'income' && t.status === 'paid')
    const membershipRevenue = sumBy(paidIncome.filter((t) => t.category === 'membership'), 'amount')
    const tournamentRevenue = sumBy(
      paidIncome.filter((t) => t.category === 'events' || t.category === 'tournament'),
      'amount',
    )
    const totalIncome = sumBy(paidIncome, 'amount')
    const expenses = sumBy(valid.filter((t) => t.type === 'expense'), 'amount')
    const pendingList = valid.filter((t) => t.status === 'pending')
    const overdueList = valid.filter((t) => t.status === 'overdue')
    const outstanding = sumBy([...pendingList, ...overdueList], 'amount')

    // Monthly cashflow (last 6 months)
    const byMonth = {}
    for (const t of valid) {
      const d = new Date(t.occurred_at)
      if (Number.isNaN(d.getTime())) continue
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
      byMonth[key] ||= {
        key,
        month: d.toLocaleString('en-GB', { month: 'short' }),
        income: 0,
        expenses: 0,
      }
      if (t.type === 'income' && t.status === 'paid') byMonth[key].income += Number(t.amount)
      if (t.type === 'expense') byMonth[key].expenses += Number(t.amount)
    }
    const monthlySeries = Object.values(byMonth)
      .sort((a, b) => a.key.localeCompare(b.key))
      .slice(-6)

    // Income by category for DonutChart
    const byCategory = {}
    for (const t of paidIncome) {
      byCategory[t.category] = (byCategory[t.category] || 0) + Number(t.amount)
    }
    const incomeBreakdown = Object.entries(byCategory)
      .map(([cat, value]) => ({
        name: cat === 'events' ? 'Tournament & events' : humanize(cat),
        value: Math.round(value),
      }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 6)

    const activeMemberships = memberships.data.filter((m) => m.status === 'active').length

    return {
      membershipRevenue,
      tournamentRevenue,
      totalIncome,
      expenses,
      net: totalIncome - expenses,
      outstanding,
      overdueCount: overdueList.length,
      pendingCount: pendingList.length,
      monthlySeries,
      incomeBreakdown,
      activeMemberships,
    }
  }, [transactions.data, memberships.data])

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase()
    return transactions.data.filter((t) => {
      if (typeFilter && t.type !== typeFilter) return false
      if (statusFilter && t.status !== statusFilter) return false
      if (q) {
        const athName = athletesById[t.athlete_id]?.full_name?.toLowerCase() || ''
        const desc = (t.description || '').toLowerCase()
        const cat = (t.category || '').toLowerCase()
        if (!desc.includes(q) && !athName.includes(q) && !cat.includes(q)) return false
      }
      return true
    })
  }, [transactions.data, typeFilter, statusFilter, search, athletesById])

  const openSimulateModal = () => {
    setForm({ ...EMPTY_TX, occurred_at: new Date().toISOString().slice(0, 10) })
    setFormErrors({})
    setTxOpen(true)
  }

  const handleSubmit = async (e) => {
    e?.preventDefault()
    const errs = {}
    if (!form.description.trim()) errs.description = 'Enter a description'
    if (form.amount === '' || Number(form.amount) < 0 || Number.isNaN(Number(form.amount))) {
      errs.amount = 'Enter a non-negative amount'
    }
    setFormErrors(errs)
    if (Object.keys(errs).length) return

    await create({
      type: form.type,
      category: form.category,
      athlete_id: form.athlete_id || null,
      membership_id: null,
      description: form.description.trim(),
      amount: Number(form.amount),
      currency: 'GBP',
      status: form.status,
      occurred_at: new Date(`${form.occurred_at || new Date().toISOString().slice(0, 10)}T12:00:00`).toISOString(),
    })
    setTxOpen(false)
  }

  if (transactions.error) {
    return <ErrorState error={transactions.error} onRetry={transactions.refresh} />
  }

  return (
    <div className="animate-fade-in">
      <PageHeader
        eyebrow="Performance and intelligence"
        title="Finance"
        description="Membership revenue, tournament registration income, outstanding fees, and simulated club ledger."
        actions={
          isAdmin && (
            <Button icon={Plus} onClick={openSimulateModal}>
              Simulate transaction
            </Button>
          )
        }
      />

      {actionError && (
        <div className="mb-4 rounded-[var(--radius-control)] border border-danger/30 bg-danger-soft px-4 py-2.5 text-sm text-danger">
          {actionError.message}
        </div>
      )}

      {transactions.loading ? (
        <LoadingState variant="cards" />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Membership revenue"
            value={formatCurrency(summary.membershipRevenue)}
            icon={Users}
            hint={`${summary.activeMemberships} active plans`}
          />
          <StatCard
            label="Tournament registration"
            value={formatCurrency(summary.tournamentRevenue)}
            icon={Trophy}
            hint="events & competition entries"
          />
          <StatCard
            label="Outstanding fees"
            value={formatCurrency(summary.outstanding)}
            icon={AlertCircle}
            hint={`${summary.overdueCount} overdue · ${summary.pendingCount} pending`}
          />
          <StatCard
            label="Net position"
            value={formatCurrency(summary.net)}
            icon={Wallet}
            hint={`${formatCurrency(summary.totalIncome)} in vs ${formatCurrency(summary.expenses)} out`}
          />
        </div>
      )}

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Card
          className="xl:col-span-2"
          title="Monthly income vs expenses"
          description="Paid income compared against club operating expenses."
        >
          {transactions.loading ? (
            <LoadingState />
          ) : !summary.monthlySeries.length ? (
            <EmptyState
              icon={Wallet}
              title="No cashflow data"
              description="Transactions appear here for club owners and admins."
            />
          ) : (
            <BarChart
              data={summary.monthlySeries}
              xKey="month"
              series={[
                { key: 'income', name: 'Income' },
                { key: 'expenses', name: 'Expenses' },
              ]}
              valueFormatter={(v) => formatCurrency(v)}
              axisFormatter={(v) => formatCompactCurrency(v)}
              height={270}
            />
          )}
        </Card>

        <Card title="Revenue mix" description="Paid income by category.">
          {transactions.loading ? (
            <LoadingState />
          ) : !summary.incomeBreakdown.length ? (
            <EmptyState icon={CreditCard} title="No paid income yet" />
          ) : (
            <div className="space-y-4">
              <DonutChart
                data={summary.incomeBreakdown}
                centerLabel="Paid income"
                centerValue={formatCompactCurrency(summary.totalIncome)}
                valueFormatter={(v) => formatCurrency(v)}
                height={200}
              />
              <ChartLegend
                items={summary.incomeBreakdown}
                valueFormatter={(v) => formatCurrency(v)}
              />
            </div>
          )}
        </Card>
      </div>

      <Card
        className="mt-6"
        title="Recent transactions"
        description="Simulated ledger entries only — no real payment processing is performed."
        padding="none"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Input
              aria-label="Search transactions"
              icon={Search}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search description or athlete..."
              className="w-48 sm:w-56"
            />
            <Select
              aria-label="Filter by type"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              options={TRANSACTION_TYPES.map((t) => ({ value: t, label: humanize(t) }))}
              placeholder="All types"
              className="w-32"
            />
            <Select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              options={TRANSACTION_STATUSES.map((s) => ({ value: s, label: humanize(s) }))}
              placeholder="All statuses"
              className="w-36"
            />
          </div>
        }
      >
        <DataTable
          loading={transactions.loading}
          rows={filteredRows}
          emptyIcon={Wallet}
          emptyTitle="No matching transactions"
          emptyDescription="Adjust your filters or simulate a club transaction."
          columns={[
            {
              key: 'description',
              header: 'Description',
              render: (t) => (
                <span>
                  <span className="block font-medium">{t.description || humanize(t.category)}</span>
                  {t.athlete_id && athletesById[t.athlete_id] && (
                    <span className="block text-xs text-muted">{athletesById[t.athlete_id].full_name}</span>
                  )}
                </span>
              ),
            },
            {
              key: 'category',
              header: 'Category',
              hideOnMobile: true,
              render: (t) => (t.category === 'events' ? 'Tournament & events' : humanize(t.category)),
            },
            {
              key: 'occurred_at',
              header: 'Date',
              sortable: true,
              hideOnMobile: true,
              render: (t) => formatDate(t.occurred_at),
            },
            {
              key: 'amount',
              header: 'Amount',
              align: 'right',
              sortable: true,
              render: (t) => (
                <span className={t.type === 'income' ? 'text-success' : 'text-fg'}>
                  {t.type === 'income' ? '+' : '−'}
                  {formatCurrency(t.amount, t.currency)}
                </span>
              ),
            },
            {
              key: 'status',
              header: 'Payment status',
              align: 'right',
              render: (t) => <Badge status={t.status} />,
            },
            ...(isAdmin
              ? [
                  {
                    key: 'actions',
                    header: '',
                    align: 'right',
                    render: (t) => (
                      <Dropdown
                        trigger={<IconButton icon={MoreHorizontal} label="Update status" size="sm" />}
                        items={TRANSACTION_STATUSES.map((st) => ({
                          label: `Mark ${st}`,
                          icon: CheckCircle2,
                          selected: t.status === st,
                          onSelect: () => update(t.id, { status: st }),
                        }))}
                      />
                    ),
                  },
                ]
              : []),
          ]}
        />
      </Card>

      <Modal
        open={txOpen}
        onClose={() => setTxOpen(false)}
        title="Simulate club transaction"
        description="Creates an entry in the club ledger for demo and planning purposes. No live payment is processed."
        footer={
          <>
            <Button variant="secondary" onClick={() => setTxOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSubmit} loading={saving}>
              Record entry
            </Button>
          </>
        }
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label="Type"
              value={form.type}
              onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}
              options={TRANSACTION_TYPES.map((t) => ({ value: t, label: humanize(t) }))}
            />
            <Select
              label="Category"
              value={form.category}
              onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
              options={CATEGORIES.map((c) => ({
                value: c,
                label: c === 'events' ? 'Tournament registration / events' : humanize(c),
              }))}
            />
          </div>
          <Input
            label="Description"
            value={form.description}
            error={formErrors.description}
            onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            placeholder="e.g. Summer Cup entry fee — First XI"
          />
          <Select
            label="Athlete (optional)"
            value={form.athlete_id}
            onChange={(e) => setForm((f) => ({ ...f, athlete_id: e.target.value }))}
            options={athletes.data.map((a) => ({ value: a.id, label: a.full_name }))}
            placeholder="Club-level transaction"
          />
          <div className="grid gap-4 sm:grid-cols-3">
            <Input
              label="Amount (GBP)"
              type="number"
              step="0.01"
              min="0"
              value={form.amount}
              error={formErrors.amount}
              onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))}
              placeholder="45"
            />
            <Select
              label="Status"
              value={form.status}
              onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}
              options={TRANSACTION_STATUSES.map((s) => ({ value: s, label: humanize(s) }))}
            />
            <Input
              label="Date"
              type="date"
              value={form.occurred_at}
              onChange={(e) => setForm((f) => ({ ...f, occurred_at: e.target.value }))}
            />
          </div>
        </form>
      </Modal>
    </div>
  )
}
