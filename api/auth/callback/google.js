import { OAuth2Client } from 'google-auth-library';
import crypto from 'node:crypto';
import {
  clearOAuthStateCookie, oauthRedirectUri, readOAuthState, sessionCookie, signSession,
} from '../../../lib/auth.js';

function sameState(a, b) {
  const x = Buffer.from(String(a || ''));
  const y = Buffer.from(String(b || ''));
  return x.length > 0 && x.length === y.length && crypto.timingSafeEqual(x, y);
}

export default async function handler(req, res) {
  const { code, state } = req.query;
  if (!code) {
    res.status(400).send('Missing code parameter');
    return;
  }
  const expectedState = readOAuthState(req.headers.cookie);
  if (!sameState(state, expectedState)) {
    res.setHeader('Set-Cookie', clearOAuthStateCookie(req));
    res.status(400).send('Sign-in expired or was not started here. Go back and try again.');
    return;
  }

  const redirectUri = oauthRedirectUri(req);
  const oAuth2Client = new OAuth2Client(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    redirectUri
  );

  try {
    const { tokens } = await oAuth2Client.getToken(code);
    const ticket = await oAuth2Client.verifyIdToken({
      idToken: tokens.id_token,
      audience: process.env.GOOGLE_CLIENT_ID,
    });
    const payload = ticket.getPayload();
    const sessionValue = signSession({
      sub: payload.sub,
      name: payload.name || payload.email || '',
      picture: payload.picture || '',
    });
    res.setHeader('Set-Cookie', [sessionCookie(sessionValue, req), clearOAuthStateCookie(req)]);
    res.redirect(302, '/gba');
  } catch (error) {
    console.error('Error verifying Google token');
    res.status(500).send('Authentication failed');
  }
}
