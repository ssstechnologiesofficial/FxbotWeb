import mongoose from 'mongoose';
import connectDB, {
  User,
  Investment,
  Transaction,
  Deposit,
  Withdrawal,
  OTP
} from '../server/database.js';
import { ObjectStorageService, ObjectNotFoundError } from '../server/objectStorage.js';

const CONFIRM_FLAG = '--confirm-fresh-start';
const isConfirmed = process.argv.includes(CONFIRM_FLAG);

const ADMIN_FINANCIAL_RESET = {
  referralCount: 0,
  parent: null,
  children: [],
  level1Count: 0,
  level2Count: 0,
  level3Count: 0,
  level4Count: 0,
  level5Count: 0,
  totalEarnings: 0,
  level1Earnings: 0,
  level2Earnings: 0,
  level3Earnings: 0,
  level4Earnings: 0,
  level5Earnings: 0,
  totalInvestmentAmount: 0,
  directIncome: 0,
  fsIncome: 0,
  smartLineIncome: 0,
  walletBalance: 0,
  totalWithdrawn: 0,
  dailyFsIncome: 0
};

async function collectCounts() {
  const [
    totalUsers,
    adminUsers,
    activeAdminUsers,
    nonAdminUsers,
    investments,
    transactions,
    deposits,
    withdrawals,
    otps
  ] = await Promise.all([
    User.countDocuments({}),
    User.countDocuments({ role: 'admin' }),
    User.countDocuments({ role: 'admin', isActive: true }),
    User.countDocuments({ role: { $ne: 'admin' } }),
    Investment.countDocuments({}),
    Transaction.countDocuments({}),
    Deposit.countDocuments({}),
    Withdrawal.countDocuments({}),
    OTP.countDocuments({})
  ]);

  return {
    totalUsers,
    adminUsers,
    activeAdminUsers,
    nonAdminUsers,
    investments,
    transactions,
    deposits,
    withdrawals,
    otps
  };
}

async function deleteDepositReceipts(screenshotPaths) {
  const summary = {
    referenced: screenshotPaths.length,
    deleted: 0,
    notFound: 0,
    skippedInvalid: 0,
    failed: 0
  };

  if (screenshotPaths.length === 0) {
    return summary;
  }

  if (!process.env.PRIVATE_OBJECT_DIR) {
    summary.skippedInvalid = screenshotPaths.length;
    return summary;
  }

  const objectStorageService = new ObjectStorageService();

  for (const rawPath of screenshotPaths) {
    if (typeof rawPath !== 'string' || !rawPath.startsWith('/deposits/')) {
      summary.skippedInvalid++;
      continue;
    }

    try {
      const file = await objectStorageService.getDepositScreenshotFile(rawPath);
      await file.delete();
      summary.deleted++;
    } catch (error) {
      if (error instanceof ObjectNotFoundError) {
        summary.notFound++;
      } else {
        summary.failed++;
        console.error('Failed to delete deposit receipt object:', error?.message || error);
      }
    }
  }

  return summary;
}

try {
  await connectDB();

  const target = {
    host: mongoose.connection.host,
    databaseName: mongoose.connection.name
  };

  const before = await collectCounts();
  const depositScreenshotDocs = await Deposit.find(
    { screenshotPath: { $exists: true, $ne: null, $ne: '' } },
    { screenshotPath: 1, _id: 0 }
  ).lean();
  const screenshotPaths = [...new Set(depositScreenshotDocs.map((d) => d.screenshotPath).filter(Boolean))];

  if (!isConfirmed) {
    console.log(JSON.stringify({
      mode: 'dry-run',
      target,
      before,
      depositReceiptsReferenced: screenshotPaths.length,
      message: `No data was modified. Re-run with ${CONFIRM_FLAG} to execute the fresh start.`
    }, null, 2));
    process.exit(0);
  }

  if (before.activeAdminUsers < 1) {
    throw new Error('Aborting reset: no active admin account found in target database');
  }

  const receipts = await deleteDepositReceipts(screenshotPaths);

  const [
    nonAdminResult,
    investmentResult,
    transactionResult,
    depositResult,
    withdrawalResult,
    otpResult
  ] = await Promise.all([
    User.deleteMany({ role: { $ne: 'admin' } }),
    Investment.deleteMany({}),
    Transaction.deleteMany({}),
    Deposit.deleteMany({}),
    Withdrawal.deleteMany({}),
    OTP.deleteMany({})
  ]);

  const adminResetResult = await User.updateMany(
    { role: 'admin' },
    { $set: ADMIN_FINANCIAL_RESET }
  );

  const after = await collectCounts();
  const adminsAfter = await User.find({ role: 'admin' })
    .select('role isActive referralCount children totalEarnings totalInvestmentAmount directIncome fsIncome smartLineIncome walletBalance totalWithdrawn dailyFsIncome level1Count level2Count level3Count level4Count level5Count level1Earnings level2Earnings level3Earnings level4Earnings level5Earnings')
    .lean();

  const adminFieldsZeroed = adminsAfter.length > 0 && adminsAfter.every((admin) => (
    admin.isActive === true
    && admin.referralCount === 0
    && Array.isArray(admin.children) && admin.children.length === 0
    && admin.totalEarnings === 0
    && admin.totalInvestmentAmount === 0
    && admin.directIncome === 0
    && admin.fsIncome === 0
    && admin.smartLineIncome === 0
    && admin.walletBalance === 0
    && admin.totalWithdrawn === 0
    && admin.dailyFsIncome === 0
    && admin.level1Count === 0 && admin.level2Count === 0 && admin.level3Count === 0 && admin.level4Count === 0 && admin.level5Count === 0
    && admin.level1Earnings === 0 && admin.level2Earnings === 0 && admin.level3Earnings === 0 && admin.level4Earnings === 0 && admin.level5Earnings === 0
  ));

  const collectionsPurged = (
    after.nonAdminUsers === 0
    && after.investments === 0
    && after.transactions === 0
    && after.deposits === 0
    && after.withdrawals === 0
    && after.otps === 0
    && after.activeAdminUsers >= 1
  );

  console.log(JSON.stringify({
    mode: 'executed',
    target,
    before,
    deleted: {
      nonAdminUsers: nonAdminResult.deletedCount,
      investments: investmentResult.deletedCount,
      transactions: transactionResult.deletedCount,
      deposits: depositResult.deletedCount,
      withdrawals: withdrawalResult.deletedCount,
      otps: otpResult.deletedCount
    },
    receipts,
    adminAccountsReset: adminResetResult.modifiedCount,
    after,
    verification: {
      collectionsPurged,
      adminPreservedAndZeroed: adminFieldsZeroed
    }
  }, null, 2));

  if (!collectionsPurged || !adminFieldsZeroed) {
    throw new Error('Fresh-start post-reset verification failed');
  }
} finally {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect().catch(() => {});
  }
}
