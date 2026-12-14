import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, test } from 'node:test';
import express from 'express';
import {
  BLOCKED_ACCOUNT_MESSAGE,
  createAuthenticateToken,
  createRequireAdmin,
  generateToken,
  verifyToken
} from '../server/auth.js';
import {
  createLoginHandler,
  createUpdateUserStatusHandler
} from '../server/userAccessControl.js';

const ADMIN_ID = '507f1f77bcf86cd799439011';
const USER_ID = '507f1f77bcf86cd799439012';
const OTHER_ADMIN_ID = '507f1f77bcf86cd799439013';

function createInMemoryStorage() {
  const users = new Map([
    [
      ADMIN_ID,
      {
        _id: ADMIN_ID,
        firstName: 'Site',
        lastName: 'Admin',
        email: 'admin@example.com',
        password: 'admin-password',
        role: 'admin',
        isActive: true
      }
    ],
    [
      OTHER_ADMIN_ID,
      {
        _id: OTHER_ADMIN_ID,
        firstName: 'Second',
        lastName: 'Admin',
        email: 'admin2@example.com',
        password: 'admin2-password',
        role: 'admin',
        isActive: true
      }
    ],
    [
      USER_ID,
      {
        _id: USER_ID,
        firstName: 'Regular',
        lastName: 'Member',
        email: 'member@example.com',
        password: 'member-password',
        role: 'user',
        isActive: true
      }
    ]
  ]);

  return {
    async getUserByEmail(email) {
      const normalized = email.toLowerCase();
      for (const user of users.values()) {
        if (user.email.toLowerCase() === normalized) {
          return { ...user };
        }
      }
      return null;
    },
    async verifyPassword(plain, stored) {
      return plain === stored;
    },
    async getUserById(id) {
      const user = users.get(String(id));
      if (!user) return null;
      const { password: _, ...safeUser } = user;
      return { ...safeUser };
    },
    async updateUser(id, updates) {
      const existing = users.get(String(id));
      if (!existing) return null;
      const updated = { ...existing, ...updates };
      users.set(String(id), updated);
      const { password: _, ...safeUser } = updated;
      return { ...safeUser };
    }
  };
}

describe('Admin user block/unblock access control', () => {
  const previousJwtSecret = process.env.JWT_SECRET;
  let server;
  let baseUrl;
  let storage;

  before(async () => {
    process.env.JWT_SECRET = 'test-jwt-secret-for-user-access-control';
    storage = createInMemoryStorage();

    const authenticateToken = createAuthenticateToken(
      (id) => storage.getUserById(id),
      verifyToken
    );
    const requireAdmin = createRequireAdmin((id) => storage.getUserById(id));

    const app = express();
    app.use(express.json());
    app.post('/api/auth/login', createLoginHandler({ storage, generateToken }));
    app.get('/api/auth/me', authenticateToken, (req, res) => {
      res.json({ ...req.user, isAdmin: req.user.role === 'admin' });
    });
    app.patch(
      '/api/admin/users/:id/status',
      authenticateToken,
      requireAdmin,
      createUpdateUserStatusHandler({ storage })
    );

    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    if (previousJwtSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = previousJwtSecret;
    }
  });

  async function requestJson(path, { method = 'GET', token, body } = {}) {
    const headers = { 'Content-Type': 'application/json' };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    const response = await fetch(`${baseUrl}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined
    });
    const data = await response.json();
    return { status: response.status, data };
  }

  test('rejects unauthenticated and non-admin requests to change user status', async () => {
    const unauth = await requestJson(`/api/admin/users/${USER_ID}/status`, {
      method: 'PATCH',
      body: { isActive: false }
    });
    assert.equal(unauth.status, 401);

    const userLogin = await requestJson('/api/auth/login', {
      method: 'POST',
      body: { email: 'member@example.com', password: 'member-password' }
    });
    assert.equal(userLogin.status, 200);

    const nonAdmin = await requestJson(`/api/admin/users/${USER_ID}/status`, {
      method: 'PATCH',
      token: userLogin.data.token,
      body: { isActive: false }
    });
    assert.equal(nonAdmin.status, 403);
    assert.equal(nonAdmin.data.error, 'Admin access required');
  });

  test('prevents admins from blocking admin accounts and validates input', async () => {
    const adminLogin = await requestJson('/api/auth/login', {
      method: 'POST',
      body: { email: 'admin@example.com', password: 'admin-password' }
    });
    assert.equal(adminLogin.status, 200);
    const adminToken = adminLogin.data.token;

    const selfBlock = await requestJson(`/api/admin/users/${ADMIN_ID}/status`, {
      method: 'PATCH',
      token: adminToken,
      body: { isActive: false }
    });
    assert.equal(selfBlock.status, 403);

    const otherAdminBlock = await requestJson(`/api/admin/users/${OTHER_ADMIN_ID}/status`, {
      method: 'PATCH',
      token: adminToken,
      body: { isActive: false }
    });
    assert.equal(otherAdminBlock.status, 403);

    const invalidPayload = await requestJson(`/api/admin/users/${USER_ID}/status`, {
      method: 'PATCH',
      token: adminToken,
      body: { isActive: 'no' }
    });
    assert.equal(invalidPayload.status, 400);

    const invalidId = await requestJson('/api/admin/users/not-an-object-id/status', {
      method: 'PATCH',
      token: adminToken,
      body: { isActive: false }
    });
    assert.equal(invalidId.status, 400);
  });

  test('blocking a user invalidates their existing session and blocks new logins until unblocked', async () => {
    const adminLogin = await requestJson('/api/auth/login', {
      method: 'POST',
      body: { email: 'admin@example.com', password: 'admin-password' }
    });
    const adminToken = adminLogin.data.token;

    const memberLogin = await requestJson('/api/auth/login', {
      method: 'POST',
      body: { email: 'member@example.com', password: 'member-password' }
    });
    assert.equal(memberLogin.status, 200);
    const existingMemberToken = memberLogin.data.token;

    // Active member can access protected routes with their token
    const meBefore = await requestJson('/api/auth/me', { token: existingMemberToken });
    assert.equal(meBefore.status, 200);
    assert.equal(meBefore.data.isActive, true);

    // Admin blocks the member
    const blockResponse = await requestJson(`/api/admin/users/${USER_ID}/status`, {
      method: 'PATCH',
      token: adminToken,
      body: { isActive: false }
    });
    assert.equal(blockResponse.status, 200);
    assert.equal(blockResponse.data.success, true);
    assert.equal(blockResponse.data.user.isActive, false);

    // Existing valid token is immediately rejected
    const meWhileBlocked = await requestJson('/api/auth/me', { token: existingMemberToken });
    assert.equal(meWhileBlocked.status, 401);
    assert.equal(meWhileBlocked.data.error, BLOCKED_ACCOUNT_MESSAGE);

    // New login attempt is also rejected
    const loginWhileBlocked = await requestJson('/api/auth/login', {
      method: 'POST',
      body: { email: 'member@example.com', password: 'member-password' }
    });
    assert.equal(loginWhileBlocked.status, 401);
    assert.equal(loginWhileBlocked.data.error, BLOCKED_ACCOUNT_MESSAGE);

    // Admin unblocks the member
    const unblockResponse = await requestJson(`/api/admin/users/${USER_ID}/status`, {
      method: 'PATCH',
      token: adminToken,
      body: { isActive: true }
    });
    assert.equal(unblockResponse.status, 200);
    assert.equal(unblockResponse.data.success, true);
    assert.equal(unblockResponse.data.user.isActive, true);

    // Member can log in and access protected routes again
    const loginAfterUnblock = await requestJson('/api/auth/login', {
      method: 'POST',
      body: { email: 'member@example.com', password: 'member-password' }
    });
    assert.equal(loginAfterUnblock.status, 200);
    assert.ok(loginAfterUnblock.data.token);

    const meAfterUnblock = await requestJson('/api/auth/me', { token: loginAfterUnblock.data.token });
    assert.equal(meAfterUnblock.status, 200);
    assert.equal(meAfterUnblock.data.isActive, true);
  });
});
