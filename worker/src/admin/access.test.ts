import { afterEach, describe, expect, it, vi } from 'vitest';
import { hasValidPass } from './access';

const TEAM = 'team.cloudflareaccess.com';
const AUD = 'panel';
const ALGORITHM = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
const base64url = (data: Uint8Array | string) => Buffer.from(data).toString('base64url');

async function makePass(claims: object, header: object = { alg: 'RS256', kid: 'k1' }) {
  const pair = await crypto.subtle.generateKey(
    { ...ALGORITHM, modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]) },
    true,
    ['sign', 'verify']
  );
  const jwk = await crypto.subtle.exportKey('jwk', pair.publicKey);
  vi.stubGlobal('fetch', async () => Response.json({ keys: [{ ...jwk, kid: 'k1' }] }));
  const body = `${base64url(JSON.stringify(header))}.${base64url(JSON.stringify(claims))}`;
  const signature = await crypto.subtle.sign(ALGORITHM, pair.privateKey, new TextEncoder().encode(body));
  return `${body}.${base64url(new Uint8Array(signature))}`;
}

const now = () => Math.floor(Date.now() / 1000);
const good = () => ({ iss: `https://${TEAM}`, aud: [AUD], exp: now() + 600, nbf: now() - 5 });

afterEach(() => vi.unstubAllGlobals());

describe('Pass to the admin panel', () => {
  it('opens with a pass signed by Access for this panel', async () => {
    expect(await hasValidPass(await makePass(good()), TEAM, AUD)).toBe(true);
  });

  it('stays closed while it is not configured, or without a pass', async () => {
    const pass = await makePass(good());
    expect(await hasValidPass(pass, '', '')).toBe(false);
    expect(await hasValidPass(null, TEAM, AUD)).toBe(false);
    expect(await hasValidPass('garbage', TEAM, AUD)).toBe(false);
  });

  it.each([
    ['expired', { exp: 1 }],
    ['meant for another application', { aud: ['other'] }],
    ['issued by another team', { iss: 'https://evil.cloudflareaccess.com' }],
    ['not valid yet', { nbf: 9_999_999_999 }],
  ])('rejects a pass that is %s', async (_, change) => {
    expect(await hasValidPass(await makePass({ ...good(), ...change }), TEAM, AUD)).toBe(false);
  });

  it('rejects altered claims and unsigned passes', async () => {
    const [header, , signature] = (await makePass(good())).split('.');
    const forged = base64url(JSON.stringify({ ...good(), exp: now() + 99_999 }));
    expect(await hasValidPass(`${header}.${forged}.${signature}`, TEAM, AUD)).toBe(false);
    expect(await hasValidPass(await makePass(good(), { alg: 'none', kid: 'k1' }), TEAM, AUD)).toBe(false);
  });
});
