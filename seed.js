/**
 * سكريبت الإعداد الأولي
 * يُنشئ: حساب المسؤول + الكورسات الافتراضية
 * الاستخدام: node seed.js
 */
require('dotenv').config();
const mongoose = require('mongoose');
const User = require('./models/User');
const Course = require('./models/Course');
const connectDB = require('./config/db');

const seed = async () => {
  await connectDB();

  // ===== حذف البيانات القديمة =====
  await User.deleteMany({ role: 'admin' });
  await Course.deleteMany({});
  console.log('🧹 تم مسح البيانات القديمة');

  // ===== إنشاء المسؤول =====
  const admin = await User.create({
    name: 'المسؤول',
    email: 'admin@academy.com',
    password: 'Admin@1234',
    role: 'admin',
  });
  console.log(`✅ تم إنشاء المسؤول: ${admin.email} / Admin@1234`);

  // ===== إنشاء الكورسات الافتراضية =====
  await Course.insertMany([
    {
      name: 'كورس المتروّي',
      description: 'مصمم للطلاب ذوي التفكير التأملي الدقيق — يُعمّق الفهم والتحليل.',
      targetType: 'slow',
    },
    {
      name: 'كورس المتسرع',
      description: 'مصمم للطلاب سريعي الاستجابة — يُطوّر الدقة ويقلّل الأخطاء الاندفاعية.',
      targetType: 'fast',
    },
  ]);
  console.log('✅ تم إنشاء الكورسات الافتراضية');

  console.log('\n🎉 الإعداد اكتمل! يمكنك الآن تشغيل الخادم.');
  process.exit(0);
};

seed().catch((err) => {
  console.error('❌ خطأ:', err.message);
  process.exit(1);
});
