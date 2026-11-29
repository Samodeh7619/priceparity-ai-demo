import assert from 'node:assert/strict';
import { test } from 'vitest';
import jwt from 'jsonwebtoken';
import { protect } from '../src/middleware/authMiddleware.js';

// The same secret test/setup-env.ts puts in process.env.JWT_SECRET
const SECRET = 'test-jwt-secret';

// Calls protect() with a fake request carrying `token`, and reports what happened.
function runProtect(token?: string) {
  const req: any = {
    header: (name: string) => (name.toLowerCase() === 'x-auth-token' ? token : undefined),
  };
  const res: any = {
    statusCode: 200,
    body: undefined,
    status(code: number) { this.statusCode = code; return this; },
    json(body: any) { this.body = body; return this; },
  };
  let nextCalled = 0;
  protect(req, res, () => { nextCalled++; });
  return { req, res, nextCalled };
}

test('rejects a request with no token', () => {
  const { res, nextCalled } = runProtect(undefined);
  assert.equal(res.statusCode, 401);
  assert.equal(res.body.message, 'No token, authorization denied.');
  assert.equal(nextCalled, 0);
});

test('rejects a garbage token', () => {
  const { res, nextCalled } = runProtect('not-a-real-token');
  assert.equal(res.statusCode, 401);
  assert.equal(res.body.message, 'Token is not valid.');
  assert.equal(nextCalled, 0);
});

test('rejects a token signed with a different secret', () => {
  const token = jwt.sign({ id: 'user1' }, 'wrong-secret');
  const { res, nextCalled } = runProtect(token);
  assert.equal(res.statusCode, 401);
  assert.equal(nextCalled, 0);
});

test('rejects an expired token', () => {
  const token = jwt.sign({ id: 'user1', exp: Math.floor(Date.now() / 1000) - 60 }, SECRET);
  const { res, nextCalled } = runProtect(token);
  assert.equal(res.statusCode, 401);
  assert.equal(nextCalled, 0);
});

test('accepts a valid token and attaches the user to the request', () => {
  const token = jwt.sign({ id: 'user1' }, SECRET);
  const { req, res, nextCalled } = runProtect(token);
  assert.equal(nextCalled, 1);           // request was let through
  assert.equal(req.user.id, 'user1');    // user id decoded from the token
  assert.equal(res.body, undefined);     // middleware sent no response of its own
});
