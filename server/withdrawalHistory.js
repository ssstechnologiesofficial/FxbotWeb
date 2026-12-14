export function formatUserWithdrawal(withdrawal) {
  const raw = typeof withdrawal?.toObject === 'function' ? withdrawal.toObject() : withdrawal;

  return {
    _id: raw._id,
    requestedAmount: raw.requestedAmount,
    serviceCharge: raw.serviceCharge,
    amount: raw.amount,
    netAmount: raw.amount,
    method: raw.method,
    walletAddress: raw.walletAddress,
    status: raw.status,
    otpVerified: Boolean(raw.otpVerified),
    otpVerifiedAt: raw.otpVerifiedAt || null,
    adminNotes: raw.adminNotes || '',
    adminActionAt: raw.adminActionAt || null,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt
  };
}

function getTimestamp(value) {
  const time = value ? new Date(value).getTime() : 0;
  return Number.isFinite(time) ? time : 0;
}

export function createGetUserWithdrawalsHandler({ storage }) {
  return async (req, res) => {
    try {
      res.set({
        'Cache-Control': 'no-cache, no-store, must-revalidate, max-age=0',
        'Pragma': 'no-cache',
        'Expires': '0'
      });

      const withdrawals = await storage.getWithdrawalsByUserId(req.userId);
      const sortedWithdrawals = [...withdrawals].sort(
        (a, b) => getTimestamp(b.createdAt) - getTimestamp(a.createdAt)
      );

      res.json(sortedWithdrawals.map(formatUserWithdrawal));
    } catch (error) {
      console.error('Get withdrawals error:', error);
      res.status(500).json({ error: 'Failed to fetch withdrawals' });
    }
  };
}
