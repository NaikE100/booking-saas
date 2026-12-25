'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CalendarDays, Check, Clock3, LoaderCircle, LockKeyhole } from 'lucide-react';
import type { Listing } from '@/lib/domain';
import { formatRand } from '@/lib/domain';

interface BookingPanelProps {
  service: Listing;
  hasCustomerAccount: boolean;
}

export default function BookingPanel({ service, hasCustomerAccount }: BookingPanelProps) {
  const router = useRouter();
  const requestNumber = useRef(0);
  const [date, setDate] = useState('');
  const [slots, setSlots] = useState<string[]>([]);
  const [selectedTime, setSelectedTime] = useState('');
  const [notes, setNotes] = useState('');
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [saved, setSaved] = useState(false);

  async function changeDate(nextDate: string) {
    setDate(nextDate);
    setSlots([]);
    setSelectedTime('');
    setMessage('');
    const request = ++requestNumber.current;
    if (!nextDate) {
      setLoadingSlots(false);
      return;
    }
    setLoadingSlots(true);
    try {
      const response = await fetch(`/api/availability?service=${encodeURIComponent(service.serviceSlug)}&date=${encodeURIComponent(nextDate)}`, { cache: 'no-store' });
      const result = await response.json() as { slots?: string[]; error?: string };
      if (!response.ok) throw new Error(result.error || 'Availability could not be loaded.');
      if (request === requestNumber.current) setSlots(Array.isArray(result.slots) ? result.slots : []);
    } catch (cause) {
      if (request === requestNumber.current) setMessage(cause instanceof Error ? cause.message : 'Availability could not be loaded. Please try again.');
    } finally {
      if (request === requestNumber.current) setLoadingSlots(false);
    }
  }

  async function book() {
    if (!hasCustomerAccount) {
      const returnTo = `/book/${service.serviceSlug}`;
      router.push(`/signin?role=customer&returnTo=${encodeURIComponent(returnTo)}`);
      return;
    }
    if (!date || !selectedTime) {
      setMessage('Choose a date and an available time first.');
      return;
    }
    setSaving(true);
    setMessage('');
    try {
      const response = await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ serviceSlug: service.serviceSlug, date, time: selectedTime, notes }),
      });
      const result = await response.json() as { error?: string };
      if (response.status === 401) {
        const returnTo = `/book/${service.serviceSlug}`;
        router.push(`/signin?role=customer&returnTo=${encodeURIComponent(returnTo)}`);
        return;
      }
      if (!response.ok) throw new Error(result.error || 'We could not save this booking. Please try again.');
      setSaved(true);
      window.setTimeout(() => router.push('/account/bookings?created=1'), 800);
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : 'We could not save this booking. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="booking-panel" aria-labelledby="booking-panel-title">
      <div className="booking-panel__price"><div><span className="eyebrow">Your appointment</span><strong>{formatRand(service.servicePrice)}</strong></div><span className="booking-panel__duration"><Clock3 size={15} aria-hidden="true" />{service.durationMins} min</span></div>
      <h2 id="booking-panel-title">Choose a time that works</h2>
      <label className="field-label" htmlFor="booking-date">Appointment date</label>
      <div className="input-with-icon"><CalendarDays size={17} aria-hidden="true" /><input id="booking-date" type="date" value={date} onChange={(event) => void changeDate(event.target.value)} /></div>
      {date ? <div className="slot-picker" aria-live="polite">
        <div className="slot-picker__heading"><span>Available times</span><span>{loadingSlots ? 'Checking…' : `${slots.length} times`}</span></div>
        {loadingSlots ? <div className="slot-loading"><LoaderCircle size={18} className="spin" aria-label="Checking availability" /></div> : slots.length ? <div className="slot-grid">{slots.map((slot) => <button type="button" aria-pressed={selectedTime === slot} className={`slot-button${selectedTime === slot ? ' slot-button--selected' : ''}`} key={slot} onClick={() => setSelectedTime(slot)}>{slot}</button>)}</div> : <p className="slot-empty">{message || 'No openings on this date. Try another day.'}</p>}
      </div> : <p className="booking-panel__hint">Pick a date to see this provider’s real available times.</p>}
      <label className="field-label" htmlFor="booking-notes">A note for your provider <span>(optional)</span></label>
      <textarea id="booking-notes" rows={3} maxLength={500} placeholder="Anything you’d like them to know?" value={notes} onChange={(event) => setNotes(event.target.value)} />
      {message && (loadingSlots || slots.length > 0) ? <p className="form-error" role="alert">{message}</p> : null}
      {saved ? <p className="form-success"><Check size={16} aria-hidden="true" />Your appointment is confirmed. Taking you to your bookings…</p> : null}
      <button className="button button--primary button--wide booking-submit" type="button" disabled={saving || loadingSlots || saved || (hasCustomerAccount && (!date || !selectedTime))} onClick={book}>
        {saving ? <LoaderCircle size={18} className="spin" aria-hidden="true" /> : hasCustomerAccount ? <Check size={17} aria-hidden="true" /> : <LockKeyhole size={16} aria-hidden="true" />}
        {saving ? 'Saving your appointment…' : hasCustomerAccount ? 'Confirm booking' : 'Sign in to book'}
      </button>
      <p className="booking-panel__secure">{hasCustomerAccount ? 'A confirmation will appear in your account.' : 'A Tend account is needed to confirm a booking.'}</p>
    </section>
  );
}
