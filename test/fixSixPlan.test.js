import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  FIXSIX_DAILY_RATE,
  FIXSIX_LOCK_MONTHS,
  FIXSIX_MONTHLY_RATE,
  FIXSIX_RETURN_MULTIPLIER,
  FIXSIX_WEEKDAYS_PER_MONTH,
  calculateDailyFSIncomePayout,
  createFixSixUnlockDate
} from '../server/investmentService.js';

describe('FixSix 10% / 20-month plan calculations', () => {
  test('uses 10% monthly rate across 22 weekdays, 20-month lock, and 2x interest cap', () => {
    assert.equal(FIXSIX_MONTHLY_RATE, 0.10);
    assert.equal(FIXSIX_WEEKDAYS_PER_MONTH, 22);
    assert.equal(FIXSIX_DAILY_RATE, 0.004545);
    assert.equal(FIXSIX_LOCK_MONTHS, 20);
    assert.equal(FIXSIX_RETURN_MULTIPLIER, 2);
  });

  test('computes unlock date 20 months after investment creation without mutating input', () => {
    const start = new Date('2026-01-15T12:00:00.000Z');
    const unlock = createFixSixUnlockDate(start);

    assert.equal(start.toISOString(), '2026-01-15T12:00:00.000Z');
    assert.equal(unlock.getUTCFullYear(), 2027);
    assert.equal(unlock.getUTCMonth(), 8); // September (0-indexed)
    assert.equal(unlock.getUTCDate(), 15);
  });

  test('credits 0.4545% of principal per weekday while below the 2x interest cap', () => {
    const investment = {
      amount: 1000,
      dailyFsRate: FIXSIX_DAILY_RATE,
      remainingReturns: 2000,
      totalReturns: 0
    };

    const payout = calculateDailyFSIncomePayout(investment);
    assert.equal(payout.creditAmount, 4.545);
    assert.equal(payout.nextRemainingReturns, 1995.455);
    assert.equal(payout.nextTotalReturns, 4.545);
    assert.equal(payout.completed, false);
  });

  test('clamps the final weekday payout so cumulative withdrawable interest reaches exactly 2x principal', () => {
    const principal = 500;
    const cap = principal * FIXSIX_RETURN_MULTIPLIER;
    const investment = {
      amount: principal,
      dailyFsRate: FIXSIX_DAILY_RATE,
      remainingReturns: cap,
      totalReturns: 0
    };

    let days = 0;
    let completed = false;

    while (!completed && days < 500) {
      const payout = calculateDailyFSIncomePayout(investment);
      assert.ok(payout.creditAmount > 0, 'credit must be positive while remainingReturns > 0');
      assert.ok(payout.nextTotalReturns <= cap, 'cumulative interest must never exceed 2x principal');
      investment.remainingReturns = payout.nextRemainingReturns;
      investment.totalReturns = payout.nextTotalReturns;
      completed = payout.completed;
      days++;
    }

    assert.equal(completed, true);
    assert.equal(days, 441); // 440 full weekdays + 1 clamped final remainder
    assert.equal(investment.remainingReturns, 0);
    assert.equal(investment.totalReturns, cap);

    // Subsequent call after completion credits 0
    const afterCompletion = calculateDailyFSIncomePayout(investment);
    assert.equal(afterCompletion.creditAmount, 0);
    assert.equal(afterCompletion.completed, true);
  });
});
