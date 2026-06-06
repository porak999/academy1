const jwt = require('jsonwebtoken');
const User = require('../models/User');

// حماية المسارات - التحقق من التوكن
exports.protect = async (req, res, next) => {
  let token;

  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token) {
    return res.status(401).json({ success: false, message: 'غير مصرح، يرجى تسجيل الدخول' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = await User.findById(decoded.id);
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'المستخدم غير موجود' });
    }
    next();
  } catch (err) {
    return res.status(401).json({ success: false, message: 'التوكن غير صالح' });
  }
};

// صلاحية المسؤول فقط
exports.adminOnly = (req, res, next) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ success: false, message: 'هذا المسار للمسؤول فقط' });
  }
  next();
};
