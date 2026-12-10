import { useMemo } from 'react'
import { AlertCircle, TrendingDown, TrendingUp, Wallet } from 'lucide-react'
import { AvatarLabel, Badge, Card, DataTable, ErrorState, LoadingState, PageHeader, StatCard } from '@/components/ui'
import { BarChart } from '@/components/charts'
import { useCollection, useLookup } from '@/hooks'
import { formatCompactCurrency, formatCurrency, formatDate } from '@/lib/format'
import { humanize, sumBy } from '@/lib/utils'

export default function Finance() {
  const { data, loading, error, refresh } = useCollection('transactions', { orderBy: 'occurred_at', ascending: false })
  const { byId: athletes } = useLookup('athletes')

  const model = useMemo(() => {
    const valid = data.filter((t) => t.status !== 'refunded')
    const income = sumBy(valid.filter((t) => t.type === 'income' && t.status === 'paid'), 'amount')
    const expenses = sumBy(valid.filter((t) => t.type === 'expense'), 'amount')
    const outstandingRows = data.filter((t) => t.type === 'income' && (t.status === 'overdue' || t.status === 'pending'))
    const outstanding = sumBy(outstandingRows, 'amount')

    const byCategory = {}
    for (const t of valid.filter((x) => x.type === 'expense')) byCategory[t.category] = (byCategory[t.category] || 0) + Number(t.amount)
    const categories = Object.entries(byCategory)
      .map(([category, amount]) => ({ category: humanize(category), amount }))
      .sort((a, b) => b.amount - a.amount)

    const months = {}
    for (const t of valid) {
      if (t.status !== 'paid') continue
      const d = new Date(t.occurred_at)
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
      const m = (months[key] ||= { key, month: d.toLocaleString('en-GB', { month: 'short' }), income: 0, expenses: 0 })
      if (t.type === 'income') m.income += Number(t.amount)
      else m.expenses += Number(t.amount)
    }
    const monthly = Object.values(months).sort((a, b) => a.key.localeCompare(b.key)).slice(-6)

    const membershipIncome = sumBy(valid.filter((t) => t.type === 'income' && t.status === 'paid' && t.category === 'membership'), 'amount')
    return {
      income,
      expenses,
      outstanding,
      net: income - expenses,
      categories,
      monthly,
      membershipShare: income ? membershipIncome / income : null,
      outstandingRows: outstandingRows.sort((a, b) => (a.status === 'overdue' ? -1 : 1) - (b.status === 'overdue' ? -1 : 1)),
    }
  }, [data])

  if (error) return <ErrorState error={error} onRetry={refresh} />

  return (
    <div className="animate-fade-in">
      <PageHeader eyebrow="Performance and intelligence" title="Finance" description="Membership income, club costs and outstanding payments, last six months." />

      {loading ? (
        <LoadingState variant="cards" />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard glow label="Income collected" value={formatCurrency(model.income)} icon={TrendingUp} hint={model.membershipShare != null ? `${Math.round(model.membershipShare * 100)}% from memberships` : undefined} />
          <StatCard label="Expenses" value={formatCurrency(model.expenses)} icon={TrendingDown} />
          <StatCard label="Net position" value={formatCurrency(model.net)} icon={Wallet} hint="income minus expenses" />
          <StatCard label="Outstanding" value={formatCurrency(model.outstanding)} icon={AlertCircle} hint={`${model.outstandingRows.length} pending or overdue`} />
        </div>
      )}

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card title="Income and expenses by month" description="Paid transactions only" className="xl:col-span-2">
          {loading ? (
            <LoadingState />
          ) : (
            <BarChart
              data={model.monthly}
              xKey="month"
              series={[
                { key: 'income', name: 'Income' },
                { key: 'expenses', name: 'Expenses' },
              ]}
              valueFormatter={(v) => formatCurrency(v)}
              axisFormatter={(v) => formatCompactCurrency(v)}
            />
          )}
        </Card>
        <Card title="Expenses by category">
          {loading ? (
            <LoadingState />
          ) : (
            <BarChart data={model.categories} xKey="category" layout="vertical" series={[{ key: 'amount', name: 'Spend' }]} valueFormatter={(v) => formatCurrency(v)} axisFormatter={(v) => formatCompactCurrency(v)} />
          )}
        </Card>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Card title="Outstanding payments" description="Overdue first, then pending" padding="none">
          <DataTable
            loading={loading}
            rows={model.outstandingRows.slice(0, 8)}
            emptyIcon={Wallet}
            emptyTitle="Nothing outstanding"
            emptyDescription="Every payment is up to date."
            columns={[
              { key: 'athlete', header: 'Athlete', render: (t) => <AvatarLabel name={athletes[t.athlete_id]?.full_name ?? 'Athlete'} secondary={t.description} /> },
              { key: 'amount', header: 'Amount', align: 'right', render: (t) => formatCurrency(t.amount, t.currency) },
              { key: 'status', header: 'Status', align: 'right', render: (t) => <Badge status={t.status} /> },
            ]}
          />
        </Card>
        <Card title="Recent transactions" padding="none">
          <DataTable
            loading={loading}
            rows={data.slice(0, 8)}
            columns={[
              { key: 'description', header: 'Description', render: (t) => <span className="font-medium">{t.description}</span> },
              { key: 'occurred_at', header: 'Date', hideOnMobile: true, render: (t) => formatDate(t.occurred_at) },
              {
                key: 'amount',
                header: 'Amount',
                align: 'right',
                render: (t) => (
                  <span className={t.type === 'income' ? 'text-success' : 'text-fg'}>
                    {t.type === 'income' ? '+' : '−'}
                    {formatCurrency(t.amount, t.currency)}
                  </span>
                ),
              },
              { key: 'status', header: 'Status', align: 'right', render: (t) => <Badge status={t.status} /> },
            ]}
          />
        </Card>
      </div>
    </div>
  )
}
