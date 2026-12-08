import { useState } from 'react'
import { ArrowRight, CalendarDays, Check, ChevronRight, Clock3, MapPin, MoreHorizontal, ShieldCheck, UserRound } from 'lucide-react'
import './ReservationsHub.css'

type Status = 'Confirmed' | 'Pending' | 'Checked in' | 'Completed' | 'Cancelled'
type Reservation = { key: string; space: string; date: string; status: Status; image: string }
const reservations: Reservation[] = [
  { key: 'glasshouse', space: 'The Glasshouse', date: 'Future stay · 2 nights', status: 'Confirmed', image: 'https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=280&q=75' },
  { key: 'sonder', space: 'Sonder Social', date: 'Future session · time to confirm', status: 'Pending', image: 'https://images.unsplash.com/photo-1497366811353-6870744d04b2?auto=format&fit=crop&w=280&q=75' },
  { key: 'axis', space: 'Axis Health', date: 'Future appointment · time to confirm', status: 'Checked in', image: 'https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?auto=format&fit=crop&w=280&q=75' },
]
const states: Status[] = ['Pending', 'Confirmed', 'Checked in', 'Completed']

export default function ReservationsHub() {
  const [selected, setSelected] = useState(reservations[0])
  const [filter, setFilter] = useState<Status | 'All'>('All')
  const [list, setList] = useState(reservations)
  const filtered = filter === 'All' ? list : list.filter((item) => item.status === filter)
  const activeIndex = states.indexOf(selected.status)
  return <section className="reservations-section"><div className="shell"><div className="reservations-heading"><div><p className="kicker">RESERVATION OVERVIEW</p><h2>Every booking,<br/><em>clearly tracked.</em></h2></div><p>A privacy-conscious view of the reservation statuses guests, hosts, and operations teams manage.</p></div><div className="reservation-console"><div className="console-list"><div className="console-list-head"><div><strong>Booking statuses</strong><span>{list.length} examples</span></div><button><CalendarDays size={15}/> Calendar</button></div><div className="status-filter">{(['All', 'Confirmed', 'Pending', 'Checked in'] as const).map((status) => <button key={status} className={filter === status ? 'active' : ''} onClick={() => setFilter(status)}>{status}</button>)}</div><div className="reservations-list">{filtered.map((reservation) => <button className={selected.key === reservation.key ? 'reservation-item active' : 'reservation-item'} onClick={() => setSelected(reservation)} key={reservation.key}><img src={reservation.image} alt=""/><span><b>{reservation.space}</b><small>{reservation.date}</small><em className={`status ${reservation.status.toLowerCase().replace(' ', '-')}`}>{reservation.status}</em></span><ChevronRight size={16}/></button>)}{filtered.length === 0 && <p className="no-reservations">No matching reservation statuses.</p>}</div></div><div className="reservation-detail"><header><div><small>BOOKING STATUS</small><h3>{selected.space}</h3></div><button aria-label="More booking options"><MoreHorizontal size={19}/></button></header><div className="detail-guest"><img src={selected.image} alt=""/><div><span className="guest-initials">G</span><div><b>Guest details protected</b><small>Visible only to authorised users</small></div></div><strong>Private booking</strong></div><div className="state-track">{states.map((state, index) => <div className={index <= activeIndex ? 'reached' : ''} key={state}><span>{index < activeIndex ? <Check size={12}/> : index + 1}</span><b>{state}</b>{index < states.length - 1 && <i/>}</div>)}</div><div className="detail-meta"><span><CalendarDays size={16}/><div><small>WHEN</small><b>{selected.date}</b></div></span><span><MapPin size={16}/><div><small>WHERE</small><b>Listing location</b></div></span><span><UserRound size={16}/><div><small>GUESTS</small><b>Confirmed privately</b></div></span></div><div className="detail-actions"><div><ShieldCheck size={17}/><p><b>Payment verified before confirmation</b><small>Live booking records are available only in the account workspace.</small></p></div><button className="complete" disabled><Check size={16}/> Status managed securely</button></div></div></div></div></section>
}
