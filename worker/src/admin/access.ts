import { REPORTS, type ReportRows } from './reports';
import { renderPanel } from './panel';

interface AccessClaims {
  iss?: string;
  aud?: string | string[];
  exp?: number;
  nbf?: number;
}

const decode = (part: string) => Uint8Array.from(atob(part.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const readJson = (part: string) => JSON.parse(new TextDecoder().decode(decode(part)));

/** Checks the pass that Cloudflare Access signs after its own login; without a valid one nobody gets in. */
export async function hasValidPass(token: string | null, teamDomain: string, audience: string): Promise<boolean> {
  if (!token || !teamDomain || !audience) return false;
  try {
    const [header, payload, signature] = token.split('.');
    const { kid, alg } = readJson(header) as { kid: string; alg: string };
    if (alg !== 'RS256') return false;

    const res = await fetch(`https://${teamDomain}/cdn-cgi/access/certs`);
    const { keys } = (await res.json()) as { keys: (JsonWebKey & { kid: string })[] };
    const jwk = keys.find((key) => key.kid === kid);
    if (!jwk) return false;
    const algorithm = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
    const key = await crypto.subtle.importKey('jwk', jwk, algorithm, false, ['verify']);
    const signed = new TextEncoder().encode(`${header}.${payload}`);
    if (!(await crypto.subtle.verify(algorithm, key, decode(signature), signed))) return false;

    const { iss, aud, exp = 0, nbf = 0 } = readJson(payload) as AccessClaims;
    const now = Date.now() / 1000;
    return iss === `https://${teamDomain}` && [aud].flat().includes(audience) && exp > now && nbf <= now + 60;
  } catch {
    return false;
  }
}

export async function serveAdmin(request: Request, env: Env): Promise<Response> {
  const pass = request.headers.get('Cf-Access-Jwt-Assertion');
  if (!(await hasValidPass(pass, env.ACCESS_TEAM_DOMAIN, env.ACCESS_AUD))) return new Response('Not found', { status: 404 });

  const names = Object.keys(REPORTS) as (keyof typeof REPORTS)[];
  const results = await env.DB.batch(names.map((name) => env.DB.prepare(REPORTS[name])));
  const rows = Object.fromEntries(names.map((name, i) => [name, results[i].results])) as unknown as ReportRows;
  return new Response(renderPanel(rows, new Date()), {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex',
      'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'",
    },
  });
}
