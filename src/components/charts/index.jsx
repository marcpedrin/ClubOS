/**
 * CLUBOS CHART KIT — OWNED BY DEVELOPER 1.
 * Thin Recharts wrappers with the shared dark theme. Use these instead of raw Recharts so
 * axes, grid, tooltip and colours match across modules. Place them inside a <Card>.
 *
 * import { TrendChart, BarChart, DonutChart } from '@/components/charts'
 */
import {
  Area,
  AreaChart,
  Bar,
  BarChart as RBarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { colors, seriesColors } from '@/styles/tokens'

const axisProps = {
  stroke: colors.subtle,
  tick: { fill: colors.muted, fontSize: 12 },
  tickLine: false,
  axisLine: false,
}

function ChartTooltip({ active, payload, label, valueFormatter = (v) => v }) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-lg border border-line bg-elevated px-3 py-2 text-xs shadow-xl shadow-black/40">
      {label != null && <p className="mb-1.5 font-medium text-fg">{label}</p>}
      {payload.map((p) => (
        <p key={p.dataKey ?? p.name} className="flex items-center gap-2 text-muted">
          <span className="h-2 w-2 rounded-full" style={{ background: p.color || p.payload?.fill }} />
          {p.name}
          <span className="tabular ml-auto pl-3 font-medium text-fg">{valueFormatter(p.value)}</span>
        </p>
      ))}
    </div>
  )
}

function LegendText(value) {
  return <span style={{ color: colors.muted, fontSize: 12 }}>{value}</span>
}

/**
 * Time series (area for the first series, lines for the rest).
 * <TrendChart data={rows} xKey="week" series={[{ key: 'rate', name: 'Attendance' }]} valueFormatter={(v) => `${v}%`} />
 */
export function TrendChart({ data, xKey, series, height = 260, valueFormatter, axisFormatter = valueFormatter, yDomain, showLegend = series.length > 1 }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 16, right: 8, left: 0, bottom: 0 }}>
        <defs>
          {series.map((s, i) => (
            <linearGradient key={s.key} id={`fill-${s.key}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={s.color || seriesColors[i]} stopOpacity={0.22} />
              <stop offset="100%" stopColor={s.color || seriesColors[i]} stopOpacity={0} />
            </linearGradient>
          ))}
        </defs>
        <CartesianGrid stroke={colors.line} strokeDasharray="0" vertical={false} />
        <XAxis dataKey={xKey} {...axisProps} dy={6} />
        <YAxis {...axisProps} domain={yDomain} tickFormatter={axisFormatter} width={56} />
        <Tooltip content={<ChartTooltip valueFormatter={valueFormatter} />} cursor={{ stroke: colors.line }} />
        {showLegend && <Legend iconType="circle" iconSize={8} formatter={LegendText} />}
        {series.map((s, i) =>
          i === 0 ? (
            <Area
              key={s.key}
              type="monotone"
              dataKey={s.key}
              name={s.name}
              stroke={s.color || seriesColors[i]}
              strokeWidth={2}
              fill={`url(#fill-${s.key})`}
              dot={false}
              activeDot={{ r: 4, strokeWidth: 0 }}
            />
          ) : (
            <Line
              key={s.key}
              type="monotone"
              dataKey={s.key}
              name={s.name}
              stroke={s.color || seriesColors[i]}
              strokeWidth={2}
              dot={false}
            />
          ),
        )}
      </AreaChart>
    </ResponsiveContainer>
  )
}

/**
 * Grouped or stacked bars.
 * <BarChart data={rows} xKey="month" series={[{ key: 'income', name: 'Income' }, { key: 'expense', name: 'Expenses' }]} />
 * valueFormatter formats tooltips; axisFormatter (defaults to valueFormatter) formats tick labels.
 */
export function BarChart({ data, xKey, series, height = 260, stacked = false, valueFormatter, axisFormatter = valueFormatter, layout = 'horizontal' }) {
  const vertical = layout === 'vertical'
  return (
    <ResponsiveContainer width="100%" height={height}>
      <RBarChart data={data} layout={layout} margin={{ top: 16, right: 8, left: 0, bottom: 0 }} barGap={4}>
        <CartesianGrid stroke={colors.line} vertical={vertical} horizontal={!vertical} />
        {vertical ? (
          <>
            <XAxis type="number" {...axisProps} tickFormatter={axisFormatter} />
            <YAxis type="category" dataKey={xKey} {...axisProps} width={110} />
          </>
        ) : (
          <>
            <XAxis dataKey={xKey} {...axisProps} dy={6} />
            <YAxis {...axisProps} tickFormatter={axisFormatter} width={56} />
          </>
        )}
        <Tooltip content={<ChartTooltip valueFormatter={valueFormatter} />} cursor={{ fill: 'rgba(255,255,255,0.03)' }} />
        {series.length > 1 && <Legend iconType="circle" iconSize={8} formatter={LegendText} />}
        {series.map((s, i) => (
          <Bar
            key={s.key}
            dataKey={s.key}
            name={s.name}
            fill={s.color || seriesColors[i]}
            stackId={stacked ? 'stack' : undefined}
            radius={stacked ? 0 : vertical ? [0, 4, 4, 0] : [4, 4, 0, 0]}
            maxBarSize={36}
          />
        ))}
      </RBarChart>
    </ResponsiveContainer>
  )
}

/**
 * Part-to-whole. Keep it to six slices or fewer.
 * <DonutChart data={[{ name: 'Present', value: 82 }, ...]} centerLabel="Attendance" centerValue="87%" />
 */
export function DonutChart({ data, height = 220, centerLabel, centerValue, valueFormatter }) {
  return (
    <div className="relative" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Tooltip content={<ChartTooltip valueFormatter={valueFormatter} />} />
          <Pie data={data} dataKey="value" nameKey="name" innerRadius="68%" outerRadius="92%" paddingAngle={2} stroke="none">
            {data.map((d, i) => (
              <Cell key={d.name} fill={d.color || seriesColors[i % seriesColors.length]} />
            ))}
          </Pie>
        </PieChart>
      </ResponsiveContainer>
      {(centerValue || centerLabel) && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="tabular text-2xl font-semibold text-fg">{centerValue}</span>
          <span className="text-xs text-muted">{centerLabel}</span>
        </div>
      )}
    </div>
  )
}

/** Legend list for a DonutChart, rendered beside or below it. */
export function ChartLegend({ items, valueFormatter = (v) => v }) {
  return (
    <ul className="space-y-2.5">
      {items.map((d, i) => (
        <li key={d.name} className="flex items-center gap-2.5 text-sm">
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: d.color || seriesColors[i % seriesColors.length] }} />
          <span className="text-muted">{d.name}</span>
          <span className="tabular ml-auto font-medium text-fg">{valueFormatter(d.value)}</span>
        </li>
      ))}
    </ul>
  )
}
