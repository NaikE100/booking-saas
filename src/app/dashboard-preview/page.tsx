import Link from 'next/link';
import { ArrowUpRight, Eye, ShieldCheck } from 'lucide-react';
import ProviderInsights from '@/components/ProviderInsights';
import type { ProviderAnalytics, ProviderScheduleItem } from '@/lib/domain';

function localDateKey(date: Date) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Johannesburg', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function shiftDate(date: string, amount: number) {
  const result = new Date(`${date}T12:00:00.000Z`);
  result.setUTCDate(result.getUTCDate() + amount);
  return result.toISOString().slice(0, 10);
}

function dayLabel(date: string) {
  return new Intl.DateTimeFormat('en-ZA', { weekday: 'short', timeZone: 'UTC' })
    .format(new Date(`${date}T12:00:00.000Z`));
}

function sampleData() {
  const today = localDateKey(new Date());
  const monthStart = `${today.slice(0, 7)}-01`;
  const monthLabel = new Intl.DateTimeFormat('en-ZA', {
    month: 'long', year: 'numeric', timeZone: 'UTC',
  }).format(new Date(`${monthStart}T12:00:00.000Z`));
  const revenue = [360, 920, 580, 1280, 0, 1540, 760];
  const revenueByDay = revenue.map((value, index) => {
    const date = shiftDate(today, index - 6);
    return { date, label: dayLabel(date), value, bookings: value ? Math.max(1, Math.round(value / 380)) : 0 };
  });
  const analytics: ProviderAnalytics = {
    monthLabel,
    completedServiceValueThisMonth: 8240,
    completedBookingsThisMonth: 21,
    appointmentsThisMonth: 36,
    upcomingAppointmentsNext7Days: 8,
    expectedServiceValueNext30Days: 4960,
    revenueByDay,
    topServices: [
      { serviceId: 'sample-cut', title: 'Signature cut & finish', bookings: 12, value: 3240 },
      { serviceId: 'sample-glow', title: 'Soft-glow skin ritual', bookings: 8, value: 2800 },
      { serviceId: 'sample-polish', title: 'Everyday gel manicure', bookings: 6, value: 2100 },
    ],
  };
  const schedule: ProviderScheduleItem[] = [
    { id: 'sample-1', serviceTitle: 'Signature cut & finish', customerName: 'Sample client A', appointmentAt: `${shiftDate(today, 1)} 09:30:00`, durationMins: 45, priceZar: 270, status: 'confirmed' },
    { id: 'sample-2', serviceTitle: 'Everyday gel manicure', customerName: 'Sample client B', appointmentAt: `${shiftDate(today, 1)} 11:00:00`, durationMins: 60, priceZar: 350, status: 'pending' },
    { id: 'sample-3', serviceTitle: 'Soft-glow skin ritual', customerName: 'Sample client C', appointmentAt: `${shiftDate(today, 2)} 14:00:00`, durationMins: 75, priceZar: 520, status: 'confirmed' },
  ];
  return { analytics, schedule };
}

export default function DashboardPreviewPage() {
  const { analytics, schedule } = sampleData();
  return (
    <main className="dashboard-page dashboard-preview-page">
      <div className="shell">
        <aside className="dashboard-preview-notice" role="note">
          <span className="dashboard-preview-notice__icon"><Eye size={17} aria-hidden="true" /></span>
          <div><strong>Visual preview · sample figures only</strong><span>This read-only example uses fictional figures. It does not show provider or customer records.</span></div>
          <ShieldCheck size={18} aria-hidden="true" />
        </aside>
        <div className="provider-workspace__top dashboard-preview-title">
          <div><p className="eyebrow">A calm view of a busy week</p><h1>Provider workspace preview</h1><p>These are the earnings trends and appointments a provider can see in their private workspace.</p></div>
          <Link className="button button--outline button--small" href="/provider/join">Provider setup <ArrowUpRight size={15} aria-hidden="true" /></Link>
        </div>
        <ProviderInsights analytics={analytics} schedule={schedule} showManageLink={false} />
        <section className="dashboard-preview-next-step"><div><p className="eyebrow">Your live workspace stays private</p><h2>Ready to set up your own provider page?</h2><p>Sign in to manage your real services, hours and appointments. This preview never writes sample data into your account.</p></div><Link className="button button--primary" href="/signin?role=provider&returnTo=%2Fdashboard">Open provider sign in <ArrowUpRight size={16} aria-hidden="true" /></Link></section>
      </div>
    </main>
  );
}
