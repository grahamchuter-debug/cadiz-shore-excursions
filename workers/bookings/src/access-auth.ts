/**
 * Cloudflare Access identity verification for the admin area.
 *
 * Access injects a signed JWT in the Cf-Access-Jwt-Assertion header on every
 * request it lets through. The Worker must verify that JWT itself (signature,
 * issuer, audience, expiry): the workers.dev hostname and any unprotected
 * route bypass Access entirely, so the header's presence proves nothing.
 *
 * Config (fail closed when missing):
 * - ACCESS_TEAM_DOMAIN   e.g. https://<team>.cloudflareaccess.com
 * - ACCESS_AUD           Application Audience (AUD) tag of the Access app
 * - ADMIN_ALLOWED_EMAILS optional comma-separated allowlist (defence in depth)
 */

export type AccessConfig = {
  teamDomain: string;
  audience: string;
  allowedEmails: string[];
};

export type AccessIdentity = {
  email: string;
  subject: string;
};

export type AccessVerification =
  | { ok: true; identity: AccessIdentity }
  | {
      ok: false;
      code:
        | "NOT_CONFIGURED"
        | "MISSING"
        | "MALFORMED"
        | "UNKNOWN_KEY"
        | "BAD_SIGNATURE"
        | "BAD_ISSUER"
        | "BAD_AUDIENCE"
        | "EXPIRED"
        | "NOT_YET_VALID"
        | "NO_EMAIL"
        | "NOT_ALLOWED"
        | "JWKS_UNAVAILABLE";
    };

type AccessEnv = {
  ACCESS_TEAM_DOMAIN?: string;
  ACCESS_AUD?: string;
  ADMIN_ALLOWED_EMAILS?: string;
};

type Jwk = JsonWebKey & { kid?: string };

type JwksFetcher = (url: string) => Promise<{ keys?: Jwk[] }>;

const CLOCK_SKEW_SECONDS = 60;
const JWKS_TTL_MS = 5 * 60 * 1000;
const JWKS_MIN_REFRESH_MS = 30 * 1000;

const defaultFetcher: JwksFetcher = async (url) => {
  const response = await fetch(url, { headers: { accept: "application/json" } });
  if (!response.ok) throw new Error(`JWKS fetch failed: ${response.status}`);
  return (await response.json()) as { keys?: Jwk[] };
};

let jwksFetcher: JwksFetcher = defaultFetcher;
const jwksCache = new Map<string, { keys: Map<string, CryptoKey>; fetchedAt: number }>();

export function setAccessJwksFetcherForTests(fetcher: JwksFetcher | null): void {
  jwksFetcher = fetcher ?? defaultFetcher;
  jwksCache.clear();
}

export function accessConfigFromEnv(env: AccessEnv): AccessConfig | null {
  const rawDomain = env.ACCESS_TEAM_DOMAIN?.trim() ?? "";
  const audience = env.ACCESS_AUD?.trim() ?? "";
  if (!rawDomain || !audience) return null;

  let host: string;
  try {
    host = new URL(rawDomain.includes("://") ? rawDomain : `https://${rawDomain}`).host.toLowerCase();
  } catch {
    return null;
  }
  // JWKS is fetched from this host, so it must be a genuine Access team domain.
  if (!host.endsWith(".cloudflareaccess.com")) return null;

  const allowedEmails = (env.ADMIN_ALLOWED_EMAILS ?? "")
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);

  return { teamDomain: `https://${host}`, audience, allowedEmails };
}

function base64UrlToBytes(value: string): Uint8Array<ArrayBuffer> {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/");
  const pad = padded.length % 4 === 0 ? "" : "=".repeat(4 - (padded.length % 4));
  const binary = atob(padded + pad);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function decodeJsonSegment(segment: string): Record<string, unknown> | null {
  try {
    const parsed = JSON.parse(new TextDecoder().decode(base64UrlToBytes(segment)));
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

async function loadKeys(teamDomain: string, forceRefresh: boolean): Promise<Map<string, CryptoKey>> {
  const cached = jwksCache.get(teamDomain);
  const now = Date.now();
  if (cached && !forceRefresh && now - cached.fetchedAt < JWKS_TTL_MS) return cached.keys;
  if (cached && forceRefresh && now - cached.fetchedAt < JWKS_MIN_REFRESH_MS) return cached.keys;

  const body = await jwksFetcher(`${teamDomain}/cdn-cgi/access/certs`);
  const keys = new Map<string, CryptoKey>();
  for (const jwk of body.keys ?? []) {
    if (!jwk.kid || jwk.kty !== "RSA") continue;
    const key = await crypto.subtle.importKey(
      "jwk",
      { kty: jwk.kty, n: jwk.n, e: jwk.e, alg: "RS256", ext: true },
      { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
      false,
      ["verify"],
    );
    keys.set(jwk.kid, key);
  }
  jwksCache.set(teamDomain, { keys, fetchedAt: now });
  return keys;
}

export async function verifyAccessJwt(token: string | null | undefined, config: AccessConfig | null): Promise<AccessVerification> {
  if (!config) return { ok: false, code: "NOT_CONFIGURED" };
  const jwt = token?.trim() ?? "";
  if (!jwt) return { ok: false, code: "MISSING" };

  const parts = jwt.split(".");
  if (parts.length !== 3) return { ok: false, code: "MALFORMED" };
  const header = decodeJsonSegment(parts[0]!);
  const payload = decodeJsonSegment(parts[1]!);
  if (!header || !payload) return { ok: false, code: "MALFORMED" };
  if (header.alg !== "RS256" || typeof header.kid !== "string") return { ok: false, code: "MALFORMED" };

  let key: CryptoKey | undefined;
  try {
    key = (await loadKeys(config.teamDomain, false)).get(header.kid);
    if (!key) key = (await loadKeys(config.teamDomain, true)).get(header.kid);
  } catch (err) {
    console.error("access_jwks_unavailable", String(err).slice(0, 200));
    return { ok: false, code: "JWKS_UNAVAILABLE" };
  }
  if (!key) return { ok: false, code: "UNKNOWN_KEY" };

  let signature: Uint8Array<ArrayBuffer>;
  try {
    signature = base64UrlToBytes(parts[2]!);
  } catch {
    return { ok: false, code: "MALFORMED" };
  }
  const signed = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
  const valid = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, signature, signed);
  if (!valid) return { ok: false, code: "BAD_SIGNATURE" };

  if (payload.iss !== config.teamDomain) return { ok: false, code: "BAD_ISSUER" };
  const aud = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
  if (!aud.includes(config.audience)) return { ok: false, code: "BAD_AUDIENCE" };

  const now = Math.floor(Date.now() / 1000);
  if (typeof payload.exp !== "number" || payload.exp <= now - CLOCK_SKEW_SECONDS) {
    return { ok: false, code: "EXPIRED" };
  }
  if (typeof payload.nbf === "number" && payload.nbf > now + CLOCK_SKEW_SECONDS) {
    return { ok: false, code: "NOT_YET_VALID" };
  }
  if (typeof payload.iat === "number" && payload.iat > now + CLOCK_SKEW_SECONDS) {
    return { ok: false, code: "NOT_YET_VALID" };
  }

  const email = typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";
  if (!email) return { ok: false, code: "NO_EMAIL" };
  if (config.allowedEmails.length > 0 && !config.allowedEmails.includes(email)) {
    return { ok: false, code: "NOT_ALLOWED" };
  }

  return { ok: true, identity: { email, subject: typeof payload.sub === "string" ? payload.sub : "" } };
}

export async function authenticateAccessRequest(request: Request, env: AccessEnv): Promise<AccessVerification> {
  return verifyAccessJwt(request.headers.get("Cf-Access-Jwt-Assertion"), accessConfigFromEnv(env));
}
