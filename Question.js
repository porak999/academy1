const mongoose = require('mongoose');

const questionSchema = new mongoose.Schema({
  order:         { type: Number, required: true, unique: true }, // ترتيب السؤال 1-22
  name:          { type: String, required: [true, 'اسم الشكل مطلوب'], trim: true },
  imagePath:     { type: String, required: [true, 'الصورة مطلوبة'] }, // مسار الصورة على الخادم
  correctAnswer: { type: Number, required: true, min: 1, max: 8 },
  isDefault:     { type: Boolean, default: false }, // مدمج من الأصل
}, { timestamps: true });

module.exports = mongoose.model('Question', questionSchema);
