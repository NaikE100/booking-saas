import { timingSafeEqual } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { createAppSession, OAUTH_STATE_COOKIE, SESSION_COOKIE, upsertOAuthUser } from '@/lib/auth';
import type { AccountRole } from '@/lib/domain';

export const runtime = 'nodejs';

interface OAuthState {
  nonce: string;
  redirectUri: string;
  returnTo: string;
  role: AccountRole;
}

function equalSecret(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}

function parseState(value: string | null): OAuthState | null {
  if (!value || value.length > 4096) return null;
  try {
    const state = JSON.parse(Buffer.from(value, 'base64url').toString('utf8')) as OAuthState;
    if (
      typeof state.nonce !== 'string' ||
      typeof state.redirectUri !== 'string' ||
      typeof state.returnTo !== 'string' ||
      !['customer', 'provider'].includes(state.role)
    ) return null;
    const callback = new URL(state.redirectUri);
    const destination = new URL(state.returnTo, callback.origin);
    if (
      callback.pathname !== '/api/auth/callback' ||
      destination.origin !== callback.origin ||
      !state.returnTo.startsWith('/') ||
      state.returnTo.startsWith('//')
    ) return null;
    return state;
  } catch {
    return null;
  }
}

function failureRedirect(state: OAuthState, reason: string) {
  const callback = new URL(state.redirectUri);
  const destination = new URL('/signin', callback.origin);
  destination.searchParams.set('error', reason);
  const response = NextResponse.redirect(destination);
  response.cookies.set(OAUTH_STATE_COOKIE, '', { path: '/api/auth/callback', maxAge: 0, httpOnly: true, secure: callback.protocol === 'https:', sameSite: 'lax' });
  return response;
}

export async function GET(request: NextRequest) {
  const state = parseState(request.nextUrl.searchParams.get('state'));
  const cookieNonce = request.cookies.get(OAUTH_STATE_COOKIE)?.value;
  if (!state || !cookieNonce || !equalSecret(state.nonce, cookieNonce)) {
    return NextResponse.json({ error: 'The sign-in request expired or could not be verified. Please try again.' }, { status: 400 });
  }

  const code = request.nextUrl.searchParams.get('code');
  const apiBase = process.env.MANUS_OAUTH_API_URL;
  const projectId = process.env.MANUS_PROJECT_ID;
  if (!code || !apiBase || !projectId) return failureRedirect(state, 'oauth');

  try {
    const exchangeResponse = await fetch(
      `${apiBase.replace(/\/$/, '')}/webdev.v1.WebDevAuthPublicService/ExchangeToken`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clientId: projectId,
          grantType: 'authorization_code',
          code,
          redirectUri: state.redirectUri,
        }),
        cache: 'no-store',
      },
    );
    if (!exchangeResponse.ok) return failureRedirect(state, 'oauth');
    const tokenPayload = await exchangeResponse.json() as { accessToken?: string };
    if (!tokenPayload.accessToken) return failureRedirect(state, 'oauth');

    const identityResponse = await fetch(
      `${apiBase.replace(/\/$/, '')}/webdev.v1.WebDevAuthPublicService/GetUserInfo`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accessToken: tokenPayload.accessToken }),
        cache: 'no-store',
      },
    );
    if (!identityResponse.ok) return failureRedirect(state, 'oauth');
    const identity = await identityResponse.json() as {
      openId?: string;
      email?: string;
      name?: string;
    };
    if (!identity.openId) return failureRedirect(state, 'oauth');

    const user = await upsertOAuthUser({
      openId: identity.openId,
      email: identity.email,
      name: identity.name,
    }, state.role);
    const sessionToken = await createAppSession(user.id);
    const callback = new URL(state.redirectUri);
    const response = NextResponse.redirect(new URL(state.returnTo, callback.origin));
    const secureContext = callback.protocol === 'https:';
    response.cookies.set(OAUTH_STATE_COOKIE, '', {
      path: '/api/auth/callback',
      maxAge: 0,
      httpOnly: true,
      secure: secureContext,
      sameSite: 'lax',
    });
    response.cookies.set(SESSION_COOKIE, sessionToken, {
      httpOnly: true,
      path: '/',
      maxAge: 30 * 24 * 60 * 60,
      secure: secureContext,
      sameSite: secureContext ? 'none' : 'lax',
    });
    return response;
  } catch {
    return failureRedirect(state, 'oauth');
  }
}
