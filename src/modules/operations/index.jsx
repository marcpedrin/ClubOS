/**
 * SPORTS OPERATIONS MODULE — OWNED BY DEVELOPER 3.
 * Sections: training (sessions + attendance), facilities (venues + bookings).
 *
 * Contract: default export, receives { clubId, role, demoMode, activeSection }.
 * Data:     useCollection / useLookup / useDataActions from '@/hooks'.
 * UI:       '@/components/ui' only.
 *
 * Working starter. Split sections into their own files inside src/modules/operations/ as you build.
 */
import Training from './Training'
import Facilities from './Facilities'

const SECTIONS = { training: Training, facilities: Facilities }

export default function OperationsModule({ activeSection, ...props }) {
  const Section = SECTIONS[activeSection] ?? Training
  return <Section {...props} />
}
