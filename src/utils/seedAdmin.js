/**
 * One-off script to create the first admin user.
 * Usage: npm run seed:admin -- "Admin Name" admin@example.com StrongPass123
 */
require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/User');

const [, , name, email, password] = process.argv;

(async () => {
  if (!name || !email || !password) {
    console.log('Usage: npm run seed:admin -- "Admin Name" admin@example.com StrongPass123');
    process.exit(1);
  }

  await mongoose.connect(process.env.MONGO_URI);

  const existing = await User.findOne({ email });
  if (existing) {
    existing.role = 'admin';
    await existing.save();
    console.log(`Existing user ${email} promoted to admin.`);
  } else {
    await User.create({ name, email, password, role: 'admin' });
    console.log(`Admin user ${email} created.`);
  }

  await mongoose.disconnect();
})();
