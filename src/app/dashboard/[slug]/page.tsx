import { redirect } from 'next/navigation';

export default async function LegacyProviderDashboard({ params }: PageProps<'/dashboard/[slug]'>) {
  await params;
  redirect('/dashboard');
}
