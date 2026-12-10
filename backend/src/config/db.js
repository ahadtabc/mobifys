// Database Config: connect Mongoose to MongoDB on startup

import mongoose from 'mongoose';
import { env } from './env.js';

// --- Connection ---
const connectDB = async () => {
  try {
    const conn = await mongoose.connect(env.mongoUri);
    console.log(`MongoDB Connected: ${conn.connection.host}`);
  } catch (error) {
    console.error(`MongoDB Connection Error: ${error.message}`);
    process.exit(1);
  }
};

export default connectDB;
