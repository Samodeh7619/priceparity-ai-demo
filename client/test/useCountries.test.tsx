import assert from 'node:assert/strict';
import { afterEach, test, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';

vi.mock('axios', () => ({ default: { get: vi.fn() } }));

import axios from 'axios';
import { useCountries } from '../src/hooks/useCountries';

const get = vi.mocked(axios.get);

afterEach(() => {
  vi.clearAllMocks();
  vi.restoreAllMocks();
});

test('loads the countries from the server', async () => {
  get.mockResolvedValue({ data: [{ code: 'NG', name: 'Nigeria' }] });

  const { result } = renderHook(() => useCountries());

  await waitFor(() => assert.deepEqual(result.current, [{ code: 'NG', name: 'Nigeria' }]));
  assert.equal(get.mock.calls[0][0], 'http://localhost:5000/api/countries');
});

test('asks only once, however often the component re-renders', async () => {
  get.mockResolvedValue({ data: [] });
  const { rerender } = renderHook(() => useCountries());

  rerender();
  rerender();

  await waitFor(() => assert.equal(get.mock.calls.length, 1));
});

test('if the request fails the list stays empty and the error is logged', async () => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  get.mockRejectedValue(new Error('offline'));

  const { result } = renderHook(() => useCountries());

  await waitFor(() => assert.equal(error.mock.calls[0][0], 'Error loading countries'));
  assert.deepEqual(result.current, []);
});
