import { randomBytes } from 'node:crypto';
import { NextResponse } from 'next/server';
import { OAUTH_STATE_COOKIE } from '@/lib/auth';
import { apiError, cleanText, readJson } from '@/lib/http';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  const body = await readJson(request);
  if (!body) return apiError('The sign-in request could not be read.');

  const role = body.role === 'provider' ? 'provider' : body.role === 'customer' ? 'customer' : null;
  if (!role) return apiError('Choose a customer or provider account.');

  const requestedOrigin = cleanText(body.origin, 300);
  const requestOrigin = request.headers.get('origin');
  let origin: URL;
  try {
    origin = new URL(requestedOrigin);
  } catch {
    return apiError('Sign-in could not verify this site origin.', 403);
  }
  if (
    !requestOrigin ||
    origin.origin !== requestOrigin ||
    origin.origin !== requestedOrigin ||
    !['https:', 'http:'].includes(origin.protocol)
  ) {
    return apiError('Sign-in could not verify this site origin.', 403);
  }

  const returnToRaw = cleanText(body.returnTo, 500) || (role === 'provider' ? '/dashboard' : '/account/bookings');
  if (!returnToRaw.startsWith('/') || returnToRaw.startsWith('//')) {
    return apiError('Sign-in only supports an in-site destination.');
  }
  const destination = new URL(returnToRaw, origin);
  if (destination.origin !== origin.origin) return apiError('Sign-in only supports an in-site destination.');

  const projectId = process.env.MANUS_PROJECT_ID;
  const portalBase = process.env.MANUS_OAUTH_PORTAL_URL;
  if (!projectId || !portalBase) return apiError('Manus sign-in is not configured in this runtime.', 503);

  const callbackUrl = new URL('/api/auth/callback', origin).toString();
  const nonce = randomBytes(32).toString('base64url');
  const state = Buffer.from(JSON.stringify({
    nonce,
    redirectUri: callbackUrl,
    returnTo: `${destination.pathname}${destination.search}${destination.hash}`,
    role,
  })).toString('base64url');
  const authorization = new URL('/app-auth', portalBase);
  authorization.searchParams.set('appId', projectId);
  authorization.searchParams.set('redirectUri', callbackUrl);
  authorization.searchParams.set('state', state);
  authorization.searchParams.set('responseType', 'code');

  const response = NextResponse.json({ authorizationUrl: authorization.toString() });
  response.cookies.set(OAUTH_STATE_COOKIE, nonce, {
    httpOnly: true,
    secure: origin.protocol === 'https:',
    sameSite: 'lax',
    maxAge: 10 * 60,
    path: '/api/auth/callback',
  });
  return response;
}
