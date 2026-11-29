import assert from 'node:assert/strict';
import { test } from 'vitest';
import { validateCalculateInput } from '../src/routes/calculate.js';

const valid = { price: 12, country: 'NG', productName: 'Ebook' };

test('a valid request passes', () => {
  assert.equal(validateCalculateInput(valid), null);
});

test('accepts a lowercase country code and the largest allowed price', () => {
  assert.equal(validateCalculateInput({ ...valid, country: 'ng', price: 100000000 }), null);
});

const badPrices: Array<[string, unknown]> = [
  ['zero', 0], ['negative', -5], ['too large', 100000001], ['text', '12'], ['infinite', Infinity], ['missing', undefined],
];
for (const [name, price] of badPrices) {
  test(`rejects a ${name} price`, () => {
    assert.equal(validateCalculateInput({ ...valid, price }), 'Price must be a positive number.');
  });
}

const badCountries: Array<[string, unknown]> = [['three letters', 'NGA'], ['digits', '12'], ['a number', 12], ['missing', undefined]];
for (const [name, country] of badCountries) {
  test(`rejects a country code that is ${name}`, () => {
    assert.equal(validateCalculateInput({ ...valid, country }), 'Country must be a two-letter country code.');
  });
}

const badNames: Array<[string, unknown]> = [['empty', ''], ['only spaces', '   '], ['over 200 characters', 'x'.repeat(201)], ['not text', 42]];
for (const [name, productName] of badNames) {
  test(`rejects a product name that is ${name}`, () => {
    assert.equal(validateCalculateInput({ ...valid, productName }), 'Product name is required and must be under 200 characters.');
  });
}

test('a product name of exactly 200 characters is allowed', () => {
  assert.equal(validateCalculateInput({ ...valid, productName: 'x'.repeat(200) }), null);
});

test('a missing body is rejected instead of crashing', () => {
  assert.equal(validateCalculateInput(undefined), 'Price must be a positive number.');
});
