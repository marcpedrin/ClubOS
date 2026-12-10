/**
 * ROUTING — OWNED BY DEVELOPER 1. Other developers: request changes, don't edit.
 *
 * Routes are generated from NAV_ITEMS. Each module is lazy-loaded and wrapped in an
 * error boundary, so a crash in one module never takes down the shell or other modules.
 *
 * Modules receive the shared contract props: { clubId, role, demoMode, activeSection }.
 * Sub-routes inside a section are allowed: /training/* is handed to the Operations module,
 * which may use <Routes> or useParams internally.
 */
import { Component, lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { AlertTriangle } from 'lucide-react'
import { useApp } from './AppProvider'
import { isChunkError, reloadOnce } from './chunkReload'
import { DEFAULT_PATH, MODULES, NAV_ITEMS } from './navigation'
import { Button, LoadingState } from '@/components/ui'

/** lazy(), but a failed chunk download (stale tab after a deploy) triggers one automatic reload. */
function lazyModule(load) {
  return lazy(async () => {
    try {
      return await load()
    } catch (err) {
      if (isChunkError(err) && reloadOnce()) return new Promise(() => {}) // page is reloading
      throw err
    }
  })
}

const MODULE_COMPONENTS = {
  [MODULES.commandCenter]: lazyModule(() => import('@/modules/command-center')),
  [MODULES.people]: lazyModule(() => import('@/modules/people')),
  [MODULES.operations]: lazyModule(() => import('@/modules/operations')),
  [MODULES.intelligence]: lazyModule(() => import('@/modules/intelligence')),
}

class ModuleErrorBoundary extends Component {
  state = { error: null }
  static getDerivedStateFromError(error) {
    return { error }
  }
  componentDidCatch(error, info) {
    console.error(`[${this.props.moduleId}] module crashed`, error, info)
  }
  componentDidUpdate(prev) {
    if (prev.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: null })
  }
  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="rounded-[var(--radius-card)] border border-danger/30 bg-danger-soft p-8 text-center">
        <AlertTriangle className="mx-auto text-danger" size={24} />
        <h2 className="mt-3 text-base font-semibold text-fg">The {this.props.moduleId} module hit an error</h2>
        <p className="mx-auto mt-1 max-w-lg text-sm text-muted">{this.state.error.message}</p>
        <Button variant="secondary" size="sm" className="mt-5" onClick={() => (isChunkError(this.state.error) ? window.location.reload() : this.setState({ error: null }))}>
          Retry
        </Button>
      </div>
    )
  }
}

function ModuleHost({ item }) {
  const { clubId, role, demoMode } = useApp()
  const ModuleComponent = MODULE_COMPONENTS[item.module]
  return (
    <ModuleErrorBoundary moduleId={item.module} resetKey={item.id}>
      <Suspense fallback={<LoadingState label={`Loading ${item.label}`} />}>
        <ModuleComponent key={clubId} clubId={clubId} role={role} demoMode={demoMode} activeSection={item.id} />
      </Suspense>
    </ModuleErrorBoundary>
  )
}

export function AppRoutes() {
  const { role } = useApp()
  return (
    <Routes>
      <Route path="/" element={<Navigate to={DEFAULT_PATH} replace />} />
      {NAV_ITEMS.map((item) => (
        <Route
          key={item.id}
          path={`${item.path}/*`}
          element={
            item.roles && !item.roles.includes(role) ? (
              <Navigate to={DEFAULT_PATH} replace />
            ) : (
              <ModuleHost item={item} />
            )
          }
        />
      ))}
      <Route path="*" element={<Navigate to={DEFAULT_PATH} replace />} />
    </Routes>
  )
}
