import assert from 'node:assert/strict';
import { test } from 'vitest';
import { calculatePPPPrice, getCountryList, pppData } from '../src/pricingEngine.js';

test('HIGH countries receive a 70 percent discount', () => {
  const result = calculatePPPPrice(100, 'NG');
  assert.equal(result.discountTier, 'HIGH');
  assert.equal(result.discountPercentage, 70);
  assert.equal(result.suggestedPrice, 30);
});

test('MID countries receive a 50 percent discount', () => {
  const result = calculatePPPPrice(100, 'BR');
  assert.equal(result.discountTier, 'MID');
  assert.equal(result.discountPercentage, 50);
  assert.equal(result.suggestedPrice, 50);
});

test('LOW countries receive a 20 percent discount', () => {
  const result = calculatePPPPrice(100, 'JP');
  assert.equal(result.discountTier, 'LOW');
  assert.equal(result.discountPercentage, 20);
  assert.equal(result.suggestedPrice, 80);
});

test('NONE countries receive no discount', () => {
  const result = calculatePPPPrice(100, 'US');
  assert.equal(result.discountTier, 'NONE');
  assert.equal(result.discountPercentage, 0);
  assert.equal(result.suggestedPrice, 100);
});

test('unknown countries receive no discount', () => {
  const result = calculatePPPPrice(100, 'XX');
  assert.equal(result.discountTier, 'NONE');
  assert.equal(result.discountPercentage, 0);
  assert.equal(result.suggestedPrice, 100);
});

test('country codes are case-insensitive', () => {
  const result = calculatePPPPrice(100, 'ng');
  assert.equal(result.discountTier, 'HIGH');
});

test('country list has no duplicate codes', () => {
  const codes = getCountryList().map((c) => c.code);
  assert.equal(new Set(codes).size, codes.length);
});

test('every priced country appears in the country list', () => {
  const codes = getCountryList().map((c) => c.code);
  for (const code of Object.keys(pppData)) {
    assert.ok(codes.includes(code), `${code} is missing from getCountryList()`);
  }
});

test('local price uses the country rate and symbol', () => {
  // 100 * 0.3 = 30 USD, then 30 * 1339 = 40,170 naira.
  // The comma comes from the machine's locale (en-US).
  const result = calculatePPPPrice(100, 'NG');
  assert.equal(result.symbol, '₦');
  assert.equal(result.localPriceFormatted, '₦ 40,170');
});

test('country name is resolved from the code', () => {
  assert.equal(calculatePPPPrice(100, 'NG').countryName, 'Nigeria');
});

test('suggested price is rounded to 2 decimals', () => {
  // 9.99 * 0.3 = 2.997, which rounds to 3
  assert.equal(calculatePPPPrice(9.99, 'NG').suggestedPrice, 3);
});

test('unknown countries are shown in dollars', () => {
  assert.equal(calculatePPPPrice(100, 'XX').localPriceFormatted, '$ 100');
});

test('malformed country codes throw a RangeError', () => {
  for (const code of ['ABC', '1', '']) {
    assert.throws(() => calculatePPPPrice(100, code), RangeError);
  }
});

test('every country in the list has a 2-letter code and a name', () => {
  for (const country of getCountryList()) {
    assert.match(country.code, /^[A-Z]{2}$/);
    assert.ok(country.name.length > 0, `${country.code} has an empty name`);
  }
});

test('country list is sorted alphabetically by name', () => {
  const list = getCountryList();
  const sorted = [...list].sort((a, b) => a.name.localeCompare(b.name));
  assert.deepEqual(list, sorted);
});

test('every pppData entry has a valid tier, rate, symbol and currency', () => {
  for (const [code, entry] of Object.entries(pppData)) {
    assert.ok(['NONE', 'LOW', 'MID', 'HIGH'].includes(entry.tier), `${code}: bad tier`);
    assert.ok(typeof entry.rate === 'number' && entry.rate > 0, `${code}: bad rate`);
    assert.ok(typeof entry.symbol === 'string' && entry.symbol.trim().length > 0, `${code}: missing symbol`);
    assert.match(entry.currency, /^[A-Z]{3}$/, `${code}: bad currency code`);
  }
});
