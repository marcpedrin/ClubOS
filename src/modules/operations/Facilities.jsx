import { useMemo, useState } from 'react'
import {
  Building2,
  CalendarPlus,
  CheckCircle2,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Users,
  Wrench,
  XCircle,
} from 'lucide-react'
import {
  Badge,
  Button,
  Card,
  DataTable,
  Dropdown,
  EmptyState,
  ErrorState,
  IconButton,
  Input,
  LoadingState,
  PageHeader,
  SectionHeader,
  Select,
  StatCard,
} from '@/components/ui'
import { useCollection, useDataActions, useLookup, usePermissions } from '@/hooks'
import { SPORTS } from '@/lib/contracts'
import { formatCurrency, formatTimeRange, formatWeekday } from '@/lib/format'
import { humanize } from '@/lib/utils'
import BookingModal from './BookingModal'
import FacilityModal from './FacilityModal'
import { getFacilityOccupancy } from './scheduleUtils'

export default function Facilities() {
  const { isStaff, isAdmin } = usePermissions()
  const [query, setQuery] = useState('')
  const [availabilityFilter, setAvailabilityFilter] = useState('')
  const [sportFilter, setSportFilter] = useState('')
  const [bookingScope, setBookingScope] = useState('upcoming') // 'upcoming' | 'all' | 'cancelled'

  const [bookingModalOpen, setBookingModalOpen] = useState(false)
  const [editingBooking, setEditingBooking] = useState(null)
  const [defaultFacilityId, setDefaultFacilityId] = useState('')

  const [facilityModalOpen, setFacilityModalOpen] = useState(false)
  const [editingFacility, setEditingFacility] = useState(null)
  const [actionError, setActionError] = useState('')

  const { data: facilities, loading, error, refresh, byId: facilitiesById } = useLookup('facilities', { orderBy: 'name' })
  const bookings = useCollection('bookings', { orderBy: 'start_time' })
  const sessions = useCollection('training_sessions')
  const events = useCollection('events')

  const bookingActions = useDataActions('bookings')
  const facilityActions = useDataActions('facilities')

  const enrichedFacilities = useMemo(() => {
    const now = new Date()
    return facilities.map((f) => ({
      ...f,
      occupancy: getFacilityOccupancy(f, {
        sessions: sessions.data,
        bookings: bookings.data,
        events: events.data,
        now,
      }),
    }))
  }, [facilities, sessions.data, bookings.data, events.data])

  const counts = useMemo(() => {
    let availableNow = 0
    let occupiedNow = 0
    let unavailable = 0
    for (const f of enrichedFacilities) {
      if (f.occupancy.state === 'available') availableNow += 1
      else if (f.occupancy.state === 'occupied') occupiedNow += 1
      else unavailable += 1
    }
    const activeBookings = bookings.data.filter(
      (b) => b.status !== 'cancelled' && new Date(b.end_time).getTime() >= Date.now(),
    ).length
    return { availableNow, occupiedNow, unavailable, activeBookings }
  }, [enrichedFacilities, bookings.data])

  const filteredFacilities = useMemo(() => {
    const q = query.trim().toLowerCase()
    return enrichedFacilities.filter((f) => {
      if (sportFilter && f.sport && f.sport !== sportFilter) return false
      if (availabilityFilter && f.occupancy.state !== availabilityFilter) return false
      if (q) {
        const matches =
          f.name.toLowerCase().includes(q) ||
          f.type.toLowerCase().includes(q) ||
          (f.sport || 'multi-sport').toLowerCase().includes(q)
        if (!matches) return false
      }
      return true
    })
  }, [enrichedFacilities, sportFilter, availabilityFilter, query])

  const filteredBookings = useMemo(() => {
    const nowMs = Date.now()
    return bookings.data.filter((b) => {
      if (bookingScope === 'cancelled') return b.status === 'cancelled'
      if (bookingScope === 'upcoming') return b.status !== 'cancelled' && new Date(b.end_time).getTime() >= nowMs
      return true
    })
  }, [bookings.data, bookingScope])

  const openNewBooking = (facilityId = '') => {
    setEditingBooking(null)
    setDefaultFacilityId(facilityId)
    setBookingModalOpen(true)
  }

  const openEditBooking = (booking) => {
    setEditingBooking(booking)
    setDefaultFacilityId('')
    setBookingModalOpen(true)
  }

  const handleSaveBooking = async (payload, id) => {
    if (id) await bookingActions.update(id, payload)
    else await bookingActions.create(payload)
  }

  const handleSaveFacility = async (payload, id) => {
    if (id) await facilityActions.update(id, payload)
    else await facilityActions.create(payload)
  }

  const runQuickAction = async (fn, fallbackMsg) => {
    setActionError('')
    try {
      await fn()
    } catch (err) {
      setActionError(err?.message || fallbackMsg)
    }
  }

  if (error) return <ErrorState error={error} onRetry={refresh} />

  return (
    <div className="animate-fade-in">
      <PageHeader
        eyebrow="Sports operations"
        title="Facilities"
        description="Venue directory, sport compatibility, live availability, maintenance status and bookings."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {isAdmin && (
              <Button
                variant="secondary"
                icon={Plus}
                onClick={() => {
                  setEditingFacility(null)
                  setFacilityModalOpen(true)
                }}
              >
                Add facility
              </Button>
            )}
            {isStaff && (
              <Button icon={CalendarPlus} onClick={() => openNewBooking('')}>
                New booking
              </Button>
            )}
          </div>
        }
      />

      {actionError && (
        <div className="mb-4 rounded-[var(--radius-control)] border border-danger/30 bg-danger-soft px-4 py-2.5 text-xs text-danger">
          {actionError}
        </div>
      )}

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total facilities" value={facilities.length} icon={Building2} hint="Club pitches, courts & halls" />
        <StatCard glow label="Available now" value={counts.availableNow} icon={CheckCircle2} hint="Open for sessions or hire" />
        <StatCard label="Occupied now" value={counts.occupiedNow} icon={Users} hint="In active use right now" />
        <StatCard
          label="Maintenance / Closed"
          value={counts.unavailable}
          icon={Wrench}
          hint={`${counts.activeBookings} upcoming bookings`}
        />
      </div>

      {/* Filters & pill availability selector */}
      <Card className="mb-6">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="inline-flex flex-wrap items-center gap-1 rounded-full border border-line bg-elevated p-1">
            {[
              { value: '', label: 'All' },
              { value: 'available', label: 'Available now' },
              { value: 'occupied', label: 'Occupied now' },
              { value: 'maintenance', label: 'Maintenance' },
              { value: 'closed', label: 'Closed' },
            ].map((opt) => (
              <Button
                key={opt.value || 'all'}
                size="sm"
                className="rounded-full"
                variant={availabilityFilter === opt.value ? 'primary' : 'ghost'}
                onClick={() => setAvailabilityFilter(opt.value)}
              >
                {opt.label}
              </Button>
            ))}
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:w-96">
            <Input
              icon={Search}
              placeholder="Search venue or sport..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <Select
              placeholder="All sports"
              value={sportFilter}
              onChange={(e) => setSportFilter(e.target.value)}
              options={SPORTS.map((s) => ({ value: s.slug, label: s.name }))}
            />
          </div>
        </div>
      </Card>

      {loading ? (
        <LoadingState variant="cards" />
      ) : filteredFacilities.length === 0 ? (
        <Card>
          <EmptyState
            icon={Building2}
            title="No matching facilities"
            description="Adjust your search or availability filter to view club venues."
          />
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {filteredFacilities.map((f) => {
            const occ = f.occupancy
            return (
              <Card key={f.id}>
                <div className="flex items-start justify-between gap-2">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-elevated text-muted">
                    <Building2 size={18} />
                  </span>
                  <div className="flex items-center gap-1.5">
                    {occ.state === 'occupied' ? (
                      <Badge tone="warning" dot>
                        Occupied
                      </Badge>
                    ) : (
                      <Badge status={f.status} dot />
                    )}
                    {isAdmin && (
                      <Dropdown
                        trigger={<IconButton icon={MoreHorizontal} label={`Manage ${f.name}`} size="sm" />}
                        items={[
                          {
                            label: 'Edit details',
                            icon: Pencil,
                            onSelect: () => {
                              setEditingFacility(f)
                              setFacilityModalOpen(true)
                            },
                          },
                          {
                            label: 'Mark available',
                            icon: CheckCircle2,
                            disabled: f.status === 'available',
                            onSelect: () => runQuickAction(() => facilityActions.update(f.id, { status: 'available' }), 'Unable to update facility status.'),
                          },
                          {
                            label: 'Mark maintenance',
                            icon: Wrench,
                            disabled: f.status === 'maintenance',
                            onSelect: () => runQuickAction(() => facilityActions.update(f.id, { status: 'maintenance' }), 'Unable to update facility status.'),
                          },
                          {
                            label: 'Mark closed',
                            icon: XCircle,
                            danger: true,
                            disabled: f.status === 'closed',
                            onSelect: () => runQuickAction(() => facilityActions.update(f.id, { status: 'closed' }), 'Unable to update facility status.'),
                          },
                        ]}
                      />
                    )}
                  </div>
                </div>

                <h3 className="mt-4 text-[15px] font-semibold text-fg">{f.name}</h3>
                <p className="mt-0.5 text-xs text-muted">
                  {humanize(f.type)} · {f.sport ? humanize(f.sport) : 'Multi-sport'}
                </p>

                {occ.activeItem && (
                  <p className="mt-2 truncate rounded-md bg-warning-soft px-2 py-1 text-[11px] text-warning">
                    Now: {occ.activeItem.title}
                  </p>
                )}

                <div className="mt-4 flex items-center justify-between border-t border-line pt-3 text-xs text-muted">
                  <span className="flex items-center gap-1.5">
                    <Users size={13} /> {f.capacity ?? '—'} cap
                  </span>
                  <span className="tabular font-medium text-fg">
                    {f.hourly_rate != null ? `${formatCurrency(f.hourly_rate)}/hr` : '—'}
                  </span>
                </div>

                {isStaff && (
                  <Button
                    size="sm"
                    variant="secondary"
                    icon={CalendarPlus}
                    className="mt-3 w-full"
                    disabled={f.status !== 'available'}
                    onClick={() => openNewBooking(f.id)}
                  >
                    {f.status === 'available' ? 'Book facility' : humanize(f.status)}
                  </Button>
                )}
              </Card>
            )
          })}
        </div>
      )}

      <SectionHeader
        title="Bookings"
        description="Private hire and non-training reservations with clash detection"
        className="mt-10"
        actions={
          <div className="inline-flex items-center gap-1 rounded-full border border-line bg-elevated p-1">
            {[
              { value: 'upcoming', label: 'Upcoming' },
              { value: 'all', label: 'All' },
              { value: 'cancelled', label: 'Cancelled' },
            ].map((opt) => (
              <Button
                key={opt.value}
                size="sm"
                className="rounded-full"
                variant={bookingScope === opt.value ? 'primary' : 'ghost'}
                onClick={() => setBookingScope(opt.value)}
              >
                {opt.label}
              </Button>
            ))}
          </div>
        }
      />

      <Card padding="none">
        <DataTable
          loading={bookings.loading}
          rows={filteredBookings}
          emptyIcon={CalendarPlus}
          emptyTitle="No facility bookings"
          emptyDescription="Create a booking to reserve a facility outside scheduled team training."
          onRowClick={isStaff ? openEditBooking : undefined}
          columns={[
            { key: 'title', header: 'Booking', sortable: true, render: (b) => <span className="font-medium">{b.title}</span> },
            { key: 'facility_id', header: 'Facility', render: (b) => facilitiesById[b.facility_id]?.name ?? '—' },
            {
              key: 'start_time',
              header: 'When',
              sortable: true,
              render: (b) => `${formatWeekday(b.start_time)} · ${formatTimeRange(b.start_time, b.end_time)}`,
            },
            { key: 'booked_by_name', header: 'Booked by', hideOnMobile: true },
            { key: 'status', header: 'Status', align: 'right', render: (b) => <Badge status={b.status} dot /> },
            ...(isStaff
              ? [
                  {
                    key: 'actions',
                    header: '',
                    align: 'right',
                    render: (b) => (
                      <div className="flex justify-end" onClick={(e) => e.stopPropagation()}>
                        <Dropdown
                          trigger={<IconButton icon={MoreHorizontal} label="Booking actions" size="sm" />}
                          items={[
                            {
                              label: 'Edit booking',
                              icon: Pencil,
                              onSelect: () => openEditBooking(b),
                            },
                            {
                              label: 'Confirm booking',
                              icon: CheckCircle2,
                              disabled: b.status === 'confirmed',
                              onSelect: () => runQuickAction(() => bookingActions.update(b.id, { status: 'confirmed' }), 'Unable to confirm booking.'),
                            },
                            { type: 'separator' },
                            {
                              label: 'Cancel booking',
                              icon: XCircle,
                              danger: true,
                              disabled: b.status === 'cancelled',
                              onSelect: () => runQuickAction(() => bookingActions.update(b.id, { status: 'cancelled' }), 'Unable to cancel booking.'),
                            },
                          ]}
                        />
                      </div>
                    ),
                  },
                ]
              : []),
          ]}
        />
      </Card>

      <BookingModal
        open={bookingModalOpen}
        onClose={() => setBookingModalOpen(false)}
        booking={editingBooking}
        defaultFacilityId={defaultFacilityId}
        facilities={facilities}
        sessions={sessions.data}
        bookings={bookings.data}
        events={events.data}
        onSave={handleSaveBooking}
        saving={bookingActions.saving}
      />

      <FacilityModal
        open={facilityModalOpen}
        onClose={() => setFacilityModalOpen(false)}
        facility={editingFacility}
        onSave={handleSaveFacility}
        saving={facilityActions.saving}
      />
    </div>
  )
}
