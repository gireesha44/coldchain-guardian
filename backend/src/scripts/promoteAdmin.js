import mongoose from 'mongoose';
import '../config/env.js';
import User from '../models/User.js';

async function promoteAdmin() {
  if (process.env.NODE_ENV !== 'development') {
    console.error(
      `[SeedAdmin] Refusing to run outside development mode (NODE_ENV="${process.env.NODE_ENV || 'unset'}").`
    );
    process.exit(1);
  }

  const rawEmail = process.argv[2];
  if (!rawEmail || typeof rawEmail !== 'string' || rawEmail.trim() === '') {
    console.error('Usage: npm run seed:admin -- <user-email>');
    process.exit(1);
  }

  if (!process.env.MONGODB_URI) {
    console.error('[SeedAdmin] MONGODB_URI is not configured.');
    process.exit(1);
  }

  const email = rawEmail.trim().toLowerCase();

  try {
    await mongoose.connect(process.env.MONGODB_URI);

    const user = await User.findOne({ email });
    if (!user) {
      console.error(
        `[SeedAdmin] No registered user found for ${email}. Register via POST /api/auth/register first.`
      );
      process.exitCode = 1;
      return;
    }

    if (user.role === 'ADMIN') {
      console.log(`[SeedAdmin] ${user.email} is already an ADMIN.`);
      return;
    }

    user.role = 'ADMIN';
    await user.save();
    console.log(`[SeedAdmin] Promoted ${user.email} to ADMIN.`);
  } finally {
    await mongoose.disconnect();
  }
}

promoteAdmin().catch((error) => {
  console.error('[SeedAdmin] Failed:', error?.message || 'Unknown error');
  process.exit(1);
});
