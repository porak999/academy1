const express = require('express');
const router = express.Router();
const Question = require('../models/Question');
const Course = require('../models/Course');
const User = require('../models/User');
const { protect } = require('../middleware/auth');

// @route  GET /api/test/questions
// @desc   جلب أسئلة الاختبار
// @access Private
router.get('/questions', protect, async (req, res) => {
  try {
    const questions = await Question.find().sort({ order: 1 }).select('-correctAnswer');
    res.json({ success: true, questions });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// @route  POST /api/test/submit
// @desc   إرسال نتيجة الاختبار وتحديد نوع التفكير
// @access Private
router.post('/submit', protect, async (req, res) => {
  try {
    const { answers } = req.body;
    // answers = [{ qNum, name, selectedAnswer, wrongCount, time }, ...]

    if (!answers || answers.length === 0) {
      return res.status(400).json({ success: false, message: 'لا توجد إجابات' });
    }

    // جلب الأسئلة للتحقق من الإجابات
    const questions = await Question.find().sort({ order: 1 });
    const totalQ = questions.length;

    let firstTryCorrect = 0;
    let totalWrong = 0;
    let totalTime = 0;
    const processedAnswers = [];

    answers.forEach((ans) => {
      if (ans.wrongCount === 0) firstTryCorrect++;
      totalWrong += ans.wrongCount;
      totalTime += ans.time;
      processedAnswers.push({
        qNum: ans.qNum,
        name: ans.name,
        wrongCount: ans.wrongCount,
        time: ans.time,
      });
    });

    const avgTime = totalTime / answers.length;

    // تصنيف: متسرع إذا كانت الأخطاء كثيرة أو الوقت قصير
    const isImpulsive = totalWrong > totalQ * 0.5 || avgTime < 3;
    const thinkingType = isImpulsive ? 'fast' : 'slow';

    // البحث عن الكورس المناسب
    const course = await Course.findOne({ targetType: thinkingType });

    // تحديث بيانات الطالب
    const updatedUser = await User.findByIdAndUpdate(
      req.user.id,
      {
        testCompleted: true,
        thinkingType,
        firstTryCorrect,
        totalWrong,
        avgTime: parseFloat(avgTime.toFixed(2)),
        assignedCourse: course ? course._id : null,
        answers: processedAnswers,
      },
      { new: true }
    ).populate('assignedCourse');

    res.json({
      success: true,
      result: {
        thinkingType,
        firstTryCorrect,
        totalWrong,
        avgTime: parseFloat(avgTime.toFixed(2)),
        totalQ,
        assignedCourse: updatedUser.assignedCourse,
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
