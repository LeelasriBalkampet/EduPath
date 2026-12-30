require('dotenv').config();
const mongoose = require('mongoose');
const User = require('./models/User.cjs');
(async () => {
    const { ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NAME } = process.env;
    if (!ADMIN_EMAIL || !ADMIN_PASSWORD || ADMIN_PASSWORD.length < 12) throw new Error('Supply ADMIN_EMAIL and a private ADMIN_PASSWORD of at least 12 characters.');
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/edupath');
    if (await User.exists({ email: ADMIN_EMAIL.trim().toLowerCase() })) throw new Error('Account already exists; no changes made.');
    await User.create({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD, name: ADMIN_NAME || 'EduPath Admin', role: 'admin' });
    console.log('Administrator created.');
})().catch(e => { console.error(e.message); process.exitCode = 1; }).finally(() => mongoose.disconnect());
