import axios from 'axios';

const PROXYCHECK_URL = 'https://proxycheck.io/v2';
const TIMEOUT_MS = 1500;                        // never hold up a widget or checkout for long
const RESULT_TTL_MS = 24 * 60 * 60 * 1000;      // remember an answer for a day
const FAILURE_TTL_MS = 10 * 60 * 1000;          // after a failure, wait before asking again
const MAX_CACHED_IPS = 10000;

const cache = new Map<string, { anonymous: boolean; expires: number }>();

function remember(ip: string, anonymous: boolean, ttlMs: number) {
    if (cache.size >= MAX_CACHED_IPS) cache.delete(cache.keys().next().value!);   // drop the oldest
    cache.set(ip, { anonymous, expires: Date.now() + ttlMs });
}

// Returns true when proxycheck.io says the IP is a VPN, proxy or Tor exit. Without a key, or
// when the lookup fails (timeout, daily quota used up), the visitor counts as not anonymous,
// so a detection outage never takes a discount away from a real visitor.
export async function isAnonymousIp(ip: string): Promise<boolean> {
    const key = process.env.PROXYCHECK_API_KEY;
    if (!key || !ip) return false;

    const cached = cache.get(ip);
    if (cached && cached.expires > Date.now()) return cached.anonymous;

    try {
        const { data } = await axios.get(`${PROXYCHECK_URL}/${encodeURIComponent(ip)}`, {
            params: { key, vpn: 1 },
            timeout: TIMEOUT_MS,
        });
        if (data?.status !== 'ok' && data?.status !== 'warning') {
            remember(ip, false, FAILURE_TTL_MS);
            return false;
        }
        // The answer is keyed by the IP as proxycheck.io writes it, which can differ from ours
        // (IPv6 formatting), so take the one result object in the response.
        const result: any = Object.values(data).find((value) => typeof value === 'object' && value !== null);
        const anonymous = result?.proxy === 'yes';
        remember(ip, anonymous, RESULT_TTL_MS);
        return anonymous;
    } catch {
        remember(ip, false, FAILURE_TTL_MS);
        return false;
    }
}

// Tests start each case with an empty cache.
export function clearProxyCache() {
    cache.clear();
}
