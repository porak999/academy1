const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const answerSchema = new mongoose.Schema({
  qNum:       { type: Number, required: true },
  name:       { type: String, required: true },
  wrongCount: { type: Number, default: 0 },
  time:       { type: Number, required: true }, // seconds
}, { _id: false });

const userSchema = new mongoose.Schema({
  name:     { type: String, required: [true, 'الاسم مطلوب'], trim: true },
  email:    { type: String, required: [true, 'البريد مطلوب'], unique: true, lowercase: true, trim: true },
  password: { type: String, required: [true, 'كلمة المرور مطلوبة'], minlength: 6, select: false },
  role:     { type: String, enum: ['student', 'admin'], default: 'student' },
  age:      { type: Number, min: 5, max: 100 },

  // نتيجة الاختبار
  testCompleted:  { type: Boolean, default: false },
  thinkingType:   { type: String, enum: ['fast', 'slow', null], default: null },
  firstTryCorrect:{ type: Number, default: 0 },
  totalWrong:     { type: Number, default: 0 },
  avgTime:        { type: Number, default: 0 },
  assignedCourse: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', default: null },
  answers:        [answerSchema],

}, { timestamps: true });

// تشفير كلمة المرور قبل الحفظ
userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

// مقارنة كلمة المرور
userSchema.methods.matchPassword = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

module.exports = mongoose.model('User', userSchema);
