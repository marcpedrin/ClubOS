/**
 * Supabase-mode sign-in. Demo mode passes straight through. OWNED BY DEVELOPER 1.
 */
import { useState } from 'react'
import { Lock, Mail } from 'lucide-react'
import { useApp } from './AppProvider'
import { supabase } from '@/lib/supabase'
import { Button, Card, EmptyState, Input, LoadingState } from '@/components/ui'
import { Logo } from '@/components/layout'

function SignIn() {
  const [mode, setMode] = useState('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState(null)

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setMessage(null)
    const { error } =
      mode === 'signin'
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({ email, password })
    setBusy(false)
    if (error) setMessage({ tone: 'error', text: error.message })
    else if (mode === 'signup') setMessage({ tone: 'ok', text: 'Check your inbox to confirm your email, then sign in.' })
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex justify-center">
          <Logo />
        </div>
        <Card>
          <h1 className="text-lg font-semibold text-fg">{mode === 'signin' ? 'Sign in to your club' : 'Create an account'}</h1>
          <p className="mt-1 text-[13px] text-muted">Use the email your club administrator invited.</p>
          <form onSubmit={submit} className="mt-6 space-y-4">
            <Input label="Email" type="email" icon={Mail} required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
            <Input label="Password" type="password" icon={Lock} required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} />
            {message && <p className={message.tone === 'error' ? 'text-xs text-danger' : 'text-xs text-success'}>{message.text}</p>}
            <Button type="submit" loading={busy} className="w-full">
              {mode === 'signin' ? 'Sign in' : 'Create account'}
            </Button>
          </form>
          <button
            type="button"
            className="mt-4 w-full cursor-pointer text-center text-[13px] text-muted hover:text-fg"
            onClick={() => setMode(mode === 'signin' ? 'signup' : 'signin')}
          >
            {mode === 'signin' ? 'No account? Create one' : 'Already have an account? Sign in'}
          </button>
          <div className="mt-5 border-t border-line pt-4 text-center">
            <a href="/?demo=1" className="text-[13px] font-medium text-accent hover:underline">
              Explore the demo with sample data (no login)
            </a>
          </div>
        </Card>
      </div>
    </div>
  )
}

export function AuthGate({ children }) {
  const { demoMode, authReady, membershipsLoaded, user, clubId, membershipError, signOut } = useApp()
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
            description={
              membershipError?.message ??
              'Ask a club owner or admin to add you in club_members. See DEVELOPMENT.md, section "Supabase setup".'
            }
            action={<Button variant="secondary" onClick={signOut}>Sign out</Button>}
          />
        </Card>
      </div>
    )
  }
  return children
}
