/**
 * COMMAND CENTRE MODULE — OWNED BY DEVELOPER 1.
 * Sections: overview, communication.
 * This module is the reference implementation of the module contract for the other teams.
 */
import Overview from './Overview'
import Communication from './Communication'

const SECTIONS = { overview: Overview, communication: Communication }

export default function CommandCenterModule({ clubId, role, demoMode, activeSection }) {
  const Section = SECTIONS[activeSection] ?? Overview
  return <Section clubId={clubId} role={role} demoMode={demoMode} />
}
