import { useMemo } from 'react'
import { AlertCircle, TrendingDown, TrendingUp, Wallet } from 'lucide-react'
import { Badge, Card, DataTable, ErrorState, LoadingState, PageHeader, StatCard } from '@/components/ui'
import { BarChart } from '@/components/charts'
import { useCollection } from '@/hooks'
import { formatCompactCurrency, formatCurrency, formatDate } from '@/lib/format'
import { humanize, sumBy } from '@/lib/utils'

export default function Finance() {
  const { data, loading, error, refresh } = useCollection('transactions', { orderBy: 'occurred_at', ascending: false })

  const summary = useMemo(() => {
    const valid = data.filter((t) => t.status !== 'refunded')
    const income = sumBy(valid.filter((t) => t.type === 'income' && t.status === 'paid'), 'amount')
    const expenses = sumBy(valid.filter((t) => t.type === 'expense'), 'amount')
    const outstanding = sumBy(valid.filter((t) => t.status === 'pending' || t.status === 'overdue'), 'amount')
    const byCategory = {}
    for (const t of valid.filter((x) => x.type === 'expense')) {
      byCategory[t.category] = (byCategory[t.category] || 0) + Number(t.amount)
    }
    const categories = Object.entries(byCategory)
      .map(([category, amount]) => ({ category: humanize(category), amount }))
      .sort((a, b) => b.amount - a.amount)
    return { income, expenses, outstanding, net: income - expenses, categories }
  }, [data])

  if (error) return <ErrorState error={error} onRetry={refresh} />

  return (
    <div className="animate-fade-in">
      <PageHeader eyebrow="Performance and intelligence" title="Finance" description="Membership income, club costs and outstanding payments, last six months." />
      {loading ? (
        <LoadingState variant="cards" />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Income collected" value={formatCurrency(summary.income)} icon={TrendingUp} />
          <StatCard label="Expenses" value={formatCurrency(summary.expenses)} icon={TrendingDown} />
          <StatCard label="Net position" value={formatCurrency(summary.net)} icon={Wallet} />
          <StatCard label="Outstanding" value={formatCurrency(summary.outstanding)} icon={AlertCircle} hint="pending or overdue" />
        </div>
      )}
      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Card title="Expenses by category" className="xl:col-span-1">
          {loading ? (
            <LoadingState />
          ) : (
            <BarChart data={summary.categories} xKey="category" layout="vertical" series={[{ key: 'amount', name: 'Spend' }]} valueFormatter={(v) => formatCurrency(v)} axisFormatter={(v) => formatCompactCurrency(v)} />
          )}
        </Card>
        <Card title="Recent transactions" padding="none" className="xl:col-span-2">
          <DataTable
            loading={loading}
            rows={data.slice(0, 12)}
            columns={[
              { key: 'description', header: 'Description', render: (t) => <span className="font-medium">{t.description}</span> },
              { key: 'category', header: 'Category', hideOnMobile: true, render: (t) => humanize(t.category) },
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
