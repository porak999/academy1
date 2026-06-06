const mongoose = require('mongoose');

const courseSchema = new mongoose.Schema({
  name:        { type: String, required: [true, 'اسم الكورس مطلوب'], trim: true },
  description: { type: String, trim: true },
  targetType:  { type: String, enum: ['fast', 'slow'], required: true }, // للمتسرع أو المتروي
}, { timestamps: true });

module.exports = mongoose.model('Course', courseSchema);
