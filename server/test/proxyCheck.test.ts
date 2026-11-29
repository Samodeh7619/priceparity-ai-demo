import assert from 'node:assert/strict';
import { afterEach, beforeEach, test, vi } from 'vitest';
import axios from 'axios';
import { clearProxyCache, isAnonymousIp } from '../src/proxyCheck.js';

const IP = '105.112.1.1';

beforeEach(() => {
  vi.stubEnv('PROXYCHECK_API_KEY', 'test-proxycheck-key');
  clearProxyCache();
});

afterEach(() => {
  vi.restoreAllMocks();   // put the real axios back
  vi.unstubAllEnvs();
});

// What proxycheck.io returns for one IP
const answer = (proxy: 'yes' | 'no', status = 'ok') => ({ data: { status, [IP]: { proxy, type: proxy === 'yes' ? 'VPN' : 'Residential' } } });

test('asks proxycheck.io about the IP with VPN detection on', async () => {
  const get = vi.spyOn(axios, 'get').mockResolvedValue(answer('no') as any);

  await isAnonymousIp(IP);

  const [url, config] = get.mock.calls[0] as any[];
  assert.equal(url, `https://proxycheck.io/v2/${IP}`);
  assert.deepEqual(config.params, { key: 'test-proxycheck-key', vpn: 1 });
  assert.ok(config.timeout > 0, 'the lookup must have a timeout');
});

test('a VPN, proxy or Tor IP counts as anonymous', async () => {
  vi.spyOn(axios, 'get').mockResolvedValue(answer('yes') as any);
  assert.equal(await isAnonymousIp(IP), true);
});

test('an ordinary IP does not', async () => {
  vi.spyOn(axios, 'get').mockResolvedValue(answer('no') as any);
  assert.equal(await isAnonymousIp(IP), false);
});

test('a "warning" answer (near the daily limit) is still used', async () => {
  vi.spyOn(axios, 'get').mockResolvedValue(answer('yes', 'warning') as any);
  assert.equal(await isAnonymousIp(IP), true);
});

test('reads the answer even when proxycheck.io writes the IP differently', async () => {
  vi.spyOn(axios, 'get').mockResolvedValue({ data: { status: 'ok', '2001:db8::1': { proxy: 'yes' } } } as any);
  assert.equal(await isAnonymousIp('2001:0db8::0001'), true);
});

test('remembers an answer, so the same IP is looked up only once', async () => {
  const get = vi.spyOn(axios, 'get').mockResolvedValue(answer('yes') as any);

  await isAnonymousIp(IP);
  const second = await isAnonymousIp(IP);

  assert.equal(second, true);
  assert.equal(get.mock.calls.length, 1);
});

const failures: Array<[string, () => Promise<unknown>]> = [
  ['the lookup times out',            () => Promise.reject(new Error('timeout of 1500ms exceeded'))],
  ['the daily quota is used up',      () => Promise.resolve({ data: { status: 'denied', message: '1,000 Free queries exhausted.' } })],
  ['proxycheck.io reports an error',  () => Promise.resolve({ data: { status: 'error', message: 'Invalid IP' } })],
];

for (const [name, response] of failures) {
  test(`counts the visitor as not anonymous when ${name}`, async () => {
    vi.spyOn(axios, 'get').mockImplementation(response as any);
    assert.equal(await isAnonymousIp(IP), false);
  });
}

test('after a failure, does not ask again straight away', async () => {
  const get = vi.spyOn(axios, 'get').mockRejectedValue(new Error('timeout'));

  await isAnonymousIp(IP);
  await isAnonymousIp(IP);

  assert.equal(get.mock.calls.length, 1);
});

test('without an API key, nothing is looked up and no one counts as anonymous', async () => {
  vi.stubEnv('PROXYCHECK_API_KEY', '');
  const get = vi.spyOn(axios, 'get');

  assert.equal(await isAnonymousIp(IP), false);
  assert.equal(get.mock.calls.length, 0);
});
