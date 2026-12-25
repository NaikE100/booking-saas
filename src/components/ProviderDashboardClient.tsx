'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowUpRight, Bell, BriefcaseBusiness, CalendarDays, Check, Clock3, ImagePlus, LoaderCircle, Plus, Save, Store, Upload, X } from 'lucide-react';
import ProviderInsights from '@/components/ProviderInsights';
import type { AvailabilityDay, Category, ProviderAnalytics, ProviderScheduleItem } from '@/lib/domain';
import { formatRand, WEEKDAYS } from '@/lib/domain';

interface ProviderProfile {
  id: string;
  slug: string;
  businessName: string;
  categorySlug: string;
  description: string;
  location: string;
  city: string;
  timezone: string;
  contactPhone: string;
  imageUrl: string | null;
  categoryName?: string;
}
interface ProviderService {
  id: string;
  slug: string;
  title: string;
  description: string;
  priceZar: number;
  durationMins: number;
  imageUrl: string | null;
  isActive: boolean | number;
}
interface Notice { id: string; title: string; message: string; createdAt: string; readAt: string | null }
interface ProviderBooking {
  id: string;
  serviceTitle: string;
  customerName: string;
  customerEmail: string | null;
  appointmentAt: string;
  durationMins: number;
  priceZar: number;
  status: 'pending' | 'confirmed' | 'completed' | 'cancelled';
  notes: string;
}
interface DashboardData {
  profile: ProviderProfile | null;
  services: ProviderService[];
  days: AvailabilityDay[];
  bookings: ProviderBooking[];
  notifications: Notice[];
  analytics: ProviderAnalytics | null;
  upcomingSchedule: ProviderScheduleItem[];
}

const blankProfile = { businessName: '', categorySlug: '', description: '', location: '', city: '', timezone: 'Africa/Johannesburg', contactPhone: '' };
const initialDays: AvailabilityDay[] = WEEKDAYS.map((_, weekday) => ({ weekday, isOpen: false, startTime: '09:00', endTime: '17:00' }));
const blankService = { title: '', description: '', price: '', durationMins: '30' };

async function jsonResult(response: Response) {
  const result = await response.json() as { error?: string; path?: string };
  if (!response.ok) throw new Error(result.error || 'The change could not be saved.');
  return result;
}

async function uploadProviderImage(file: File, kind: 'logo' | 'service' | 'portfolio', altText = '') {
  const form = new FormData();
  form.set('file', file);
  form.set('kind', kind);
  form.set('altText', altText);
  const response = await fetch('/api/provider/media', { method: 'POST', body: form });
  const result = await jsonResult(response);
  if (!result.path) throw new Error('The upload did not return an image path.');
  return result.path;
}

function ServiceEditor({ service, onSave, onToggle, pending }: { service: ProviderService; onSave: (id: string, values: { title: string; description: string; price: string; durationMins: string; imageUrl?: string }) => Promise<void>; onToggle: (service: ProviderService) => Promise<void>; pending: boolean }) {
  const [image, setImage] = useState<File | null>(null);
  const [error, setError] = useState('');
  const active = Boolean(Number(service.isActive));
  return (
    <details className="provider-service-editor">
      <summary><span>{service.title}</span><span className={`status-pill status-pill--${active ? 'confirmed' : 'cancelled'}`}>{active ? 'Live' : 'Paused'}</span></summary>
      <form className="service-edit-grid" onSubmit={async (event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        try {
          setError('');
          const imageUrl = image ? await uploadProviderImage(image, 'service', String(data.get('title') || service.title)) : service.imageUrl || undefined;
          await onSave(service.id, {
            title: String(data.get('title') || ''),
            description: String(data.get('description') || ''),
            price: String(data.get('price') || ''),
            durationMins: String(data.get('durationMins') || ''),
            imageUrl,
          });
        } catch (cause) { setError(cause instanceof Error ? cause.message : 'The service could not be saved.'); }
      }}>
        <label>Service name<input name="title" required maxLength={160} defaultValue={service.title} /></label>
        <label>Price (R)<input name="price" required type="number" min="1" step="1" defaultValue={service.priceZar} /></label>
        <label>Duration (minutes)<input name="durationMins" required type="number" min="15" max="480" step="15" defaultValue={service.durationMins} /></label>
        <label className="service-edit-grid__wide">Description<textarea name="description" required minLength={8} maxLength={3000} defaultValue={service.description} rows={3} /></label>
        <label className="service-edit-grid__wide">Replace service image<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => setImage(event.target.files?.[0] || null)} /></label>
        {error ? <p className="form-error service-edit-grid__wide" role="alert">{error}</p> : null}
        <div className="service-edit-grid__actions"><button className="button button--primary button--small" type="submit" disabled={pending}><Save size={15} aria-hidden="true" />Save changes</button><button className="button button--quiet button--small" type="button" disabled={pending} onClick={() => void onToggle(service)}>{active ? 'Pause listing' : 'Publish listing'}</button></div>
      </form>
    </details>
  );
}

export default function ProviderDashboardClient({ categories }: { categories: Category[] }) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [profileForm, setProfileForm] = useState(blankProfile);
  const [days, setDays] = useState(initialDays);
  const [serviceForm, setServiceForm] = useState(blankService);
  const [serviceFile, setServiceFile] = useState<File | null>(null);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [portfolioFile, setPortfolioFile] = useState<File | null>(null);
  const [portfolioAlt, setPortfolioAlt] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const applyDashboard = useCallback((next: DashboardData) => {
    setData(next);
    if (next.profile) {
      setProfileForm({
        businessName: next.profile.businessName,
        categorySlug: next.profile.categorySlug,
        description: next.profile.description,
        location: next.profile.location,
        city: next.profile.city,
        timezone: next.profile.timezone || 'Africa/Johannesburg',
        contactPhone: next.profile.contactPhone || '',
      });
    }
    if (next.days?.length === 7) setDays(next.days);
  }, []);

  const refresh = useCallback(async () => {
    const response = await fetch('/api/provider/dashboard', { cache: 'no-store' });
    const next = await jsonResult(response) as unknown as DashboardData;
    applyDashboard(next);
  }, [applyDashboard]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const response = await fetch('/api/provider/dashboard', { cache: 'no-store' });
        const next = await jsonResult(response) as unknown as DashboardData;
        if (active) applyDashboard(next);
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : 'The provider space could not be loaded.');
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => { active = false; };
  }, [applyDashboard]);

  async function saveProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving('profile'); setError(''); setMessage('');
    try {
      const response = await fetch('/api/provider/profile', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(profileForm) });
      await jsonResult(response);
      await refresh(); setMessage('Your business details are saved.');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Your details could not be saved.'); }
    finally { setSaving(''); }
  }

  async function saveLogo() {
    if (!logoFile) return;
    setSaving('logo'); setError(''); setMessage('');
    try { await uploadProviderImage(logoFile, 'logo', `${profileForm.businessName} logo`); setLogoFile(null); await refresh(); setMessage('Your business image has been uploaded.'); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'The image could not be uploaded.'); }
    finally { setSaving(''); }
  }

  async function saveAvailability(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving('hours'); setError(''); setMessage('');
    try {
      const response = await fetch('/api/provider/availability', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ days }) });
      await jsonResult(response); setMessage('Your opening hours are saved.');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Opening hours could not be saved.'); }
    finally { setSaving(''); }
  }

  async function addService(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving('service'); setError(''); setMessage('');
    try {
      let imageUrl: string | undefined;
      if (serviceFile) imageUrl = await uploadProviderImage(serviceFile, 'service', serviceForm.title);
      const response = await fetch('/api/provider/services', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...serviceForm, price: Number(serviceForm.price), durationMins: Number(serviceForm.durationMins), imageUrl }) });
      await jsonResult(response); setServiceForm(blankService); setServiceFile(null); await refresh(); setMessage('Your service is now on your page.');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'The service could not be added.'); }
    finally { setSaving(''); }
  }

  async function editService(id: string, values: { title: string; description: string; price: string; durationMins: string; imageUrl?: string }) {
    setSaving(id); setError(''); setMessage('');
    try {
      const response = await fetch(`/api/provider/services/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...values, price: Number(values.price), durationMins: Number(values.durationMins) }) });
      await jsonResult(response); await refresh(); setMessage('Service details are saved.');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'The service could not be updated.'); }
    finally { setSaving(''); }
  }

  async function toggleService(service: ProviderService) {
    setSaving(service.id); setError(''); setMessage('');
    try {
      const active = Boolean(Number(service.isActive));
      const payload = active ? { isActive: false } : { title: service.title, description: service.description, price: service.priceZar, durationMins: service.durationMins, imageUrl: service.imageUrl || undefined };
      const response = await fetch(`/api/provider/services/${service.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      await jsonResult(response); await refresh(); setMessage(active ? 'The service is paused and no longer visible publicly.' : 'The service is live again.');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'The service could not be updated.'); }
    finally { setSaving(''); }
  }

  async function addPortfolioImage(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!portfolioFile) { setError('Choose a portfolio image first.'); return; }
    setSaving('portfolio'); setError(''); setMessage('');
    try { await uploadProviderImage(portfolioFile, 'portfolio', portfolioAlt); setPortfolioFile(null); setPortfolioAlt(''); form.reset(); await refresh(); setMessage('Your portfolio image has been added.'); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'The portfolio image could not be uploaded.'); }
    finally { setSaving(''); }
  }

  async function bookingAction(id: string, action: 'confirmed' | 'completed' | 'cancelled') {
    setSaving(id); setError(''); setMessage('');
    try {
      const response = await fetch(`/api/bookings/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action }) });
      await jsonResult(response); await refresh(); setMessage(`The booking is now ${action}.`);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'The booking could not be updated.'); }
    finally { setSaving(''); }
  }

  async function markNotificationsRead() {
    await fetch('/api/notifications', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ all: true }) });
    setData((current) => current ? { ...current, notifications: current.notifications.map((item) => ({ ...item, readAt: item.readAt || new Date().toISOString() })) } : current);
  }

  if (loading) return <div className="loading-card"><LoaderCircle className="spin" size={18} aria-hidden="true" />Opening your provider space…</div>;
  const profile = data?.profile ?? null;
  const unreadCount = data?.notifications.filter((item) => !item.readAt).length ?? 0;

  return (
    <div className="provider-workspace">
      <div className="provider-workspace__top"><div><p className="eyebrow">Your little corner</p><h1>{profile?.businessName ? `Hello, ${profile.businessName}.` : 'Let’s set up your business.'}</h1><p>Keep your page, services and appointments together.</p></div>{profile ? <Link className="button button--outline button--small" href={`/providers/${profile.slug}`} target="_blank">View public page <ArrowUpRight size={15} aria-hidden="true" /></Link> : null}</div>
      {error ? <div className="inline-alert" role="alert">{error}<button type="button" aria-label="Dismiss error" onClick={() => setError('')}><X size={15} /></button></div> : null}
      {message ? <div className="inline-success" role="status"><Check size={16} aria-hidden="true" />{message}<button type="button" aria-label="Dismiss message" onClick={() => setMessage('')}><X size={15} /></button></div> : null}

      <ProviderInsights analytics={data?.analytics ?? null} schedule={data?.upcomingSchedule ?? []} />

      <section className="dashboard-section" id="business-profile">
        <div className="section-heading"><div><p className="eyebrow">First, introduce yourself</p><h2><Store size={21} aria-hidden="true" />Business profile</h2></div><span className="step-count">01</span></div>
        <form className="profile-form" onSubmit={saveProfile}>
          <div className="profile-form__grid">
            <label>Business or studio name<input value={profileForm.businessName} onChange={(event) => setProfileForm({ ...profileForm, businessName: event.target.value })} required maxLength={160} placeholder="e.g. Stillwater Beauty Room" /></label>
            <label>What best describes your work?<select value={profileForm.categorySlug} onChange={(event) => setProfileForm({ ...profileForm, categorySlug: event.target.value })} required><option value="">Choose a category</option>{categories.map((category) => <option key={category.slug} value={category.slug}>{category.name}</option>)}</select></label>
            <label className="profile-form__wide">A little about your work<textarea value={profileForm.description} onChange={(event) => setProfileForm({ ...profileForm, description: event.target.value })} required minLength={10} maxLength={4000} rows={4} placeholder="Tell clients what you do, how you work and what makes your space special." /></label>
            <label>Your address or neighbourhood<input value={profileForm.location} onChange={(event) => setProfileForm({ ...profileForm, location: event.target.value })} required maxLength={160} placeholder="e.g. Gardens, Cape Town" /></label>
            <label>City<input value={profileForm.city} onChange={(event) => setProfileForm({ ...profileForm, city: event.target.value })} required maxLength={120} placeholder="e.g. Cape Town" /></label>
            <label>Contact phone<input type="tel" value={profileForm.contactPhone} onChange={(event) => setProfileForm({ ...profileForm, contactPhone: event.target.value })} maxLength={40} placeholder="Optional" /></label>
            <label>Time zone<input value={profileForm.timezone} onChange={(event) => setProfileForm({ ...profileForm, timezone: event.target.value })} required maxLength={64} placeholder="Africa/Johannesburg" /></label>
          </div>
          <button className="button button--primary" type="submit" disabled={saving === 'profile'}>{saving === 'profile' ? <LoaderCircle size={17} className="spin" aria-hidden="true" /> : <Save size={16} aria-hidden="true" />}{profile ? 'Save business details' : 'Create provider page'}</button>
        </form>
        {profile ? <div className="upload-row"><div className="upload-row__copy"><strong>Business profile photo</strong><span>JPEG, PNG or WebP · up to 8 MB</span></div>{profile.imageUrl ? <Image className="business-avatar" src={profile.imageUrl} width={48} height={48} alt={`${profile.businessName} profile`} unoptimized /> : <span className="business-avatar business-avatar--empty"><Store size={17} aria-hidden="true" /></span>}<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => setLogoFile(event.target.files?.[0] || null)} /><button className="button button--quiet button--small" type="button" disabled={!logoFile || saving === 'logo'} onClick={() => void saveLogo()}><Upload size={15} aria-hidden="true" />Upload photo</button></div> : <p className="form-hint">Save your business profile before adding its photo, services or schedule.</p>}
      </section>

      <section className={`dashboard-section${!profile ? ' dashboard-section--locked' : ''}`}>
        <div className="section-heading"><div><p className="eyebrow">Show people what you offer</p><h2><BriefcaseBusiness size={21} aria-hidden="true" />Your services</h2></div><span className="step-count">02</span></div>
        {profile ? <>
          <form className="service-create-form" onSubmit={addService}>
            <h3><Plus size={17} aria-hidden="true" />Add a service</h3>
            <div className="profile-form__grid">
              <label>Service name<input value={serviceForm.title} onChange={(event) => setServiceForm({ ...serviceForm, title: event.target.value })} required maxLength={160} placeholder="e.g. Signature fade" /></label>
              <label>Price (R)<input type="number" min="1" max="100000" step="1" value={serviceForm.price} onChange={(event) => setServiceForm({ ...serviceForm, price: event.target.value })} required placeholder="e.g. 280" /></label>
              <label>Duration (minutes)<input type="number" min="15" max="480" step="15" value={serviceForm.durationMins} onChange={(event) => setServiceForm({ ...serviceForm, durationMins: event.target.value })} required /></label>
              <label className="profile-form__wide">Description<textarea value={serviceForm.description} onChange={(event) => setServiceForm({ ...serviceForm, description: event.target.value })} required minLength={8} maxLength={3000} rows={3} placeholder="What’s included? Any preparation a client should know about?" /></label>
              <label className="profile-form__wide">Service photo <span className="field-help">Optional · JPEG, PNG or WebP · up to 8 MB</span><input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => setServiceFile(event.target.files?.[0] || null)} /></label>
            </div>
            <button className="button button--primary" type="submit" disabled={saving === 'service'}>{saving === 'service' ? <LoaderCircle size={17} className="spin" aria-hidden="true" /> : <Plus size={16} aria-hidden="true" />}Publish service</button>
          </form>
          <div className="provider-services-list">{data?.services.length ? data.services.map((service) => <ServiceEditor key={service.id} service={service} onSave={editService} onToggle={toggleService} pending={saving === service.id} />) : <div className="quiet-empty"><BriefcaseBusiness size={16} aria-hidden="true" />Your first service will appear here.</div>}</div>
        </> : <p className="form-hint">Complete your profile to publish a service.</p>}
      </section>

      <section className={`dashboard-section${!profile ? ' dashboard-section--locked' : ''}`}>
        <div className="section-heading"><div><p className="eyebrow">Let clients see when you’re open</p><h2><CalendarDays size={21} aria-hidden="true" />Opening hours</h2></div><span className="step-count">03</span></div>
        {profile ? <form className="availability-form" onSubmit={saveAvailability}>
          {days.map((day) => <div className={`availability-row${day.isOpen ? ' availability-row--open' : ''}`} key={day.weekday}>
            <label className="availability-day"><input type="checkbox" checked={day.isOpen} onChange={(event) => setDays(days.map((item) => item.weekday === day.weekday ? { ...item, isOpen: event.target.checked } : item))} /><span>{WEEKDAYS[day.weekday]}</span></label>
            {day.isOpen ? <div className="availability-times"><input aria-label={`${WEEKDAYS[day.weekday]} opens`} type="time" value={day.startTime} onChange={(event) => setDays(days.map((item) => item.weekday === day.weekday ? { ...item, startTime: event.target.value } : item))} /><span>to</span><input aria-label={`${WEEKDAYS[day.weekday]} closes`} type="time" value={day.endTime} onChange={(event) => setDays(days.map((item) => item.weekday === day.weekday ? { ...item, endTime: event.target.value } : item))} /></div> : <span className="availability-closed">Closed</span>}
          </div>)}
          <button className="button button--primary" type="submit" disabled={saving === 'hours'}>{saving === 'hours' ? <LoaderCircle size={17} className="spin" aria-hidden="true" /> : <Save size={16} aria-hidden="true" />}Save opening hours</button>
        </form> : <p className="form-hint">Complete your profile to set your opening hours.</p>}
      </section>

      <section className={`dashboard-section${!profile ? ' dashboard-section--locked' : ''}`}>
        <div className="section-heading"><div><p className="eyebrow">Add a little more of your work</p><h2><ImagePlus size={21} aria-hidden="true" />Portfolio</h2></div><span className="step-count">04</span></div>
        {profile ? <>
          <form className="portfolio-form" onSubmit={addPortfolioImage}><label>Choose an image<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => setPortfolioFile(event.target.files?.[0] || null)} required /></label><label>Image description<input value={portfolioAlt} onChange={(event) => setPortfolioAlt(event.target.value)} maxLength={240} placeholder="e.g. A fresh set of soft pink gel nails" /></label><button className="button button--outline button--small" type="submit" disabled={!portfolioFile || saving === 'portfolio'}>{saving === 'portfolio' ? <LoaderCircle size={16} className="spin" aria-hidden="true" /> : <Upload size={15} aria-hidden="true" />}Add to portfolio</button></form>
          <p className="form-hint">Uploaded images are private to your business record and shown on your public page. Stored in Tend project storage.</p>
        </> : <p className="form-hint">Complete your profile to add portfolio images.</p>}
      </section>

      <section className="dashboard-section">
        <div className="section-heading"><div><p className="eyebrow">Keep the day flowing</p><h2><CalendarDays size={21} aria-hidden="true" />Bookings</h2></div><span className="subtle-count">{data?.bookings.length ?? 0} upcoming</span></div>
        {data?.bookings.length ? <div className="provider-booking-list">{data.bookings.map((booking) => <article className="provider-booking" key={booking.id}>
          <div className="provider-booking__time"><Clock3 size={16} aria-hidden="true" /><strong>{booking.appointmentAt.replace('T', ' ').slice(0, 16)}</strong></div>
          <div className="provider-booking__main"><h3>{booking.serviceTitle}</h3><p>{booking.customerName}{booking.customerEmail ? ` · ${booking.customerEmail}` : ''}</p>{booking.notes ? <small>Note: {booking.notes}</small> : null}<div className="provider-booking__meta"><span>{formatRand(booking.priceZar)}</span><span className={`status-pill status-pill--${booking.status}`}>{booking.status}</span></div></div>
          <div className="provider-booking__actions">{booking.status === 'pending' ? <button className="button button--quiet button--small" type="button" disabled={saving === booking.id} onClick={() => void bookingAction(booking.id, 'confirmed')}><Check size={14} aria-hidden="true" />Confirm</button> : null}{booking.status === 'confirmed' ? <button className="button button--outline button--small" type="button" disabled={saving === booking.id} onClick={() => void bookingAction(booking.id, 'completed')}>Mark complete</button> : null}{['pending', 'confirmed'].includes(booking.status) ? <button className="text-button text-button--danger" type="button" disabled={saving === booking.id} onClick={() => { if (window.confirm('Cancel this appointment?')) void bookingAction(booking.id, 'cancelled'); }}>Cancel</button> : null}</div>
        </article>)}</div> : <div className="quiet-empty"><CalendarDays size={16} aria-hidden="true" />No upcoming bookings yet.</div>}
      </section>

      <section className="dashboard-section dashboard-notices">
        <div className="section-heading"><div><p className="eyebrow">A little note for you</p><h2><Bell size={21} aria-hidden="true" />Your updates</h2></div>{unreadCount ? <button className="text-button" type="button" onClick={() => void markNotificationsRead()}>Mark all read</button> : null}</div>
        {data?.notifications.length ? <div className="notification-list">{data.notifications.map((item) => <article className={`notification-item${item.readAt ? '' : ' notification-item--unread'}`} key={item.id}><span className="notification-item__icon"><Bell size={16} aria-hidden="true" /></span><div><h3>{item.title}</h3><p>{item.message}</p><small>{item.createdAt}</small></div></article>)}</div> : <div className="quiet-empty"><Bell size={16} aria-hidden="true" />Your booking updates will appear here.</div>}
      </section>
    </div>
  );
}
