// Transaction Helpers: run multi-document writes atomically when the
// deployment supports it (replica set / Atlas), otherwise run directly so
// local standalone MongoDB keeps working. Detection is cached per process.

import mongoose from 'mongoose';

let replicaSetSupportPromise = null;

const detectTransactionSupport = async () => {
  try {
    if (mongoose.connection.readyState !== 1 || !mongoose.connection.db) {
      return false;
    }
    const hello = await mongoose.connection.db.admin().command({ hello: 1 });
    return Boolean(hello?.setName);
  } catch {
    return false;
  }
};

export const supportsTransactions = () => {
  if (!replicaSetSupportPromise) {
    replicaSetSupportPromise = detectTransactionSupport();
  }
  return replicaSetSupportPromise;
};

// Runs `fn(session)` inside a transaction when supported; `fn(null)`
// otherwise. Callers must pass `session` to every write inside `fn`.
export const runInTransaction = async (fn) => {
  if (!(await supportsTransactions())) {
    return fn(null);
  }

  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await fn(session);
    });
    return result;
  } finally {
    await session.endSession().catch(() => {});
  }
};
