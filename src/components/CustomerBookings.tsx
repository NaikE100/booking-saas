'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Bell, CalendarClock, CalendarDays, Check, Clock3, LoaderCircle } from 'lucide-react';
import type { BookingRecord } from '@/lib/domain';
import { formatRand } from '@/lib/domain';

interface CustomerNotification {
  id: string;
  title: string;
  message: string;
  createdAt: string;
  readAt: string | null;
}

function appointmentLabel(value: string) {
  const [date, time] = value.split(' ');
  if (!date) return value;
  const dateValue = new Date(`${date}T12:00:00Z`);
  const niceDate = new Intl.DateTimeFormat('en-ZA', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(dateValue);
  return `${niceDate} · ${time?.slice(0, 5) || ''}`;
}

export default function CustomerBookings() {
  const requestNumber = useRef(0);
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [notifications, setNotifications] = useState<CustomerNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [availabilityLoading, setAvailabilityLoading] = useState(false);
  const [problem, setProblem] = useState('');
  const [busyId, setBusyId] = useState('');
  const [rescheduleId, setRescheduleId] = useState('');
  const [date, setDate] = useState('');
  const [slots, setSlots] = useState<string[]>([]);
  const [selectedTime, setSelectedTime] = useState('');

  const refresh = useCallback(async () => {
    const [bookingResponse, notificationResponse] = await Promise.all([
      fetch('/api/bookings', { cache: 'no-store' }),
      fetch('/api/notifications', { cache: 'no-store' }),
    ]);
    const bookingPayload = await bookingResponse.json() as { bookings?: BookingRecord[]; error?: string };
    const notificationPayload = await notificationResponse.json() as { notifications?: CustomerNotification[] };
    if (!bookingResponse.ok) throw new Error(bookingPayload.error || 'Your bookings could not be loaded.');
    setBookings(Array.isArray(bookingPayload.bookings) ? bookingPayload.bookings : []);
    setNotifications(Array.isArray(notificationPayload.notifications) ? notificationPayload.notifications : []);
    setProblem('');
  }, []);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try { await refresh(); }
      catch (cause) { if (active) setProblem(cause instanceof Error ? cause.message : 'Your bookings could not be loaded.'); }
      finally { if (active) setLoading(false); }
    };
    void load();
    return () => { active = false; };
  }, [refresh]);

  async function changeRescheduleDate(bookingId: string, nextDate: string) {
    setDate(nextDate);
    setSlots([]);
    setSelectedTime('');
    const request = ++requestNumber.current;
    const booking = bookings.find((item) => item.id === bookingId);
    if (!booking || !nextDate) {
      setAvailabilityLoading(false);
      return;
    }
    setAvailabilityLoading(true);
    try {
      const response = await fetch(`/api/availability?service=${encodeURIComponent(booking.serviceSlug)}&date=${encodeURIComponent(nextDate)}`, { cache: 'no-store' });
      const result = await response.json() as { slots?: string[]; error?: string };
      if (!response.ok) throw new Error(result.error || 'Availability could not be loaded.');
      if (request === requestNumber.current) setSlots(Array.isArray(result.slots) ? result.slots : []);
    } catch (cause) {
      if (request === requestNumber.current) setProblem(cause instanceof Error ? cause.message : 'Availability could not be loaded.');
    } finally {
      if (request === requestNumber.current) setAvailabilityLoading(false);
    }
  }

  function toggleReschedule(bookingId: string) {
    requestNumber.current += 1;
    setRescheduleId((current) => current === bookingId ? '' : bookingId);
    setDate('');
    setSlots([]);
    setSelectedTime('');
    setAvailabilityLoading(false);
  }

  async function updateBooking(id: string, action: 'cancel' | 'reschedule', values?: { date: string; time: string }) {
    setBusyId(id);
    setProblem('');
    try {
      const response = await fetch(`/api/bookings/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, ...values }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error || 'The booking could not be updated.');
      setRescheduleId('');
      setDate('');
      setSlots([]);
      await refresh();
    } catch (cause) {
      setProblem(cause instanceof Error ? cause.message : 'The booking could not be updated.');
    } finally {
      setBusyId('');
    }
  }

  async function markAllRead() {
    const response = await fetch('/api/notifications', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ all: true }) });
    if (!response.ok) return;
    setNotifications((items) => items.map((item) => ({ ...item, readAt: item.readAt || new Date().toISOString() })));
  }

  const activeBookings = bookings.filter((booking) => ['pending', 'confirmed'].includes(booking.status));
  const pastBookings = bookings.filter((booking) => !['pending', 'confirmed'].includes(booking.status));
  const unreadCount = notifications.filter((notification) => !notification.readAt).length;

  return (
    <div className="account-workspace">
      {problem ? <div className="inline-alert" role="alert">{problem}</div> : null}
      <section className="account-section">
        <div className="section-heading"><div><p className="eyebrow">Make room for yourself</p><h2>Upcoming appointments</h2></div><span className="subtle-count">{activeBookings.length} booked</span></div>
        {loading ? <div className="loading-card"><LoaderCircle className="spin" size={18} aria-hidden="true" />Loading your appointments…</div> : activeBookings.length ? (
          <div className="appointment-list">{activeBookings.map((booking) => (
            <article className="appointment-card" key={booking.id}>
              <div className="appointment-card__date"><CalendarDays size={18} aria-hidden="true" /><strong>{appointmentLabel(booking.appointmentAt)}</strong><small>Provider local time</small></div>
              <div className="appointment-card__main"><h3>{booking.serviceTitle}</h3><Link href={`/providers/${booking.providerSlug}`} className="appointment-card__provider">{booking.providerName}</Link><div className="appointment-card__meta"><span><Clock3 size={14} aria-hidden="true" />{booking.durationMins} min</span><span>{formatRand(booking.priceZar)}</span><span className={`status-pill status-pill--${booking.status}`}>{booking.status}</span></div></div>
              <div className="appointment-card__actions">
                <button className="button button--quiet button--small" type="button" onClick={() => toggleReschedule(booking.id)}>{rescheduleId === booking.id ? 'Close' : 'Reschedule'}</button>
                <button className="text-button text-button--danger" type="button" disabled={busyId === booking.id} onClick={() => { if (window.confirm('Cancel this appointment?')) void updateBooking(booking.id, 'cancel'); }}>{busyId === booking.id ? 'Updating…' : 'Cancel'}</button>
              </div>
              {rescheduleId === booking.id ? <div className="reschedule-box">
                <label className="field-label" htmlFor={`reschedule-date-${booking.id}`}>Choose a new date</label>
                <input id={`reschedule-date-${booking.id}`} type="date" value={date} onChange={(event) => void changeRescheduleDate(booking.id, event.target.value)} />
                {date ? availabilityLoading ? <div className="loading-card"><LoaderCircle className="spin" size={16} aria-hidden="true" />Checking this provider’s openings…</div> : <div className="slot-grid slot-grid--reschedule">{slots.length ? slots.map((slot) => <button type="button" className={`slot-button${selectedTime === slot ? ' slot-button--selected' : ''}`} aria-pressed={selectedTime === slot} key={slot} onClick={() => setSelectedTime(slot)}>{slot}</button>) : <span className="slot-empty">No openings on this date.</span>}</div> : <p className="booking-panel__hint">Available times will appear after you choose a date.</p>}
                <button className="button button--primary button--small" type="button" disabled={!selectedTime || busyId === booking.id || availabilityLoading} onClick={() => void updateBooking(booking.id, 'reschedule', { date, time: selectedTime })}><CalendarClock size={15} aria-hidden="true" />Save new time</button>
              </div> : null}
            </article>
          ))}</div>
        ) : <div className="empty-results"><div className="empty-results__icon"><CalendarDays size={23} aria-hidden="true" /></div><h3>Your next appointment starts here.</h3><p>Browse independent local providers and book a time that works for you.</p><Link className="button button--primary" href="/category/all">Explore services</Link></div>}
      </section>

      <section className="account-section account-notifications">
        <div className="section-heading"><div><p className="eyebrow">A note when you need it</p><h2>Your updates</h2></div>{unreadCount ? <button className="text-button" type="button" onClick={markAllRead}>Mark all read</button> : null}</div>
        {notifications.length ? <div className="notification-list">{notifications.map((item) => <article className={`notification-item${item.readAt ? '' : ' notification-item--unread'}`} key={item.id}><span className="notification-item__icon"><Bell size={16} aria-hidden="true" /></span><div><h3>{item.title}</h3><p>{item.message}</p><small>{item.createdAt}</small></div>{!item.readAt ? <span className="notification-item__dot" aria-label="Unread" /> : <Check size={15} aria-label="Read" />}</article>)}</div> : <div className="quiet-empty"><Bell size={15} aria-hidden="true" /> No new updates just yet.</div>}
      </section>

      {pastBookings.length ? <section className="account-section"><div className="section-heading"><div><p className="eyebrow">Your little history</p><h2>Past & cancelled</h2></div></div><div className="past-booking-list">{pastBookings.map((booking) => <article key={booking.id}><div><strong>{booking.serviceTitle}</strong><span>{booking.providerName} · {appointmentLabel(booking.appointmentAt)}</span></div><span className={`status-pill status-pill--${booking.status}`}>{booking.status}</span></article>)}</div></section> : null}
    </div>
  );
}
