import assert from 'node:assert/strict';
import { afterEach, beforeEach, test, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { IDLE_TIMEOUT_MS, useIdleSignOut } from '../src/hooks/useIdleSignOut';

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

test('the timeout is 5 minutes', () => {
  assert.equal(IDLE_TIMEOUT_MS, 5 * 60 * 1000);
});

test('calls onIdle once the user has been inactive for the whole timeout', () => {
  const onIdle = vi.fn();
  renderHook(() => useIdleSignOut(true, onIdle, 1000));

  vi.advanceTimersByTime(999);
  assert.equal(onIdle.mock.calls.length, 0);
  vi.advanceTimersByTime(1);
  assert.equal(onIdle.mock.calls.length, 1);
});

for (const activity of ['mousemove', 'mousedown', 'keypress', 'scroll', 'touchstart']) {
  test(`${activity} restarts the countdown`, () => {
    const onIdle = vi.fn();
    renderHook(() => useIdleSignOut(true, onIdle, 1000));

    vi.advanceTimersByTime(800);
    window.dispatchEvent(new Event(activity));
    vi.advanceTimersByTime(800);

    assert.equal(onIdle.mock.calls.length, 0, 'activity should have restarted the countdown');
    vi.advanceTimersByTime(200);
    assert.equal(onIdle.mock.calls.length, 1);
  });
}

test('does nothing while inactive (signed out)', () => {
  const onIdle = vi.fn();
  renderHook(() => useIdleSignOut(false, onIdle, 1000));
  vi.advanceTimersByTime(5000);
  assert.equal(onIdle.mock.calls.length, 0);
});

test('stops counting when the component unmounts', () => {
  const onIdle = vi.fn();
  const { unmount } = renderHook(() => useIdleSignOut(true, onIdle, 1000));
  unmount();
  vi.advanceTimersByTime(5000);
  assert.equal(onIdle.mock.calls.length, 0);
});

test('a new onIdle callback is used without restarting the countdown', () => {
  const first = vi.fn();
  const second = vi.fn();
  const { rerender } = renderHook(({ cb }) => useIdleSignOut(true, cb, 1000), { initialProps: { cb: first } });

  vi.advanceTimersByTime(600);
  rerender({ cb: second });
  vi.advanceTimersByTime(400);

  assert.equal(first.mock.calls.length, 0);
  assert.equal(second.mock.calls.length, 1);
});
