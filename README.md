# 🎓 أكاديمية المعرفة — MFFT Platform

منصة تعليمية متكاملة تعتمد على اختبار تطابق الأشكال المألوفة (MFFT) لتصنيف الطلاب وتوجيههم للكورس المناسب.

---

## 🗂️ هيكل المشروع

```
academy/
├── backend/
│   ├── config/
│   │   └── db.js              ← الاتصال بـ MongoDB
│   ├── middleware/
│   │   └── auth.js            ← JWT حماية المسارات
│   ├── models/
│   │   ├── User.js            ← نموذج الطالب والمسؤول
│   │   ├── Question.js        ← نموذج أسئلة الاختبار
│   │   └── Course.js          ← نموذج الكورسات
│   ├── routes/
│   │   ├── auth.js            ← تسجيل الدخول والتسجيل
│   │   ├── test.js            ← الاختبار وإرسال النتائج
│   │   └── admin.js           ← إدارة الطلاب والأسئلة والكورسات
│   ├── server.js              ← نقطة دخول الخادم
│   ├── seed.js                ← إعداد البيانات الأولية
│   ├── .env.example           ← نموذج متغيرات البيئة
│   └── package.json
├── frontend/
│   ├── css/
│   │   └── style.css          ← جميع الأنماط
│   ├── js/
│   │   ├── config.js          ← رابط الـ API
│   │   ├── api.js             ← دوال التواصل مع الـ API
│   │   └── app.js             ← المنطق الكامل للتطبيق
│   └── index.html             ← الصفحة الرئيسية (SPA)
├── uploads/
│   └── questions/             ← صور الأسئلة المرفوعة
└── README.md
```

---

## ⚡ خطوات التشغيل المحلي

### 1. المتطلبات
- Node.js v18+
- MongoDB (محلي أو Atlas)

### 2. تثبيت المكتبات
```bash
cd backend
npm install
```

### 3. إعداد متغيرات البيئة
```bash
cp .env.example .env
# ثم عدّل الملف .env وضع بيانات MongoDB
```

### 4. تشغيل الإعداد الأولي (مرة واحدة فقط)
```bash
node seed.js
```
سيُنشئ هذا:
- حساب المسؤول: `admin@academy.com` / `Admin@1234`
- كورس المتروّي وكورس المتسرع

### 5. تشغيل الخادم
```bash
npm run dev    # للتطوير (مع nodemon)
npm start      # للإنتاج
```

### 6. فتح الموقع
افتح المتصفح على: `http://localhost:5000`

---

## 🌐 الرفع على الإنترنت

### الخيار 1: Railway (مجاني - الأسهل)
1. أنشئ حساب على [railway.app](https://railway.app)
2. اضغط **New Project** → **Deploy from GitHub**
3. ارفع المشروع على GitHub أولاً
4. أضف متغيرات البيئة من لوحة Railway
5. أضف قاعدة بيانات MongoDB من نفس لوحة Railway

### الخيار 2: Render (مجاني)
1. أنشئ حساب على [render.com](https://render.com)
2. **New Web Service** → اختر المستودع
3. Root Directory: `backend`
4. Build Command: `npm install`
5. Start Command: `npm start`
6. أضف Environment Variables

### الخيار 3: VPS (Ubuntu)
```bash
# تثبيت Node.js
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt install -y nodejs

# تثبيت MongoDB
sudo apt install -y mongodb

# رفع المشروع
git clone <your-repo> /var/www/academy
cd /var/www/academy/backend
npm install
cp .env.example .env
nano .env  # أضف بياناتك

# تشغيل مستمر مع PM2
npm install -g pm2
pm2 start server.js --name academy
pm2 startup
pm2 save

# إعداد Nginx (اختياري)
sudo apt install nginx
# ثم عدّل /etc/nginx/sites-available/default
```

---

## 🔐 بيانات الدخول الافتراضية (بعد seed.js)

| الدور | البريد | كلمة المرور |
|-------|--------|-------------|
| مسؤول | admin@academy.com | Admin@1234 |

---

## 📡 API Endpoints

| Method | Route | الوصف | الصلاحية |
|--------|-------|-------|----------|
| POST | /api/auth/register | تسجيل طالب جديد | عام |
| POST | /api/auth/login | تسجيل الدخول | عام |
| GET | /api/auth/me | بيانات المستخدم الحالي | مسجّل |
| GET | /api/test/questions | أسئلة الاختبار | مسجّل |
| POST | /api/test/submit | إرسال نتيجة الاختبار | مسجّل |
| GET | /api/admin/students | جميع الطلاب | مسؤول |
| POST | /api/admin/students | إضافة طالب | مسؤول |
| DELETE | /api/admin/students/:id | حذف طالب | مسؤول |
| GET | /api/admin/students/:id/answer-sheet | ورقة إجابة طالب | مسؤول |
| GET | /api/admin/questions | جميع الأسئلة | مسؤول |
| POST | /api/admin/questions | إضافة سؤال + صورة | مسؤول |
| DELETE | /api/admin/questions/:id | حذف سؤال | مسؤول |
| GET | /api/admin/courses | جميع الكورسات | مسؤول |
| POST | /api/admin/courses | إضافة كورس | مسؤول |
| DELETE | /api/admin/courses/:id | حذف كورس | مسؤول |
| GET | /api/admin/reports | التقارير والإحصائيات | مسؤول |

---

## ⚠️ ملاحظات مهمة

- **الأسئلة:** يجب على المسؤول رفع صور الأسئلة الـ22 من لوحة التحكم قبل أن يبدأ الطلاب الاختبار
- **المسار الافتراضي للصور:** `/uploads/questions/`
- **حجم الصورة الأقصى:** 10MB لكل صورة
- **JWT:** التوكن صالح 7 أيام، بعدها يجب إعادة تسجيل الدخول
