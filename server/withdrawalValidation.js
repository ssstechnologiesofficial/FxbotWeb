export const MIN_WITHDRAWAL_AMOUNT = 10;
export const WITHDRAWAL_SERVICE_CHARGE_RATE = 0.05;
export const MIN_WITHDRAWAL_NET_AMOUNT = Number(
  (MIN_WITHDRAWAL_AMOUNT * (1 - WITHDRAWAL_SERVICE_CHARGE_RATE)).toFixed(2)
);
export const ALLOWED_WITHDRAWAL_METHOD = 'USDT BEP-20';
export const ALLOWED_WITHDRAWAL_METHODS = [ALLOWED_WITHDRAWAL_METHOD];

export function validateWithdrawalRequest({ amount, method, walletAddress } = {}) {
  const parsedAmount = typeof amount === 'number' ? amount : Number(amount);

  if (!Number.isFinite(parsedAmount) || parsedAmount < MIN_WITHDRAWAL_AMOUNT) {
    return {
      ok: false,
      error: `Minimum withdrawal amount is $${MIN_WITHDRAWAL_AMOUNT}`
    };
  }

  const normalizedMethod = typeof method === 'string' ? method.trim() : '';
  const normalizedWalletAddress = typeof walletAddress === 'string' ? walletAddress.trim() : '';

  if (!normalizedMethod || !normalizedWalletAddress) {
    return {
      ok: false,
      error: 'Method and wallet address are required'
    };
  }

  if (!ALLOWED_WITHDRAWAL_METHODS.includes(normalizedMethod)) {
    return {
      ok: false,
      error: `Only ${ALLOWED_WITHDRAWAL_METHOD} withdrawals are supported`
    };
  }

  const serviceCharge = Number((parsedAmount * WITHDRAWAL_SERVICE_CHARGE_RATE).toFixed(2));
  const netAmount = Number((parsedAmount - serviceCharge).toFixed(2));

  return {
    ok: true,
    amount: parsedAmount,
    serviceCharge,
    netAmount,
    method: normalizedMethod,
    walletAddress: normalizedWalletAddress
  };
}
