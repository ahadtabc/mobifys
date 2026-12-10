// Seed Admin: create default admin user and clean customer fields

import bcrypt from 'bcryptjs';
import './src/config/env.js';
import connectDB from './src/config/db.js';
import User from './src/models/User.js';

// --- Seeding Logic ---
const seedData = async () => {
  try {
    await connectDB();

    const adminEmail = 'admin@mobifys.in';
    let admin = await User.findOne({ email: adminEmail });

    if (!admin) {
      const passwordHash = await bcrypt.hash('Admin@123', 10);
      admin = await User.create({
        name: 'Admin User',
        email: adminEmail,
        phone: '+91 9074243208',
        passwordHash,
        role: 'admin',
      });
      console.log('Admin created: admin@mobifys.in / Admin@123');
    } else {
      if (admin.role !== 'admin') {
        throw new Error(`${adminEmail} exists but is not an administrator`);
      }
      console.log('Admin already exists.');
    }

    await User.collection.updateOne(
      { _id: admin._id },
      {
        $unset: {
          referralCode: '',
          isBlocked: '',
          mustChangePassword: '',
          googleId: '',
          wishlist: '',
          referredBy: '',
          walletBalance: '',
          status: '',
        },
      }
    );

    process.exit(0);
  } catch (error) {
    console.error('Seeder Error:', error);
    process.exit(1);
  }
};

seedData();
