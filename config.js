// ===== إعدادات الاتصال بالـ API =====
// غيّر هذا الرابط عند الرفع على الإنترنت
const API_BASE = window.location.hostname === 'localhost'
  ? 'http://localhost:5000/api'
  : '/api'; // في الإنتاج يكون نفس الخادم
