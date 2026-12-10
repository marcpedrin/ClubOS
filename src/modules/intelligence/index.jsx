/**
 * PERFORMANCE & INTELLIGENCE MODULE — OWNED BY DEVELOPER 4.
 * Sections: performance, competitions, finance, intelligence.
 *
 * Contract: default export, receives { clubId, role, demoMode, activeSection }.
 * Data:     useCollection / useLookup / useDataActions from '@/hooks'.
 * UI:       '@/components/ui' and '@/components/charts' only.
 *
 * Working starter. Replace or extend freely inside src/modules/intelligence/.
 */
import Performance from './Performance'
import Competitions from './Competitions'
import Finance from './Finance'
import ClubIntelligence from './ClubIntelligence'

const SECTIONS = {
  performance: Performance,
  competitions: Competitions,
  finance: Finance,
  intelligence: ClubIntelligence,
}

export default function IntelligenceModule({ activeSection, ...props }) {
  const Section = SECTIONS[activeSection] ?? Performance
  return <Section {...props} />
}
