'use strict';

const crypto = require('node:crypto');
const { signSessionToken, verifySessionToken, hashPassword } = require('./auth');
const { buildActorFromUser } = require('./rbac');

const SSO_TX_COOKIE = 'fm_sso_tx';

function base64Url(buf) {
  return Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function resolveEffectiveIssuer(cfg) {
  if (cfg.issuer_url) return cfg.issuer_url.replace(/\/+$/, '');
  if (cfg.tenant_id) return `https://login.microsoftonline.com/${encodeURIComponent(cfg.tenant_id)}/v2.0`;
  return '';
}

async function fetchOidcDiscovery(issuerUrl) {
  const clean = issuerUrl.replace(/\/+$/, '');
  const res = await fetch(`${clean}/.well-known/openid-configuration`);
  if (!res.ok) throw new Error(`OIDC discovery failed (${res.status}) at ${clean}`);
  return res.json();
}

function verifyJwtWithJwks(idToken, jwks, { issuer, audience, nonce }) {
  const parts = String(idToken || '').split('.');
  if (parts.length !== 3) throw new Error('Malformed id_token JWT');
  const [hdrB64, payloadB64, sigB64] = parts;
  const header = JSON.parse(Buffer.from(hdrB64, 'base64url').toString('utf8'));
  const claims = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));

  const keys = Array.isArray(jwks?.keys) ? jwks.keys : [];
  const jwk = keys.find((k) => (!header.kid || k.kid === header.kid) && k.kty === 'RSA') || keys[0];
  if (!jwk) throw new Error('Matching JWK signing key not found');

  const pubKey = crypto.createPublicKey({ key: jwk, format: 'jwk' });
  const ok = crypto.verify('RSA-SHA256', Buffer.from(`${hdrB64}.${payloadB64}`), pubKey, Buffer.from(sigB64, 'base64url'));
  if (!ok) throw new Error('Invalid OIDC ID token signature');

  const nowSec = Math.floor(Date.now() / 1000);
  if (claims.exp && claims.exp < nowSec - 60) throw new Error('OIDC token expired');
  if (audience && claims.aud !== audience && (!Array.isArray(claims.aud) || !claims.aud.includes(audience))) {
    throw new Error('OIDC audience mismatch');
  }
  if (nonce && claims.nonce && claims.nonce !== nonce) throw new Error('OIDC nonce mismatch');
  if (issuer && claims.iss && claims.iss.replace(/\/+$/, '') !== issuer.replace(/\/+$/, '')) {
    throw new Error('OIDC issuer mismatch');
  }
  return claims;
}

async function startOidcLogin(cfg, reqBaseUrl) {
  const issuer = resolveEffectiveIssuer(cfg);
  if (!cfg.enabled || !issuer || !cfg.client_id) {
    throw new Error('Microsoft Entra ID / OIDC SSO is not enabled or missing Issuer/Tenant ID & Client ID.');
  }
  const disc = await fetchOidcDiscovery(issuer);
  const verifier = base64Url(crypto.randomBytes(32));
  const challenge = base64Url(crypto.createHash('sha256').update(verifier).digest());
  const state = base64Url(crypto.randomBytes(16));
  const nonce = base64Url(crypto.randomBytes(16));
  const redirectUri = cfg.redirect_uri || `${reqBaseUrl}/api/auth/sso/callback`;

  const authUrl = new URL(disc.authorization_endpoint);
  authUrl.searchParams.set('client_id', cfg.client_id);
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('redirect_uri', redirectUri);
  authUrl.searchParams.set('scope', 'openid profile email');
  authUrl.searchParams.set('state', state);
  authUrl.searchParams.set('nonce', nonce);
  authUrl.searchParams.set('code_challenge', challenge);
  authUrl.searchParams.set('code_challenge_method', 'S256');

  const txToken = signSessionToken({ state, verifier, nonce, redirectUri });
  return {
    authorizationUrl: authUrl.toString(),
    txCookie: `${SSO_TX_COOKIE}=${encodeURIComponent(txToken)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=600`
  };
}

async function completeOidcCallback(db, cfg, { code, state, txCookieToken }) {
  const tx = verifySessionToken(txCookieToken);
  if (!tx || tx.state !== state) throw new Error('Invalid or expired SSO state.');
  const issuer = resolveEffectiveIssuer(cfg);
  const disc = await fetchOidcDiscovery(issuer);

  const form = new URLSearchParams();
  form.set('grant_type', 'authorization_code');
  form.set('code', code);
  form.set('redirect_uri', tx.redirectUri);
  form.set('client_id', cfg.client_id);
  if (cfg.client_secret) form.set('client_secret', cfg.client_secret);
  form.set('code_verifier', tx.verifier);

  const tokenRes = await fetch(disc.token_endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: form.toString()
  });
  if (!tokenRes.ok) throw new Error(`OIDC token exchange failed (${tokenRes.status})`);
  const tokenJson = await tokenRes.json();

  const jwksRes = await fetch(disc.jwks_uri);
  const jwks = await jwksRes.json();
  const claims = verifyJwtWithJwks(tokenJson.id_token, jwks, {
    issuer: disc.issuer || issuer,
    audience: cfg.client_id,
    nonce: tx.nonce
  });

  const email = String(claims.email || claims.preferred_username || claims.upn || '').trim().toLowerCase();
  const sub = String(claims.sub || email);
  if (!email) throw new Error('OIDC ID token did not include email/preferred_username claim.');

  let userRow = await db.get('SELECT * FROM users WHERE LOWER(email) = ? OR external_sub = ?', [email, sub]);
  if (!userRow) {
    const username = email.split('@')[0].replace(/[^a-z0-9._-]/g, '_');
    const fullName = String(claims.name || username);
    const ins = await db.run(
      `INSERT INTO users (username, email, full_name, job_title, maxgroup, site_scope, password_hash, auth_provider, external_sub, active)
       VALUES (?, ?, ?, 'SSO Corporate User', ?, NULL, ?, 'oidc', ?, 1)`,
      [username, email, fullName, cfg.default_maxgroup || 'REQUESTER', hashPassword(crypto.randomBytes(16).toString('hex')), sub]
    );
    userRow = await db.get('SELECT * FROM users WHERE id = ?', [ins.lastInsertRowid]);
  }
  return buildActorFromUser(userRow);
}

module.exports = {
  SSO_TX_COOKIE,
  resolveEffectiveIssuer,
  fetchOidcDiscovery,
  startOidcLogin,
  completeOidcCallback
};
