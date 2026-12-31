// Server Entry Point: validate auth env, connect DB, start HTTP server

import { assertAuthEnv, env } from './src/config/env.js';
import connectDB, { disconnectDB } from './src/config/db.js';
import app from './src/app.js';
import { cancelExpiredUnpaidRazorpayOrders } from './src/services/shopping/orderService.js';
import { processMatureReferralRewards } from './src/services/account/referralRewardService.js';
import { purgeExpiredDeletedUsers } from './src/services/account/accountDeletionService.js';

// --- Startup ---
// Await the DB connection before listening so /api/health never reports
// success against a not-yet-connected database.
assertAuthEnv();
await connectDB();

const server = app.listen(env.port, () => {
  console.log(`Server running on http://localhost:${env.port}`);
});

server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`Port ${env.port} is already in use. Stop the other process and retry.`);
    process.exit(1);
  }
  console.error('Server error:', error);
});

cancelExpiredUnpaidRazorpayOrders().catch((err) => {
  console.error('Failed to cancel expired unpaid orders on startup:', err.message);
});

processMatureReferralRewards().catch((err) => {
  console.error('Failed to process referral rewards on startup:', err.message);
});

purgeExpiredDeletedUsers().catch((err) => {
  console.error('Failed to purge expired deleted users on startup:', err.message);
});

setInterval(() => {
  cancelExpiredUnpaidRazorpayOrders().catch((err) => {
    console.error('Scheduled unpaid order cleanup failed:', err.message);
  });
  processMatureReferralRewards().catch((err) => {
    console.error('Scheduled referral reward processing failed:', err.message);
  });
  purgeExpiredDeletedUsers().catch((err) => {
    console.error('Scheduled deleted user purge failed:', err.message);
  });
}, 15 * 60 * 1000).unref();

// --- Graceful Shutdown ---
let shuttingDown = false;
const shutdown = async (signal) => {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`Received ${signal}, shutting down...`);
  server.close(async () => {
    await disconnectDB();
    process.exit(0);
  });
  // Immediately close open keep-alive and SSE (/api/products/events) sockets so
  // `node --watch` restarts cleanly without waiting for the 10s force-exit timeout.
  server.closeAllConnections?.();
  // Force-exit if connections hang.
  setTimeout(() => process.exit(1), 10000).unref();
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled Rejection:', reason);
  shutdown('unhandledRejection');
});

process.on('uncaughtException', (error) => {
  console.error('Uncaught Exception:', error);
  shutdown('uncaughtException');
});
