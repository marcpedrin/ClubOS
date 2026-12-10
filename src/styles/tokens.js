/**
 * Design tokens for JavaScript consumers (Recharts, canvas, inline SVG).
 * Backed by CSS custom properties from globals.css so Night and Light modes switch live.
 * In JSX, prefer Tailwind classes (bg-surface, text-muted, ...) over these values.
 */
export const colors = {
  canvas: 'var(--color-canvas)',
  sidebar: 'var(--color-sidebar)',
  surface: 'var(--color-surface)',
  elevated: 'var(--color-elevated)',
  brand: 'var(--color-brand)', // fills only (white text on it)
  accent: 'var(--color-accent)', // text, icons and chart lines
  fg: 'var(--color-fg)',
  muted: 'var(--color-muted)',
  subtle: 'var(--color-subtle)',
  line: 'var(--color-line)',
  success: 'var(--color-success)',
  warning: 'var(--color-warning)',
  danger: 'var(--color-danger)',
  info: 'var(--color-info)',
  chartCursor: 'var(--color-chart-cursor)',
}

/**
 * Ordered categorical series palette for charts. Accent first, then calm, distinguishable hues.
 * Uses CSS variables so chart series adapt automatically between Night and Light modes.
 */
export const seriesColors = [
  'var(--color-series-1)',
  'var(--color-series-2)',
  'var(--color-series-3)',
  'var(--color-series-4)',
  'var(--color-series-5)',
  'var(--color-series-6)',
]
