#!/usr/bin/env node
/**
 * Integration checker for module folders.  Run: npm run check
 *   npm run check                       -> check all four modules
 *   npm run check -- --owner people     -> also verify the branch only touches src/modules/people/
 *                                          (+ team-comms/developer-2.md), compared with origin/main
 *
 * Errors fail the run (exit 1). Warnings are printed for review.
 */
import { execSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

const MODULES = { 'command-center': 1, people: 2, operations: 3, intelligence: 4 }
const errors = []
const warnings = []

const walk = (dir) =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f)
    return statSync(p).isDirectory() ? walk(p) : [p]
  })

const RULES = [
  { re: /from\s+['"](@\/lib\/supabase|@supabase\/supabase-js)['"]/, msg: 'imports Supabase directly; use the hooks in @/hooks', level: 'error' },
  { re: /from\s+['"]@\/lib\/demo-data['"]/, msg: 'imports demo-data directly; use the hooks in @/hooks', level: 'error' },
  { re: /#[0-9a-fA-F]{3}(?:[0-9a-fA-F]{3}(?:[0-9a-fA-F]{2})?)?\b(?![^'"`]*\])/, msg: 'raw hex colour; use design tokens (bg-surface, text-muted, ...)', level: 'error', skipComments: true },
  { re: /\b(?:rgb|rgba|hsl)\(/, msg: 'raw colour function; use design tokens', level: 'error', skipComments: true },
  { re: /<(input|select|textarea|table)[\s>]/, msg: 'native form/table element; use Input/Select/Textarea/DataTable', level: 'error' },
  { re: /<button[\s>]/, msg: 'native <button>; prefer Button/IconButton (fine for custom click targets)', level: 'warn' },
  { re: /\p{Extended_Pictographic}/u, msg: 'emoji in UI; use lucide-react icons', level: 'error', skipComments: true },
  { re: /\bgradient\b|bg-gradient-|linear-gradient/, msg: 'gradient; not allowed in modules', level: 'error' },
  { re: /<(aside|nav)[\s>]/, msg: 'renders its own sidebar/nav; the shell provides navigation', level: 'warn' },
]

for (const mod of Object.keys(MODULES)) {
  const dir = `src/modules/${mod}`
  const entry = `${dir}/index.jsx`
  if (!existsSync(entry)) {
    errors.push(`${entry}: missing module entry`)
    continue
  }
  if (!/export\s+default\s+function|export\s+default\s+\w+/.test(readFileSync(entry, 'utf8'))) {
    errors.push(`${entry}: no default export (module contract, DEVELOPMENT.md §4)`)
  }
  for (const file of walk(dir).filter((f) => /\.(jsx?|tsx?)$/.test(f))) {
    readFileSync(file, 'utf8')
      .split(/\r?\n/)
      .forEach((line, i) => {
        const trimmed = line.trim()
        const isComment = trimmed.startsWith('//') || trimmed.startsWith('*') || trimmed.startsWith('/*')
        for (const rule of RULES) {
          if (rule.skipComments && isComment) continue
          if (rule.re.test(line)) (rule.level === 'error' ? errors : warnings).push(`${file.replace(/\\/g, '/')}:${i + 1}: ${rule.msg}`)
        }
      })
  }
}

// Ownership check against origin/main
const ownerArg = process.argv.indexOf('--owner')
if (ownerArg > 0) {
  const mod = process.argv[ownerArg + 1]
  const dev = MODULES[mod]
  if (!dev) {
    console.error(`--owner must be one of: ${Object.keys(MODULES).join(', ')}`)
    process.exit(1)
  }
  const changed = execSync('git diff --name-only origin/main...HEAD', { encoding: 'utf8' }).split('\n').filter(Boolean)
  const allowed = (f) => f.startsWith(`src/modules/${mod}/`) || f === `team-comms/developer-${dev}.md`
  for (const f of changed.filter((f) => !allowed(f))) errors.push(`${f}: changed outside src/modules/${mod}/ (needs a REQUEST to Developer 1)`)
  console.log(`Ownership: ${changed.length} changed file(s) vs origin/main checked for "${mod}".`)
}

for (const w of warnings) console.log(`warn   ${w}`)
for (const e of errors) console.log(`error  ${e}`)
console.log(`\n${errors.length} error(s), ${warnings.length} warning(s)`)
process.exit(errors.length ? 1 : 0)
