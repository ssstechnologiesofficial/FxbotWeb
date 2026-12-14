import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import mongoose from 'mongoose';
import {
  ALLOWED_WITHDRAWAL_METHOD,
  MIN_WITHDRAWAL_AMOUNT,
  MIN_WITHDRAWAL_NET_AMOUNT,
  validateWithdrawalRequest
} from '../server/withdrawalValidation.js';
import { Withdrawal } from '../server/database.js';

describe('Withdrawal $10 minimum and USDT BEP-20 validation', () => {
  test('rejects amounts below the $10 minimum', () => {
    for (const amount of [undefined, null, '', 0, -10, 5, 9.99]) {
      const result = validateWithdrawalRequest({
        amount,
        method: ALLOWED_WITHDRAWAL_METHOD,
        walletAddress: '0x1234567890abcdef'
      });
      assert.equal(result.ok, false);
      assert.equal(result.error, 'Minimum withdrawal amount is $10');
    }
  });

  test('accepts the exact $10 minimum and computes the 5% service charge', () => {
    const result = validateWithdrawalRequest({
      amount: 10,
      method: ALLOWED_WITHDRAWAL_METHOD,
      walletAddress: ' 0x1234567890abcdef '
    });

    assert.equal(result.ok, true);
    assert.equal(result.amount, MIN_WITHDRAWAL_AMOUNT);
    assert.equal(result.serviceCharge, 0.5);
    assert.equal(result.netAmount, MIN_WITHDRAWAL_NET_AMOUNT);
    assert.equal(result.method, 'USDT BEP-20');
    assert.equal(result.walletAddress, '0x1234567890abcdef');
  });

  test('rejects non-BEP-20 withdrawal methods and missing wallet addresses', () => {
    for (const badMethod of ['USDT TRC-20', 'USDT ERC-20', 'Bitcoin', 'BEP20']) {
      const result = validateWithdrawalRequest({
        amount: 25,
        method: badMethod,
        walletAddress: '0x1234567890abcdef'
      });
      assert.equal(result.ok, false);
      assert.equal(result.error, 'Only USDT BEP-20 withdrawals are supported');
    }

    const missingWallet = validateWithdrawalRequest({
      amount: 25,
      method: ALLOWED_WITHDRAWAL_METHOD,
      walletAddress: '   '
    });
    assert.equal(missingWallet.ok, false);
    assert.equal(missingWallet.error, 'Method and wallet address are required');
  });

  test('Mongoose Withdrawal schema accepts a $10 BEP-20 withdrawal and rejects invalid amounts or methods', async () => {
    const userId = new mongoose.Types.ObjectId();

    const validDoc = new Withdrawal({
      userId,
      requestedAmount: 10,
      serviceCharge: 0.5,
      amount: 9.5,
      method: 'USDT BEP-20',
      walletAddress: '0x1234567890abcdef'
    });
    await validDoc.validate();

    const belowMinDoc = new Withdrawal({
      userId,
      requestedAmount: 9.99,
      serviceCharge: 0.5,
      amount: 9.49,
      method: 'USDT BEP-20',
      walletAddress: '0x1234567890abcdef'
    });
    await assert.rejects(
      () => belowMinDoc.validate(),
      (error) => Boolean(error?.errors?.requestedAmount && error?.errors?.amount)
    );

    const wrongMethodDoc = new Withdrawal({
      userId,
      requestedAmount: 20,
      serviceCharge: 1,
      amount: 19,
      method: 'USDT TRC-20',
      walletAddress: 'T1234567890abcdef'
    });
    await assert.rejects(
      () => wrongMethodDoc.validate(),
      (error) => Boolean(error?.errors?.method)
    );
  });
});
