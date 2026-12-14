import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  createGetUserWithdrawalsHandler,
  formatUserWithdrawal
} from '../server/withdrawalHistory.js';

function createMockRes() {
  return {
    statusCode: 200,
    headers: {},
    body: null,
    set(headers) {
      this.headers = { ...this.headers, ...headers };
      return this;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    }
  };
}

describe('GET /api/withdrawals user withdrawal history', () => {
  test('returns only the signed-in user withdrawals sorted newest first', async () => {
    const requestedUserIds = [];
    const storage = {
      async getWithdrawalsByUserId(userId) {
        requestedUserIds.push(userId);
        return [
          {
            _id: 'w-oldest',
            userId,
            requestedAmount: 50,
            serviceCharge: 2.5,
            amount: 47.5,
            method: 'USDT BEP-20',
            walletAddress: '0xoldest',
            status: 'approved',
            otpVerified: true,
            otpVerifiedAt: new Date('2026-12-01T10:05:00Z'),
            adminNotes: 'Processed',
            adminActionAt: new Date('2026-12-01T12:00:00Z'),
            adminActionBy: 'admin-123',
            createdAt: new Date('2026-12-01T10:00:00Z'),
            updatedAt: new Date('2026-12-01T12:00:00Z')
          },
          {
            _id: 'w-newest',
            userId,
            requestedAmount: 100,
            serviceCharge: 5,
            amount: 95,
            method: 'USDT BEP-20',
            walletAddress: '0xnewest',
            status: 'pending_admin',
            otpVerified: true,
            otpVerifiedAt: new Date('2026-12-10T09:05:00Z'),
            createdAt: new Date('2026-12-10T09:00:00Z'),
            updatedAt: new Date('2026-12-10T09:05:00Z')
          },
          {
            _id: 'w-middle',
            userId,
            requestedAmount: 20,
            serviceCharge: 1,
            amount: 19,
            method: 'USDT BEP-20',
            walletAddress: '0xmiddle',
            status: 'rejected',
            otpVerified: true,
            adminNotes: 'Invalid wallet',
            createdAt: new Date('2026-12-05T08:00:00Z'),
            updatedAt: new Date('2026-12-05T11:00:00Z')
          }
        ];
      }
    };

    const handler = createGetUserWithdrawalsHandler({ storage });
    const req = { userId: 'user-42' };
    const res = createMockRes();

    await handler(req, res);

    assert.equal(res.statusCode, 200);
    assert.deepEqual(requestedUserIds, ['user-42']);
    assert.match(res.headers['Cache-Control'], /no-store/);
    assert.equal(res.body.length, 3);
    assert.deepEqual(
      res.body.map((w) => w._id),
      ['w-newest', 'w-middle', 'w-oldest']
    );

    assert.equal(res.body[0].requestedAmount, 100);
    assert.equal(res.body[0].amount, 95);
    assert.equal(res.body[0].netAmount, 95);
    assert.equal(res.body[0].method, 'USDT BEP-20');
    assert.equal(res.body[0].status, 'pending_admin');
    assert.equal(res.body[2].adminNotes, 'Processed');
    assert.equal('adminActionBy' in res.body[2], false);
  });

  test('returns an empty array when the user has no withdrawals', async () => {
    const storage = {
      async getWithdrawalsByUserId() {
        return [];
      }
    };

    const handler = createGetUserWithdrawalsHandler({ storage });
    const res = createMockRes();

    await handler({ userId: 'user-empty' }, res);

    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.body, []);
  });

  test('returns 500 when fetching withdrawals fails', async () => {
    const storage = {
      async getWithdrawalsByUserId() {
        throw new Error('DB unavailable');
      }
    };

    const handler = createGetUserWithdrawalsHandler({ storage });
    const res = createMockRes();

    await handler({ userId: 'user-err' }, res);

    assert.equal(res.statusCode, 500);
    assert.deepEqual(res.body, { error: 'Failed to fetch withdrawals' });
  });

  test('formatUserWithdrawal handles Mongoose-like documents with toObject()', () => {
    const doc = {
      toObject() {
        return {
          _id: 'w-doc',
          requestedAmount: 10,
          serviceCharge: 0.5,
          amount: 9.5,
          method: 'USDT BEP-20',
          walletAddress: '0xabc',
          status: 'pending_otp',
          otpVerified: false,
          createdAt: new Date('2026-12-14T00:00:00Z'),
          updatedAt: new Date('2026-12-14T00:00:00Z')
        };
      }
    };

    const formatted = formatUserWithdrawal(doc);
    assert.equal(formatted._id, 'w-doc');
    assert.equal(formatted.netAmount, 9.5);
    assert.equal(formatted.otpVerified, false);
    assert.equal(formatted.adminNotes, '');
  });
});
