// Database Config: connect Mongoose to MongoDB on startup

import mongoose from 'mongoose';
import { env } from './env.js';

// --- Connection ---
const MONGO_OPTIONS = {
  maxPoolSize: 20,
  minPoolSize: 5,
  serverSelectionTimeoutMS: 5000,
  socketTimeoutMS: 30000,
  maxIdleTimeMS: 60000,
};

const connectDB = async () => {
  try {
    const conn = await mongoose.connect(env.mongoUri, MONGO_OPTIONS);
    console.log(`MongoDB Connected: ${conn.connection.host}`);
  } catch (error) {
    console.error(`MongoDB Connection Error: ${error.message}`);
    process.exit(1);
  }
};

export const disconnectDB = async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect().catch(() => {});
  }
};

export default connectDB;
