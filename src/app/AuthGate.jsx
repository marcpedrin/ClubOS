/**
 * Sign-in gate. OWNED BY DEVELOPER 1.
 * Live mode: login only (accounts are created by the club administrator). Local development without
 * Supabase credentials runs on sample data and skips this gate. A production build without credentials
 * shows a configuration error instead of silently falling back to sample data.
 */
import { useState } from 'react'
import { Lock, Mail } from 'lucide-react'
import { useApp } from './AppProvider'
import { MISCONFIGURED, supabase } from '@/lib/supabase'
import { Button, Card, EmptyState, Input, LoadingState } from '@/components/ui'
import { Logo } from '@/components/layout'

function SignIn() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    const { error: signInError } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    setBusy(false)
    if (signInError) setError(signInError.message === 'Invalid login credentials' ? 'That email and password don’t match. Please try again.' : signInError.message)
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex justify-center">
          <Logo />
        </div>
        <Card>
          <h1 className="text-lg font-semibold text-fg">Sign in to your club</h1>
          <p className="mt-1 text-[13px] text-muted">Use the email and password your club administrator gave you.</p>
          <form onSubmit={submit} className="mt-6 space-y-4">
            <Input label="Email" type="email" icon={Mail} required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
            <Input label="Password" type="password" icon={Lock} required value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
            {error && <p role="alert" className="text-xs text-danger">{error}</p>}
            <Button type="submit" loading={busy} className="w-full">
              Sign in
            </Button>
          </form>
        </Card>
      </div>
    </div>
  )
}

export function AuthGate({ children }) {
  const { demoMode, authReady, membershipsLoaded, user, clubId, membershipError, signOut } = useApp()
  if (MISCONFIGURED) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas px-4">
        <Card className="max-w-md">
          <EmptyState title="The backend is not configured" description="This deployment is missing VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY. Set them in the hosting environment and redeploy." />
        </Card>
      </div>
    )
  }
  if (demoMode) return children
  if (!authReady) return <LoadingState label="Starting CLUBOS" className="min-h-screen" />
  if (!user) return <SignIn />
  if (!membershipsLoaded) return <LoadingState label="Loading your clubs" className="min-h-screen" />
  if (!clubId) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas px-4">
        <Card className="max-w-md">
          <EmptyState
            title="You're not a member of any club yet"
            description={membershipError?.message ?? 'Ask your club owner or administrator to add you to the club.'}
            action={<Button variant="secondary" onClick={signOut}>Sign out</Button>}
          />
        </Card>
      </div>
    )
  }
  return children
}
