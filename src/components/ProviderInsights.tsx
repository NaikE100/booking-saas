import Link from 'next/link';
import { ArrowUpRight, CalendarDays, ChartNoAxesCombined, Clock3, Coins, Sparkles, TrendingUp } from 'lucide-react';
import type { ProviderAnalytics, ProviderScheduleItem } from '@/lib/domain';
import { formatRand } from '@/lib/domain';

function appointmentParts(value: string) {
  const [date, time] = value.split(' ');
  if (!date) return { day: value, time: '' };
  const dateValue = new Date(`${date}T12:00:00.000Z`);
  return {
    day: new Intl.DateTimeFormat('en-ZA', {
      timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short',
    }).format(dateValue),
    time: time?.slice(0, 5) || '',
  };
}

export default function ProviderInsights({
  analytics,
  schedule,
  showManageLink = true,
}: {
  analytics: ProviderAnalytics | null;
  schedule: ProviderScheduleItem[];
  showManageLink?: boolean;
}) {
  const points = analytics?.revenueByDay ?? [];
  const maxRevenue = Math.max(1, ...points.map((point) => point.value));
  const topServiceCount = Math.max(1, ...((analytics?.topServices ?? []).map((service) => service.bookings)));

  return (
    <section className="provider-insights" aria-labelledby="provider-insights-title">
      <div className="section-heading provider-insights__heading">
        <div><p className="eyebrow"><Sparkles size={13} aria-hidden="true" /> Your numbers, at a glance</p><h2 id="provider-insights-title"><ChartNoAxesCombined size={21} aria-hidden="true" />Earnings & analytics</h2></div>
        <span className="insights-period">{analytics?.monthLabel ?? 'This month'} · provider local time</span>
      </div>

      <div className="insights-stat-grid">
        <article className="insights-stat"><span className="insights-stat__label"><Coins size={15} aria-hidden="true" />Completed service value</span><strong>{analytics ? formatRand(analytics.completedServiceValueThisMonth) : '—'}</strong><small>Completed appointments in {analytics?.monthLabel ?? 'this month'}</small></article>
        <article className="insights-stat"><span className="insights-stat__label"><CalendarDays size={15} aria-hidden="true" />Bookings this month</span><strong>{analytics ? analytics.appointmentsThisMonth : '—'}</strong><small>{analytics?.completedBookingsThisMonth ?? 0} completed so far</small></article>
        <article className="insights-stat"><span className="insights-stat__label"><Clock3 size={15} aria-hidden="true" />Coming up this week</span><strong>{analytics ? analytics.upcomingAppointmentsNext7Days : '—'}</strong><small>Confirmed or pending appointments</small></article>
        <article className="insights-stat insights-stat--accent"><span className="insights-stat__label"><TrendingUp size={15} aria-hidden="true" />Booked service value</span><strong>{analytics ? formatRand(analytics.expectedServiceValueNext30Days) : '—'}</strong><small>Expected over the next 30 days</small></article>
      </div>

      <div className="insights-content-grid">
        <article className="insight-card revenue-card">
          <div className="insight-card__heading"><div><p className="eyebrow">Completed appointments</p><h3>Value over the last 7 days</h3></div><span className="insight-card__icon"><ChartNoAxesCombined size={17} aria-hidden="true" /></span></div>
          {points.length ? <div className="revenue-chart" role="img" aria-label={`Completed service value for the last seven days, up to ${formatRand(maxRevenue)} on the highest day`}>
            {points.map((point) => <div className="revenue-chart__day" key={point.date} title={`${point.date}: ${formatRand(point.value)} from ${point.bookings} completed ${point.bookings === 1 ? 'booking' : 'bookings'}`}>
              <strong className="revenue-chart__amount">{point.value ? formatRand(point.value) : '—'}</strong>
              <div className="revenue-chart__track"><span className="revenue-chart__bar" style={{ height: `${point.value ? Math.max(8, (point.value / maxRevenue) * 100) : 4}%` }} /></div>
              <span className="revenue-chart__label">{point.label}</span>
            </div>)}
          </div> : <div className="insight-empty"><ChartNoAxesCombined size={19} aria-hidden="true" /><span>Your completed appointments will shape this trend.</span></div>}
          <p className="insight-card__footnote">Only appointments marked complete are counted in this chart.</p>
        </article>

        <article className="insight-card popular-services-card">
          <div className="insight-card__heading"><div><p className="eyebrow">A little signal</p><h3>Most booked this month</h3></div><span className="insight-card__icon"><TrendingUp size={17} aria-hidden="true" /></span></div>
          {analytics?.topServices.length ? <ol className="popular-service-list">{analytics.topServices.map((service, index) => <li key={service.serviceId}>
            <span className="popular-service-list__rank">0{index + 1}</span>
            <div className="popular-service-list__details"><div className="popular-service-list__title"><strong>{service.title}</strong><span>{service.bookings} {service.bookings === 1 ? 'booking' : 'bookings'}</span></div><span className="popular-service-list__track"><i style={{ width: `${Math.max(7, (service.bookings / topServiceCount) * 100)}%` }} /></span></div>
            <span className="popular-service-list__value">{formatRand(service.value)}</span>
          </li>)}</ol> : <div className="insight-empty"><Sparkles size={18} aria-hidden="true" /><span>Service activity will appear after clients start booking.</span></div>}
          <p className="insight-card__footnote">Booked value is based on listed service prices, not settled payments.</p>
        </article>
      </div>

      <article className="insight-card upcoming-schedule-card">
        <div className="insight-card__heading"><div><p className="eyebrow">The next few days</p><h3>Upcoming schedule</h3></div><span className="schedule-count">{analytics?.upcomingAppointmentsNext7Days ?? schedule.length} this week</span>{showManageLink ? <Link className="text-link" href="#booking-management">Manage bookings <ArrowUpRight size={14} aria-hidden="true" /></Link> : null}</div>
        {schedule.length ? <ol className="upcoming-schedule-list">{schedule.map((item) => {
          const parts = appointmentParts(item.appointmentAt);
          return <li className="upcoming-schedule-item" key={item.id}>
            <div className="upcoming-schedule-item__when"><strong>{parts.time}</strong><span>{parts.day}</span></div>
            <div className="upcoming-schedule-item__main"><strong>{item.serviceTitle}</strong><span>{item.customerName}</span></div>
            <div className="upcoming-schedule-item__details"><span><Clock3 size={13} aria-hidden="true" />{item.durationMins} min</span><span>{formatRand(item.priceZar)}</span></div>
            <span className={`status-pill status-pill--${item.status}`}>{item.status}</span>
          </li>;
        })}</ol> : <div className="insight-empty insight-empty--wide"><CalendarDays size={19} aria-hidden="true" /><span>No upcoming appointments yet. New bookings will appear here.</span></div>}
      </article>

      <p className="insights-disclaimer">Service values are estimates from appointment prices. Tend does not yet track payment collection, fees or payouts.</p>
    </section>
  );
}
