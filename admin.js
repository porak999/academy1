const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const User = require('../models/User');
const Question = require('../models/Question');
const Course = require('../models/Course');
const { protect, adminOnly } = require('../middleware/auth');

// إعداد رفع الصور
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = path.join(__dirname, '../../uploads/questions');
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const unique = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, 'q-' + unique + path.extname(file.originalname));
  },
});
const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) cb(null, true);
    else cb(new Error('يُسمح بالصور فقط'), false);
  },
});

// تطبيق الحماية على كل مسارات الأدمن
router.use(protect, adminOnly);

// ===== الطلاب =====

// GET /api/admin/students — جلب جميع الطلاب
router.get('/students', async (req, res) => {
  try {
    const students = await User.find({ role: 'student' })
      .populate('assignedCourse', 'name')
      .sort({ createdAt: -1 });
    res.json({ success: true, students });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/admin/students — إضافة طالب يدوياً
router.post('/students', async (req, res) => {
  try {
    const { name, email, password, age } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ success: false, message: 'يرجى ملء جميع الحقول' });
    }
    const exists = await User.findOne({ email });
    if (exists) return res.status(400).json({ success: false, message: 'البريد مسجل مسبقاً' });

    const student = await User.create({ name, email, password, age, role: 'student' });
    res.status(201).json({ success: true, student });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// DELETE /api/admin/students/:id — حذف طالب
router.delete('/students/:id', async (req, res) => {
  try {
    await User.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'تم حذف الطالب' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/admin/students/:id/answer-sheet — ورقة إجابة الطالب
router.get('/students/:id/answer-sheet', async (req, res) => {
  try {
    const student = await User.findById(req.params.id).populate('assignedCourse', 'name');
    if (!student) return res.status(404).json({ success: false, message: 'الطالب غير موجود' });
    res.json({ success: true, student });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ===== الأسئلة =====

// GET /api/admin/questions — جلب جميع الأسئلة (مع الإجابة الصحيحة)
router.get('/questions', async (req, res) => {
  try {
    const questions = await Question.find().sort({ order: 1 });
    res.json({ success: true, questions });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/admin/questions — إضافة سؤال جديد
router.post('/questions', upload.single('image'), async (req, res) => {
  try {
    const { name, correctAnswer } = req.body;
    if (!name || !correctAnswer || !req.file) {
      return res.status(400).json({ success: false, message: 'الاسم والإجابة والصورة مطلوبة' });
    }
    const lastQ = await Question.findOne().sort({ order: -1 });
    const newOrder = lastQ ? lastQ.order + 1 : 1;

    const question = await Question.create({
      order: newOrder,
      name: name.trim(),
      imagePath: '/uploads/questions/' + req.file.filename,
      correctAnswer: parseInt(correctAnswer),
    });
    res.status(201).json({ success: true, question });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// DELETE /api/admin/questions/:id — حذف سؤال
router.delete('/questions/:id', async (req, res) => {
  try {
    const q = await Question.findById(req.params.id);
    if (!q) return res.status(404).json({ success: false, message: 'السؤال غير موجود' });
    if (q.isDefault) return res.status(400).json({ success: false, message: 'لا يمكن حذف الأسئلة المدمجة' });

    // حذف الصورة من الخادم
    const imgPath = path.join(__dirname, '../../', q.imagePath);
    if (fs.existsSync(imgPath)) fs.unlinkSync(imgPath);

    await Question.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'تم حذف السؤال' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ===== الكورسات =====

// GET /api/admin/courses
router.get('/courses', async (req, res) => {
  try {
    const courses = await Course.find().sort({ createdAt: -1 });
    // إضافة عدد الطلاب لكل كورس
    const result = await Promise.all(courses.map(async (c) => {
      const count = await User.countDocuments({ assignedCourse: c._id });
      return { ...c.toObject(), studentCount: count };
    }));
    res.json({ success: true, courses: result });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/admin/courses
router.post('/courses', async (req, res) => {
  try {
    const { name, description, targetType } = req.body;
    if (!name || !targetType) return res.status(400).json({ success: false, message: 'الاسم والنوع مطلوبان' });
    const course = await Course.create({ name, description, targetType });
    res.status(201).json({ success: true, course });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// DELETE /api/admin/courses/:id
router.delete('/courses/:id', async (req, res) => {
  try {
    await Course.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'تم حذف الكورس' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ===== التقارير =====

// GET /api/admin/reports
router.get('/reports', async (req, res) => {
  try {
    const totalStudents = await User.countDocuments({ role: 'student' });
    const fastCount = await User.countDocuments({ role: 'student', thinkingType: 'fast' });
    const slowCount = await User.countDocuments({ role: 'student', thinkingType: 'slow' });
    const totalQuestions = await Question.countDocuments();

    const students = await User.find({ role: 'student', testCompleted: true })
      .populate('assignedCourse', 'name')
      .select('name thinkingType firstTryCorrect totalWrong avgTime assignedCourse createdAt');

    const avgWrong = students.length > 0
      ? (students.reduce((a, s) => a + s.totalWrong, 0) / students.length).toFixed(1)
      : 0;
    const avgTime = students.length > 0
      ? (students.reduce((a, s) => a + s.avgTime, 0) / students.length).toFixed(1)
      : 0;

    res.json({
      success: true,
      stats: { totalStudents, fastCount, slowCount, totalQuestions, avgWrong, avgTime },
      students,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
