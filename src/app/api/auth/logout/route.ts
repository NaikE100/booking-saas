import { NextRequest, NextResponse } from 'next/server';
import { deleteAppSession, SESSION_COOKIE } from '@/lib/auth';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  await deleteAppSession(token);
  const secureContext = request.headers.get('origin')?.startsWith('https://') ?? false;
  const response = NextResponse.json({ ok: true });
  response.cookies.set(SESSION_COOKIE, '', {
    httpOnly: true,
    path: '/',
    maxAge: 0,
    secure: secureContext,
    sameSite: secureContext ? 'none' : 'lax',
  });
  return response;
}
