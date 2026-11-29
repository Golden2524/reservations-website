import { useEffect, useMemo, useState } from 'react'
import {
  ArrowRight, Bell, CalendarDays, Check, ChevronDown, Clock3, Compass,
  Globe2, Heart, LocateFixed, MapPin, Menu, Minus, Plus, Search, ShieldCheck, Sparkles,
  Users, Zap,
} from 'lucide-react'
import Dashboard, { type DashboardRole } from './Dashboard'
import Marketplace from './Marketplace'
import Checkout from './Checkout'
import ReservationsHub from './ReservationsHub'
import { getApiHealth, getProperties, type Property } from './api'
import AccountDialog from './AccountDialog'
import PaymentReturn from './PaymentReturn'
import MyReservations from './GuestReservationsPanel'
import HostPortal from './HostPortal'
import AdminReviewPortal from './AdminReviewPortal'
import TrustCenter from './TrustCenter'
import AccountEmailAction, { getAccountEmailAction } from './AccountEmailAction'

export type Space = { name: string; kind: string; place: string; price: number; image: string; photos?: string[]; status: string; seats: string; slug?: string; maxGuests?: number }

const spaces: Space[] = [
  { name: 'The Glasshouse', kind: 'Boutique stay', place: 'Victoria Island, Lagos', price: 84000, image: 'https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=1200&q=85', status: 'Only 2 suites left', seats: '2 guests' },
  { name: 'Sonder Social', kind: 'Creative workspace', place: 'Ikoyi, Lagos', price: 12500, image: 'https://images.unsplash.com/photo-1497366811353-6870744d04b2?auto=format&fit=crop&w=1200&q=85', status: '9 desks available', seats: '1–6 people' },
  { name: 'Axis Health', kind: 'Specialist clinic', place: 'Lekki Phase 1, Lagos', price: 18000, image: 'https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?auto=format&fit=crop&w=1200&q=85', status: 'Next slot: 10:30', seats: '45 min session' },
]

const dateValue = (offset: number) => { const day = new Date(); day.setDate(day.getDate() + offset); return day.toISOString().slice(0, 10) }
const addDays = (date: string, amount: number) => { const [year, month, day] = date.split('-').map(Number); return new Date(Date.UTC(year, month - 1, day + amount)).toISOString().slice(0, 10) }
const daysBetween = (start: string, end: string) => Math.max(1, Math.round((Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / 86_400_000))
const dateButtonLabel = (date: string) => new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`)).toUpperCase()
const liveImages: Record<string, string> = {
  'aso-view-courtyard': 'https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=1200&q=85',
  'maple-house-kuje': 'https://images.unsplash.com/photo-1600566753190-17f0baa2a6c3?auto=format&fit=crop&w=1200&q=85',
  'green-haven-lodge': 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=85',
}
const countryName = (code: string) => ({ NG: 'Nigeria', GH: 'Ghana', KE: 'Kenya', ZA: 'South Africa', RW: 'Rwanda', UG: 'Uganda', TZ: 'Tanzania', EG: 'Egypt', MA: 'Morocco', SN: 'Senegal' }[code] ?? code)
const countryFromTimeZone = () => ({ 'Africa/Lagos': 'NG', 'Africa/Accra': 'GH', 'Africa/Nairobi': 'KE', 'Africa/Johannesburg': 'ZA', 'Africa/Kigali': 'RW', 'Africa/Kampala': 'UG', 'Africa/Dar_es_Salaam': 'TZ', 'Africa/Cairo': 'EG', 'Africa/Casablanca': 'MA', 'Africa/Dakar': 'SN' }[Intl.DateTimeFormat().resolvedOptions().timeZone] ?? 'NG')
const asLiveSpace = (property: Property): Space => { const photos = property.photo_urls?.length ? property.photo_urls : [liveImages[property.slug] ?? spaces[0].image]; const reviews = Number(property.review_count) || 0; const rating = Number(property.average_rating) || 0; return { name: property.name, kind: 'Accommodation', place: `${property.area}, ${property.city}, ${countryName(property.country_code)}`, price: property.from_nightly_rate_naira, image: photos[0], photos, status: reviews ? `${rating.toFixed(1)} ★ · ${reviews} verified review${reviews === 1 ? '' : 's'}` : 'New on ReserveFlow', seats: `Up to ${property.maximum_guests} guests`, slug: property.slug, maxGuests: property.maximum_guests } }

export default function App() {
  const [guests, setGuests] = useState(2)
  const [selectedSpace, setSelectedSpace] = useState<Space | null>(null)
  const [saved, setSaved] = useState<string[]>([])
  const [menuOpen, setMenuOpen] = useState(false)
  const [activeRole, setActiveRole] = useState<DashboardRole>('guest')
  const [notice, setNotice] = useState('')
  const [apiStatus, setApiStatus] = useState<'checking' | 'live' | 'offline'>('checking')
  const [liveSpaces, setLiveSpaces] = useState<Space[]>([])
  const [catalogueState, setCatalogueState] = useState<'loading' | 'ready' | 'unavailable'>('loading')
  const [locationQuery, setLocationQuery] = useState('Kuje')
  const [activeLocation, setActiveLocation] = useState('Kuje')
  const [countryCode, setCountryCode] = useState(countryFromTimeZone)
  const [nearbyLocation, setNearbyLocation] = useState<{ latitude: number; longitude: number } | null>(null)
  const [checkInQuery, setCheckInQuery] = useState(() => dateValue(2))
  const [checkOutQuery, setCheckOutQuery] = useState(() => dateValue(4))
  const [activeCheckIn, setActiveCheckIn] = useState(() => dateValue(2))
  const [activeCheckOut, setActiveCheckOut] = useState(() => dateValue(4))
  const [accountOpen, setAccountOpen] = useState(false)
  const [accountMode, setAccountMode] = useState<'login' | 'register'>('register')
  const [reservationsOpen, setReservationsOpen] = useState(false)
  const [hostPortalOpen, setHostPortalOpen] = useState(false)
  const [adminPortalOpen, setAdminPortalOpen] = useState(false)
  const [trustOpen, setTrustOpen] = useState(false)
  const [emailAction, setEmailAction] = useState(() => getAccountEmailAction())
  const [account, setAccount] = useState<{ accessToken: string; user: { firstName: string; lastName: string; email: string; role: string } } | null>(() => {
    try { return JSON.parse(sessionStorage.getItem('reserveflow.account') ?? 'null') } catch { return null }
  })
  const dateStrip = useMemo(() => Array.from({ length: 5 }, (_, index) => addDays(activeCheckIn, index)), [activeCheckIn])
  const availabilitySummary = catalogueState === 'loading'
    ? 'Checking availability'
    : catalogueState === 'ready'
      ? `${liveSpaces.length} matching ${liveSpaces.length === 1 ? 'stay' : 'stays'}`
      : 'Availability temporarily unavailable'

  useEffect(() => {
    if (!notice) return
    const timeout = window.setTimeout(() => setNotice(''), 6500)
    return () => window.clearTimeout(timeout)
  }, [notice])

  useEffect(() => {
    let active = true
    getApiHealth()
      .then(() => active && setApiStatus('live'))
      .catch(() => active && setApiStatus('offline'))
    return () => { active = false }
  }, [])

  useEffect(() => {
    let active = true
    getProperties(guests, nearbyLocation ? undefined : activeLocation, nearbyLocation ? undefined : countryCode, activeCheckIn, activeCheckOut, nearbyLocation ?? undefined)
      .then((result) => { if (active) { setLiveSpaces(result.data.map(asLiveSpace)); setCatalogueState('ready') } })
      .catch(() => active && setCatalogueState('unavailable'))
    return () => { active = false }
  }, [guests, activeLocation, countryCode, activeCheckIn, activeCheckOut, nearbyLocation])

  const toggleSaved = (name: string) => setSaved((items) => items.includes(name) ? items.filter((item) => item !== name) : [...items, name])
  const signOut = () => {
    sessionStorage.removeItem('reserveflow.account')
    setAccount(null); setReservationsOpen(false); setHostPortalOpen(false); setAdminPortalOpen(false)
    setNotice('You have been signed out securely.')
  }
  const searchCatalogue = () => {
    if (checkInQuery >= checkOutQuery) { setNotice('Choose a check-out date after your check-in date.'); return }
    setNearbyLocation(null); setActiveLocation(locationQuery); setActiveCheckIn(checkInQuery); setActiveCheckOut(checkOutQuery)
    document.getElementById('explore')?.scrollIntoView({ behavior: 'smooth' })
  }
  const selectCatalogueDate = (checkIn: string) => {
    const checkOut = addDays(checkIn, daysBetween(activeCheckIn, activeCheckOut))
    setCheckInQuery(checkIn); setCheckOutQuery(checkOut)
    setActiveCheckIn(checkIn); setActiveCheckOut(checkOut)
  }
  const shiftCatalogueDates = (amount: number) => {
    const nextCheckIn = addDays(activeCheckIn, amount)
    if (nextCheckIn < dateValue(1)) return
    selectCatalogueDate(nextCheckIn)
  }
  const findNearby = () => {
    if (!navigator.geolocation) { setNotice('This browser does not support location access. Search by city or area instead.'); return }
    navigator.geolocation.getCurrentPosition((position) => {
      setNearbyLocation({ latitude: position.coords.latitude, longitude: position.coords.longitude })
      setActiveCheckIn(checkInQuery); setActiveCheckOut(checkOutQuery)
      document.getElementById('explore')?.scrollIntoView({ behavior: 'smooth' })
    }, () => setNotice('We could not access your location. Allow location permission or search by city or area.'), { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 })
  }

  return (
    <main>
      <nav className="nav shell">
        <a className="brand" href="#top" aria-label="ReserveFlow home"><span className="brand-mark"><i /><i /><i /></span>reserveflow<span className="dot">.</span></a>
        <div className={menuOpen ? 'nav-links open' : 'nav-links'}>
          <a href="#explore" onClick={() => setMenuOpen(false)}>Explore</a><a href="#partners" onClick={() => { setMenuOpen(false); if (account) setHostPortalOpen(true); else { setAccountMode('register'); setAccountOpen(true); setNotice('Create a guest account first, then return here to apply as a host.') } }}>For partners</a>{account?.user.role === 'ADMIN' && <button className="nav-admin-link" onClick={() => { setMenuOpen(false); setAdminPortalOpen(true) }}>Owner review</button>}<a href="#how" onClick={() => setMenuOpen(false)}>How it works</a>
        </div>
        <div className="nav-actions"><span className={`api-status ${apiStatus}`} title={apiStatus === 'live' ? 'Secure booking service connected' : apiStatus === 'offline' ? 'Booking service temporarily unavailable' : 'Checking booking service'}><i />{apiStatus === 'live' ? 'Booking live' : apiStatus === 'offline' ? 'Service offline' : 'Connecting'}</span><button className="icon-button" aria-label="Show notifications" onClick={() => setNotice('You’re all caught up — no new reservation updates.')}><Bell size={18} /></button><button className="avatar" aria-label={account ? 'Open your reservations and account options' : 'Create or sign in to your account'} onClick={() => { if (account) setReservationsOpen(true); else { setAccountMode('register'); setAccountOpen(true) } }}>{account ? `${account.user.firstName?.[0] ?? 'G'}${account.user.lastName?.[0] ?? ''}`.toUpperCase() : 'AM'}</button><button className="menu-button" aria-label="Toggle navigation menu" aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}><Menu size={22} /></button></div>
      </nav>

      <section id="top" className="hero shell">
        <div className="eyebrow"><span /> ACCOMMODATION, CLEARLY BOOKED</div>
        <h1>Find a stay.<br /><em>Book with clarity.</em></h1>
        <p className="hero-copy">Browse reviewed accommodation, check live availability, and keep every reservation in one secure place.</p>
        <div className="booking-bar">
          <label className="booking-field location-search"><MapPin size={19} /><span><small>Where</small><input aria-label="Search by city or area" value={locationQuery} onChange={(event) => setLocationQuery(event.target.value)} placeholder="City or area" /></span></label>
          <label className="booking-field country-search"><Globe2 size={18}/><span><small>Country</small><select aria-label="Choose country" value={countryCode} onChange={(event) => { setCountryCode(event.target.value); setNearbyLocation(null) }}><option value="NG">Nigeria</option><option value="GH">Ghana</option><option value="KE">Kenya</option><option value="ZA">South Africa</option><option value="RW">Rwanda</option><option value="UG">Uganda</option><option value="TZ">Tanzania</option><option value="EG">Egypt</option><option value="MA">Morocco</option><option value="SN">Senegal</option></select></span></label>
          <label className="booking-field stay-search"><CalendarDays size={19} /><span><small>Check in</small><input aria-label="Check-in date" type="date" min={dateValue(1)} value={checkInQuery} onChange={(event) => setCheckInQuery(event.target.value)} /></span><span><small>Check out</small><input aria-label="Check-out date" type="date" min={checkInQuery} value={checkOutQuery} onChange={(event) => setCheckOutQuery(event.target.value)} /></span></label>
          <div className="booking-field"><Users size={19} /><div><small>Guests</small><strong>{guests} guest{guests > 1 ? 's' : ''}</strong></div><span className="guest-stepper"><button onClick={() => setGuests(Math.max(1, guests - 1))}><Minus size={12}/></button><button onClick={() => setGuests(guests + 1)}><Plus size={12}/></button></span></div>
          <button className="nearby-button" onClick={findNearby} title="Use your device location"><LocateFixed size={17}/><span>Near me</span></button><button className="search-button" onClick={searchCatalogue}><Search size={20} /> <span>Search stays</span></button>
        </div>
        <div className="hero-meta"><span><ShieldCheck size={16}/> Reviewed hosts and listings</span><span><Zap size={16}/> Live availability checks</span><span><Heart size={16}/> Booking records in one place</span></div>
        <div className="hero-visual">
          <div className="hero-photo"><img src="https://images.unsplash.com/photo-1613490493576-7fde63acd811?auto=format&fit=crop&w=1800&q=85" alt="Modern home with a pool" /><div className="photo-tint" /></div>
          <div className="floating-card score-card"><span className="mini-icon"><Sparkles size={15}/></span><div><small>Guest favourite</small><strong>4.98 <span>★</span></strong></div></div>
          <div className="floating-card availability-card"><span className="live-dot"/><div><small>Live availability</small><strong>{availabilitySummary}</strong></div></div>
          <div className="location-chip"><MapPin size={15}/> {nearbyLocation ? 'Verified stays near you' : activeLocation ? `${activeLocation}, ${countryName(countryCode)}` : `Explore ${countryName(countryCode)}`}</div>
        </div>
      </section>

      <section className="trust-band"><div className="shell trust-inner"><p>Built for clear decisions and dependable reservations.</p><div><strong>12K<span>+</span></strong><small>guest accounts</small></div><div><strong>480<span>+</span></strong><small>listed spaces</small></div><div><strong>98<span>%</span></strong><small>repeat interest</small></div></div></section>

      <section id="explore" className="explore shell">
        <div className="section-heading"><div><p className="kicker">LIVE CATALOGUE{nearbyLocation ? ' · NEAR YOU' : activeLocation ? ` · ${activeLocation.toUpperCase()}` : ''}</p><h2>Available <em>for your stay.</em></h2><small className="catalogue-dates">Available for {activeCheckIn} to {activeCheckOut} · {guests} guest{guests > 1 ? 's' : ''}</small></div><a href="#top" onClick={() => document.getElementById('top')?.scrollIntoView({ behavior: 'smooth' })}>Change search <ArrowRight size={18}/></a></div>
        <div className="date-strip" aria-label="Choose a check-in date"><button className="date-arrow" onClick={() => shiftCatalogueDates(-1)} disabled={addDays(activeCheckIn, -1) < dateValue(1)} aria-label="Show earlier check-in dates">‹</button>{dateStrip.map((date) => <button key={date} onClick={() => selectCatalogueDate(date)} className={date === activeCheckIn ? 'date active' : 'date'} aria-label={`Search stays from ${date}`}>{dateButtonLabel(date)}</button>)}<button className="date-arrow" onClick={() => shiftCatalogueDates(1)} aria-label="Show later check-in dates">›</button></div>
        <div className="space-grid">
          {(catalogueState === 'ready' ? liveSpaces : spaces).map((space) => <article className="space-card" key={space.name}>
            <div className="space-image"><img src={space.image} alt={space.name} /><span className="pill">{space.kind}</span><button aria-label={`${saved.includes(space.name) ? 'Remove' : 'Save'} ${space.name}`} className={saved.includes(space.name) ? 'save saved' : 'save'} onClick={() => { toggleSaved(space.name); setNotice(saved.includes(space.name) ? `${space.name} removed from saved spaces.` : `${space.name} saved for later.`) }}><Heart size={18} fill={saved.includes(space.name) ? 'currentColor' : 'none'} /></button><div className="image-status"><span className="live-dot"/>{space.status}</div></div>
            <div className="space-info"><p>{space.place}</p><h3>{space.name}</h3><div className="space-bottom"><span><strong>₦{space.price.toLocaleString()}</strong> <small>/ {space.slug ? 'night' : 'session'}</small></span><button onClick={() => space.slug ? setSelectedSpace(space) : setNotice(catalogueState === 'unavailable' ? 'Live catalogue is temporarily unavailable. Please try again shortly.' : 'This showcase card is not connected to checkout. Choose a live Kuje listing.')}>{space.slug ? <>Book now <ArrowRight size={16}/></> : 'Showcase only'}</button></div></div>
          </article>)}
        </div>
        {catalogueState === 'ready' && liveSpaces.length === 0 && <div className="catalogue-empty"><MapPin size={19}/><div><strong>No verified accommodation is live {nearbyLocation ? 'within 35 km of your location' : `in ${activeLocation || 'this location'}`} yet.</strong><p>{nearbyLocation ? 'Try a wider city or area search while nearby partners add their exact map location.' : 'Try another city or area, or return soon as local partners are approved.'}</p></div></div>}
      </section>

      <Marketplace onReserve={() => setNotice('The marketplace cards are design showcases. Use a live Kuje listing above to test the reservation flow.')} />

      <ReservationsHub />

      <section id="how" className="how"><div className="shell how-inner"><div className="how-copy"><p className="kicker">HOW RESERVEFLOW WORKS</p><h2>Search.<br /><em>Reserve. Arrive.</em></h2><p>Availability, booking status, and support stay connected from search to checkout.</p><a href="#explore" className="text-link">Browse available stays <ArrowRight size={18}/></a></div><div className="steps"><div><span>01</span><h3>Choose a stay</h3><p>Review location, photos, pricing, capacity, and available dates before you book.</p></div><div><span>02</span><h3>Reserve securely</h3><p>Your dates are held while payment is verified and your booking status updates.</p></div><div><span>03</span><h3>Manage your booking</h3><p>Access your reservation, timeline, support reference, and stay details from your account.</p></div></div></div></section>

      <section id="partners" className="partner shell"><div className="partner-art"><img src="https://images.unsplash.com/photo-1556761175-b413da4baf72?auto=format&fit=crop&w=1000&q=85" alt="Accommodation operators reviewing bookings" /><div className="partner-tag"><Compass size={18}/><span>One workspace.<br/><strong>Clear operations.</strong></span></div></div><div className="partner-copy"><p className="kicker">FOR ACCOMMODATION HOSTS</p><h2>Run your listings<br /><em>with control.</em></h2><p>Manage property details, availability, guest arrivals, and booking activity from one reviewed workspace.</p><button className="dark-button" onClick={() => { if (account) setHostPortalOpen(true); else { setAccountMode('register'); setAccountOpen(true); setNotice('Create a guest account first, then return here to apply as a host.') } }}>{account?.user.role === 'HOST' ? 'Open host studio' : 'Apply to host'} <ArrowRight size={18}/></button></div></section>

      <section id="platform" className="platform"><div className="shell"><div className="platform-heading"><div><p className="kicker">RESERVATION OPERATIONS</p><h2>One platform.<br/><em>Clear responsibilities.</em></h2></div><p>Guests, hosts, and owners each see the information and actions relevant to their role.</p></div><div className="role-tabs" role="tablist" aria-label="Dashboard demo roles">{([['guest', 'Guest'], ['partner', 'Partner'], ['admin', 'Admin']] as const).map(([value, label]) => <button key={value} className={activeRole === value ? 'active' : ''} onClick={() => setActiveRole(value)} role="tab" aria-selected={activeRole === value}>{label}</button>)}</div><Dashboard role={activeRole} /></div></section>

      <footer><div className="shell footer-inner"><a className="brand" href="#top"><span className="brand-mark"><i /><i /><i /></span>reserveflow<span className="dot">.</span></a><p>Accommodation booking, handled clearly.</p><button className="footer-trust" onClick={() => setTrustOpen(true)}>Trust & support</button><span>© 2026 ReserveFlow</span></div></footer>

      {notice && <div className="app-notice" role="status"><Check size={15}/>{notice}<button aria-label="Dismiss notification" onClick={() => setNotice('')}>×</button></div>}
      {accountOpen && <AccountDialog initialMode={accountMode} onClose={() => setAccountOpen(false)} onAuthenticated={(nextAccount) => { setAccount(nextAccount); setAccountOpen(false); setNotice(`Welcome, ${nextAccount.user.firstName}. Your guest account is ready. Check your email to verify your address.`) }} />}
      {reservationsOpen && account && <MyReservations account={account} onClose={() => setReservationsOpen(false)} onSignOut={signOut} />}
      {hostPortalOpen && account && <HostPortal account={account} onClose={() => setHostPortalOpen(false)} onAccountChanged={() => { setHostPortalOpen(false); setAccountMode('login'); setAccountOpen(true) }} />}
      {adminPortalOpen && account?.user.role === 'ADMIN' && <AdminReviewPortal account={account} onClose={() => setAdminPortalOpen(false)} />}
      {trustOpen && <TrustCenter onClose={() => setTrustOpen(false)} />}
      {emailAction && <AccountEmailAction action={emailAction} onClose={() => { window.history.replaceState({}, '', window.location.pathname); setEmailAction(null) }} />}
      <PaymentReturn account={account} onSignInRequired={() => { setAccountMode('login'); setAccountOpen(true) }} onClose={() => { window.history.replaceState({}, '', window.location.pathname); setNotice('Payment status check closed. You can view your reservation from your account shortly.') }} />
      {selectedSpace && <Checkout space={selectedSpace} initialGuests={guests} initialCheckIn={activeCheckIn} initialCheckOut={activeCheckOut} account={account} onClose={() => setSelectedSpace(null)} onRequireAccount={() => { setSelectedSpace(null); setAccountOpen(true); setNotice('Create or sign in to a guest account, then choose your stay again.') }} />}
    </main>
  )
}
