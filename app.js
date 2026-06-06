// ===== STATE =====
let currentUser = null;
let currentRole = 'student';
let testQuestions = []; // من الـ API
let test = { current: 0, answers: [], times: [], questionStart: 0, wrongThisQ: 0, totalWrong: 0, firstTryCorrect: 0 };
let testResult = null;
let timerIv = null;
let selectedCorrect = null;
let newQFile = null;

// ===== INIT =====
document.addEventListener('DOMContentLoaded', async () => {
  const token = getToken();
  if (token) {
    showLoading(true);
    const res = await api.get('/auth/me');
    showLoading(false);
    if (res.success) {
      currentUser = res.user;
      if (currentUser.role === 'admin') { loadAdmin(); showScreen('adminDash'); }
      else { loadStudent(); showScreen('studentDash'); }
    } else {
      removeToken();
    }
  }
});

// ===== HELPERS =====
function showScreen(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById(id).classList.add('active');
}

function showLoading(show) {
  document.getElementById('loadingOverlay').style.display = show ? 'flex' : 'none';
}

function showToast(msg, type) {
  const t = document.getElementById('feedbackToast');
  t.textContent = msg; t.className = 'feedback-toast show ' + type;
  setTimeout(() => t.classList.remove('show'), 2000);
}

function showError(elId, msg) {
  const el = document.getElementById(elId);
  el.textContent = msg; el.style.display = 'block';
}

function hideError(elId) {
  document.getElementById(elId).style.display = 'none';
}

function switchRole(r) {
  currentRole = r;
  document.querySelectorAll('.role-tab').forEach((t, i) => {
    t.classList.toggle('active', (i === 0 && r === 'student') || (i === 1 && r === 'admin'));
  });
  document.getElementById('regLink').style.display = r === 'student' ? 'block' : 'none';
}

function openModal(id) {
  document.getElementById(id).classList.add('show');
  if (id === 'addQModal') buildCorrectBtns();
}

function closeModal(id) { document.getElementById(id).classList.remove('show'); }

// ===== AUTH =====
async function doLogin() {
  hideError('loginError');
  const email = document.getElementById('loginEmail').value.trim();
  const pass = document.getElementById('loginPass').value;
  if (!email || !pass) { showError('loginError', 'يرجى ملء البريد وكلمة المرور'); return; }

  showLoading(true);
  const res = await api.post('/auth/login', { email, password: pass });
  showLoading(false);

  if (res.success) {
    setToken(res.token);
    currentUser = res.user;
    if (currentUser.role === 'admin') { loadAdmin(); showScreen('adminDash'); }
    else { loadStudent(); showScreen('studentDash'); }
  } else {
    showError('loginError', res.message || 'بيانات غير صحيحة');
  }
}

async function doRegister() {
  hideError('regError');
  const name = document.getElementById('regName').value.trim();
  const email = document.getElementById('regEmail').value.trim();
  const pass = document.getElementById('regPass').value;
  const age = parseInt(document.getElementById('regAge').value);
  if (!name || !email || !pass || !age) { showError('regError', 'يرجى ملء جميع الحقول'); return; }

  showLoading(true);
  const res = await api.post('/auth/register', { name, email, password: pass, age });
  showLoading(false);

  if (res.success) {
    setToken(res.token);
    currentUser = res.user;
    await startTest();
  } else {
    showError('regError', res.message || 'خطأ في التسجيل');
  }
}

function logout() {
  removeToken(); currentUser = null;
  document.getElementById('loginEmail').value = '';
  document.getElementById('loginPass').value = '';
  showScreen('loginScreen');
}

// ===== TEST =====
async function startTest() {
  showLoading(true);
  const res = await api.get('/test/questions');
  showLoading(false);

  if (!res.success || res.questions.length === 0) {
    showToast('لا توجد أسئلة بعد، تواصل مع المسؤول', 'err'); return;
  }

  testQuestions = res.questions;
  test = { current: 0, answers: [], times: [], questionStart: 0, wrongThisQ: 0, totalWrong: 0, firstTryCorrect: 0 };
  document.getElementById('testIntro').style.display = 'flex';
  showScreen('testScreen');
  loadQ();
}

function loadQ() {
  const q = testQuestions[test.current];
  const total = testQuestions.length;

  document.getElementById('testProg').textContent = `السؤال ${test.current + 1} من ${total}`;
  document.getElementById('progFill').style.width = ((test.current / total) * 100) + '%';
  // الصورة من الخادم
  document.getElementById('questionImg').src = API_BASE.replace('/api', '') + q.imagePath;

  test.wrongThisQ = 0;
  document.getElementById('triesBadge').style.display = 'none';
  document.getElementById('triesCount').textContent = '0';

  const grid = document.getElementById('answersGrid');
  grid.innerHTML = '';
  for (let i = 1; i <= 8; i++) {
    const btn = document.createElement('button');
    btn.className = 'ans-btn'; btn.id = 'abtn' + i;
    btn.innerHTML = `${i}<span>خيار ${i}</span>`;
    btn.onclick = () => selectAns(i);
    grid.appendChild(btn);
  }

  test.questionStart = Date.now();
  if (test.current > 0) document.getElementById('testIntro').style.display = 'none';
  runTimer();
}

function runTimer() {
  clearInterval(timerIv);
  const el = document.getElementById('testTimer');
  el.classList.remove('warning');
  timerIv = setInterval(() => {
    const t = (Date.now() - test.questionStart) / 1000;
    el.textContent = t.toFixed(1) + 's';
    if (t > 10) el.classList.add('warning');
  }, 100);
}

function selectAns(num) {
  const q = testQuestions[test.current];
  document.querySelectorAll('.ans-btn').forEach(b => b.disabled = true);
  const btn = document.getElementById('abtn' + num);

  // الإجابة الصحيحة تأتي من الخادم بعد الانتهاء — لكن في الفرونت نحتاجها
  // الحل: نرسل الإجابة للخادم للتحقق أو نستخدم QIMGS_DEFAULT للأسئلة المدمجة
  // هنا نستخدم correctAnswer من بيانات السؤال (الخادم يحذفها للطالب)
  // لذا نحتاج نخزنها في الفرونت بطريقة آمنة — نرسل للخادم ونتحقق
  checkAnswer(num, q, btn);
}

async function checkAnswer(num, q, btn) {
  // للأسئلة المدمجة: استخدم QIMGS_DEFAULT
  // للأسئلة المضافة: اسأل الخادم
  let correct = null;

  // تحقق من QIMGS_DEFAULT أولاً (أسئلة مدمجة)
  if (typeof QIMGS_DEFAULT !== 'undefined') {
    const key = Object.keys(QIMGS_DEFAULT).find(k => QIMGS_DEFAULT[k].name === q.name);
    if (key) correct = QIMGS_DEFAULT[key].correct;
  }

  // إذا لم نجد، اسأل الخادم (للأسئلة المضافة)
  if (correct === null) {
    const res = await api.get(`/test/check/${q._id}/${num}`);
    if (res.success) correct = res.isCorrect ? num : -1;
  }

  if (num === correct) {
    btn.classList.add('correct');
    if (test.wrongThisQ === 0) test.firstTryCorrect++;
    showToast('✅ إجابة صحيحة! أحسنت 🎉', 'ok');
    clearInterval(timerIv);
    const elapsed = (Date.now() - test.questionStart) / 1000;
    test.answers.push({ qNum: q.order, name: q.name, wrongCount: test.wrongThisQ, time: elapsed });
    test.times.push(elapsed);
    setTimeout(() => {
      test.current++;
      if (test.current >= testQuestions.length) submitTest();
      else loadQ();
    }, 900);
  } else {
    btn.classList.add('wrong');
    test.wrongThisQ++;
    test.totalWrong++;
    document.getElementById('triesBadge').style.display = 'flex';
    document.getElementById('triesCount').textContent = test.wrongThisQ;
    showToast('❌ إجابة خاطئة، حاول مجدداً!', 'err');
    setTimeout(() => {
      btn.classList.remove('wrong', 'selected');
      document.querySelectorAll('.ans-btn').forEach(b => { b.disabled = false; b.classList.remove('selected'); });
    }, 600);
  }
}

async function submitTest() {
  clearInterval(timerIv);
  showLoading(true);
  const res = await api.post('/test/submit', { answers: test.answers });
  showLoading(false);

  if (!res.success) { showToast('خطأ في حفظ النتيجة', 'err'); return; }

  testResult = res.result;
  currentUser.thinkingType = testResult.thinkingType;
  showResults(testResult);
}

function showResults(r) {
  const totalQ = testQuestions.length;
  document.getElementById('rScore').textContent = r.firstTryCorrect + '/' + totalQ;
  document.getElementById('rTime').textContent = r.avgTime + 's';
  document.getElementById('rTries').textContent = r.totalWrong;

  if (r.thinkingType === 'fast') {
    document.getElementById('rIcon').className = 'result-icon fast';
    document.getElementById('rIcon').textContent = '⚡';
    document.getElementById('rType').className = 'result-type fast';
    document.getElementById('rType').textContent = 'أسلوب تفكير متسرع';
    document.getElementById('rDesc').textContent = 'تميل للإجابة بسرعة مما أدى إلى عدد من الأخطاء. كورسنا سيساعدك على تطوير الدقة.';
  } else {
    document.getElementById('rIcon').className = 'result-icon slow';
    document.getElementById('rIcon').textContent = '🎯';
    document.getElementById('rType').className = 'result-type slow';
    document.getElementById('rType').textContent = 'أسلوب تفكير متروّي';
    document.getElementById('rDesc').textContent = 'تتأنى في إجاباتك وتتمتع بدقة عالية. كورسنا سيعزز هذه الميزة ويرتقي بمستواك.';
  }

  const course = r.assignedCourse;
  document.getElementById('rCourse').textContent = course ? course.name : '—';
  document.getElementById('rCourseDesc').textContent = course ? course.description : '';

  showScreen('resultScreen');
}

async function goToDash() {
  showLoading(true);
  const res = await api.get('/auth/me');
  showLoading(false);
  if (res.success) { currentUser = res.user; loadStudent(); showScreen('studentDash'); }
}

// ===== STUDENT DASH =====
function loadStudent() {
  const s = currentUser;
  document.getElementById('sAvatar').textContent = s.name[0];
  document.getElementById('sNavName').textContent = s.name;
  document.getElementById('sWelcomeTitle').textContent = 'أهلاً، ' + s.name + ' 👋';
  document.getElementById('sWelcomeSub').textContent = s.testCompleted
    ? 'نوع تفكيرك: ' + (s.thinkingType === 'fast' ? 'متسرع ⚡' : 'متروّي 🎯')
    : 'لم تُجرِ الاختبار بعد';
  document.getElementById('sWelcomeCourse').textContent = s.thinkingType === 'fast' ? 'المتسرع' : s.thinkingType === 'slow' ? 'المتروّي' : '—';
  document.getElementById('sCorrect').textContent = s.testCompleted ? s.firstTryCorrect + '/' + (testQuestions.length || '—') : '—';
  document.getElementById('sAvgTime').textContent = s.testCompleted ? s.avgTime + 's' : '—';
  document.getElementById('sTries').textContent = s.testCompleted ? s.totalWrong : '—';

  const course = s.assignedCourse;
  document.getElementById('sCourseIcon').textContent = s.thinkingType === 'fast' ? '⚡' : '🎯';
  document.getElementById('sCourseIcon').style.background = s.thinkingType === 'fast' ? '#fce4ec' : '#e8f5e9';
  document.getElementById('sCourseTitle').textContent = course ? course.name : '—';
  document.getElementById('sCourseDesc').textContent = course ? course.description : '—';

  const ct = document.getElementById('sCoursesTable');
  ct.innerHTML = course ? `<tr>
    <td>${course.name}</td>
    <td><span class="badge badge-${s.thinkingType}">${s.thinkingType === 'fast' ? 'متسرع ⚡' : 'متروّي 🎯'}</span></td>
    <td>${course.description || ''}</td>
    <td><span class="badge badge-new">نشط</span></td>
  </tr>` : '<tr><td colspan="4" style="text-align:center;color:#7f8c9a;padding:20px;">لا يوجد كورس مخصص بعد</td></tr>';

  const rt = document.getElementById('sResultsTable');
  rt.innerHTML = '';
  if (s.answers && s.answers.length > 0) {
    s.answers.forEach((a, i) => {
      rt.innerHTML += `<tr>
        <td>${i + 1}</td><td>${a.name}</td>
        <td style="color:${a.wrongCount > 0 ? '#e74c3c' : '#2ecc71'};font-weight:700;">${a.wrongCount}</td>
        <td>${a.time.toFixed ? a.time.toFixed(1) : a.time}s</td>
        <td>${a.wrongCount === 0 ? '✅ من أول محاولة' : '⚠️ بعد ' + a.wrongCount + ' خطأ'}</td>
      </tr>`;
    });
  } else {
    rt.innerHTML = '<tr><td colspan="5" style="text-align:center;color:#7f8c9a;padding:20px;">لا توجد بيانات اختبار</td></tr>';
  }
}

function sTab(t, btn) {
  document.querySelectorAll('#studentDash .nav-link').forEach(b => b.classList.remove('active')); btn.classList.add('active');
  document.querySelectorAll('#studentDash .tab-panels').forEach(p => p.classList.remove('active'));
  document.getElementById('sTab-' + t).classList.add('active');
}

// ===== ADMIN DASH =====
async function loadAdmin() {
  document.getElementById('aDate').textContent = 'اليوم: ' + new Date().toLocaleDateString('ar-SA', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
  showLoading(true);
  const [studentsRes, qRes] = await Promise.all([api.get('/admin/students'), api.get('/admin/questions')]);
  showLoading(false);

  const students = studentsRes.students || [];
  const fast = students.filter(s => s.thinkingType === 'fast').length;
  const slow = students.filter(s => s.thinkingType === 'slow').length;

  document.getElementById('aTotalS').textContent = students.length;
  document.getElementById('aFastS').textContent = fast;
  document.getElementById('aSlowS').textContent = slow;
  document.getElementById('aTotalQ').textContent = (qRes.questions || []).length;

  // Overview table
  const ob = document.getElementById('aOverviewTable'); ob.innerHTML = '';
  [...students].slice(0, 5).forEach(s => {
    ob.innerHTML += `<tr>
      <td><strong>${s.name}</strong></td>
      <td style="color:#7f8c9a;font-size:13px;">${s.email}</td>
      <td>${s.thinkingType ? `<span class="badge badge-${s.thinkingType}">${s.thinkingType === 'fast' ? 'متسرع ⚡' : 'متروّي 🎯'}</span>` : '—'}</td>
      <td>${s.totalWrong}</td>
      <td>${s.assignedCourse ? s.assignedCourse.name : '—'}</td>
      <td style="color:#7f8c9a;font-size:12px;">${new Date(s.createdAt).toLocaleDateString('ar-SA')}</td>
      <td><button class="action-btn" style="background:rgba(26,58,92,0.08);color:#1a3a5c;font-size:12px;" onclick="openAnswerSheet('${s._id}')">📋 ورقة</button></td>
    </tr>`;
  });

  renderStudentsTable(students);
  renderQTable(qRes.questions || []);
}

function renderStudentsTable(students) {
  const b = document.getElementById('aStudentsTable'); b.innerHTML = '';
  students.forEach((s, i) => {
    b.innerHTML += `<tr>
      <td style="color:#7f8c9a;">${i + 1}</td>
      <td><strong>${s.name}</strong></td>
      <td style="font-size:13px;color:#7f8c9a;">${s.email}</td>
      <td>${s.age || '—'}</td>
      <td>${s.thinkingType ? `<span class="badge badge-${s.thinkingType}">${s.thinkingType === 'fast' ? 'متسرع ⚡' : 'متروّي 🎯'}</span>` : '<span style="color:#7f8c9a;">لم يختبر</span>'}</td>
      <td>${s.totalWrong}</td>
      <td>${s.assignedCourse ? s.assignedCourse.name : '—'}</td>
      <td style="display:flex;gap:6px;">
        <button class="action-btn ab-danger" onclick="delStudent('${s._id}')">حذف</button>
        <button class="action-btn" style="background:rgba(26,58,92,0.08);color:#1a3a5c;" onclick="openAnswerSheet('${s._id}')">📋 ورقة</button>
      </td>
    </tr>`;
  });
}

function renderQTable(questions) {
  const b = document.getElementById('aQTable'); b.innerHTML = '';
  questions.forEach((q, i) => {
    b.innerHTML += `<tr>
      <td style="color:#7f8c9a;">${i + 1}</td>
      <td><strong>${q.name}</strong></td>
      <td><img src="${API_BASE.replace('/api', '') + q.imagePath}" style="width:80px;height:55px;object-fit:contain;border-radius:6px;border:1px solid #dde4ef;cursor:pointer;" onclick="previewFull('${API_BASE.replace('/api', '') + q.imagePath}')"></td>
      <td><span style="background:rgba(26,58,92,0.1);color:#1a3a5c;padding:4px 12px;border-radius:20px;font-weight:700;">خيار ${q.correctAnswer}</span></td>
      <td><span class="badge ${q.isDefault ? 'badge-new' : 'badge-slow'}">${q.isDefault ? 'مدمج' : 'مضاف'}</span></td>
      <td>${q.isDefault ? '<span style="color:#7f8c9a;font-size:12px;">—</span>' : `<button class="action-btn ab-danger" onclick="delQ('${q._id}')">حذف</button>`}</td>
    </tr>`;
  });
}

async function aTab(t, btn) {
  document.querySelectorAll('#adminDash .nav-link').forEach(b => b.classList.remove('active')); btn.classList.add('active');
  document.querySelectorAll('#adminDash .tab-panels').forEach(p => p.classList.remove('active'));
  document.getElementById('aTab-' + t).classList.add('active');
  if (t === 'reports') loadReports();
  if (t === 'courses') loadCourses();
  if (t === 'students') { const r = await api.get('/admin/students'); renderStudentsTable(r.students || []); }
  if (t === 'questions') { const r = await api.get('/admin/questions'); renderQTable(r.questions || []); }
}

async function loadCourses() {
  const res = await api.get('/admin/courses');
  const b = document.getElementById('aCoursesTable'); b.innerHTML = '';
  (res.courses || []).forEach((c, i) => {
    b.innerHTML += `<tr>
      <td style="color:#7f8c9a;">${i + 1}</td>
      <td><strong>${c.name}</strong></td>
      <td><span class="badge badge-${c.targetType}">${c.targetType === 'fast' ? 'متسرع ⚡' : 'متروّي 🎯'}</span></td>
      <td style="font-size:13px;color:#7f8c9a;">${c.description || ''}</td>
      <td>${c.studentCount} طالب</td>
      <td><button class="action-btn ab-danger" onclick="delCourse('${c._id}')">حذف</button></td>
    </tr>`;
  });
}

async function loadReports() {
  showLoading(true);
  const res = await api.get('/admin/reports');
  showLoading(false);
  if (!res.success) return;
  const { stats, students } = res;

  document.getElementById('aAvgTries').textContent = stats.avgWrong;
  document.getElementById('aAvgTime').textContent = stats.avgTime + 's';
  document.getElementById('aTopCourse').textContent = stats.fastCount > stats.slowCount ? 'كورس المتسرع' : 'كورس المتروّي';

  const maxV = Math.max(stats.fastCount, stats.slowCount, 1), maxH = 130;
  document.getElementById('aChartArea').innerHTML = `
    <div style="display:flex;flex-direction:column;align-items:center;gap:7px;">
      <div style="height:${Math.round((stats.fastCount / maxV) * maxH)}px;width:78px;background:#e74c3c;border-radius:8px 8px 0 0;display:flex;align-items:flex-start;justify-content:center;padding-top:7px;color:#fff;font-weight:800;">${stats.fastCount}</div>
      <div style="font-size:13px;color:#7f8c9a;">متسرعون</div>
    </div>
    <div style="display:flex;flex-direction:column;align-items:center;gap:7px;">
      <div style="height:${Math.round((stats.slowCount / maxV) * maxH)}px;width:78px;background:#2ecc71;border-radius:8px 8px 0 0;display:flex;align-items:flex-start;justify-content:center;padding-top:7px;color:#fff;font-weight:800;">${stats.slowCount}</div>
      <div style="font-size:13px;color:#7f8c9a;">متروّون</div>
    </div>`;

  const rb = document.getElementById('aReportsTable'); rb.innerHTML = '';
  students.forEach(s => {
    rb.innerHTML += `<tr>
      <td><strong>${s.name}</strong></td>
      <td><span class="badge badge-${s.thinkingType}">${s.thinkingType === 'fast' ? 'متسرع ⚡' : 'متروّي 🎯'}</span></td>
      <td>${s.firstTryCorrect}</td>
      <td style="color:#e74c3c;font-weight:700;">${s.totalWrong}</td>
      <td>${s.avgTime}s</td>
      <td>${s.assignedCourse ? s.assignedCourse.name : '—'}</td>
    </tr>`;
  });
}

// ===== ADMIN ACTIONS =====
async function addStudentAdmin() {
  const name = document.getElementById('nSName').value.trim();
  const email = document.getElementById('nSEmail').value.trim();
  const pass = document.getElementById('nSPass').value;
  const age = parseInt(document.getElementById('nSAge').value) || 20;
  if (!name || !email || !pass) { alert('يرجى ملء جميع الحقول'); return; }

  showLoading(true);
  const res = await api.post('/admin/students', { name, email, password: pass, age });
  showLoading(false);

  if (res.success) { closeModal('addStudentModal'); loadAdmin(); showToast('✅ تم إضافة الطالب', 'ok'); }
  else alert(res.message);
}

async function delStudent(id) {
  if (!confirm('هل أنت متأكد من حذف هذا الطالب؟')) return;
  const res = await api.delete('/admin/students/' + id);
  if (res.success) { loadAdmin(); showToast('✅ تم حذف الطالب', 'ok'); }
}

function buildCorrectBtns() {
  selectedCorrect = null;
  const grid = document.getElementById('correctBtnGrid'); grid.innerHTML = '';
  for (let i = 1; i <= 8; i++) {
    const btn = document.createElement('button');
    btn.className = 'ans-btn'; btn.style.cssText = 'font-size:17px;padding:10px;';
    btn.innerHTML = `${i}<span>خيار ${i}</span>`;
    btn.onclick = () => { grid.querySelectorAll('.ans-btn').forEach(b => b.classList.remove('selected')); btn.classList.add('selected'); selectedCorrect = i; };
    grid.appendChild(btn);
  }
}

function previewQImage(input) {
  const file = input.files[0]; if (!file) return;
  newQFile = file;
  const reader = new FileReader();
  reader.onload = e => {
    const preview = document.getElementById('qPreview');
    preview.src = e.target.result; preview.style.display = 'block';
    document.getElementById('uploadText').style.display = 'none';
    document.getElementById('uploadArea').classList.add('has-img');
  };
  reader.readAsDataURL(file);
}

async function addQuestion() {
  const name = document.getElementById('nQName').value.trim();
  if (!name) { alert('يرجى إدخال اسم الشكل'); return; }
  if (!newQFile) { alert('يرجى رفع صورة السؤال'); return; }
  if (!selectedCorrect) { alert('يرجى اختيار رقم الإجابة الصحيحة'); return; }

  const formData = new FormData();
  formData.append('name', name);
  formData.append('correctAnswer', selectedCorrect);
  formData.append('image', newQFile);

  showLoading(true);
  const res = await api.postForm('/admin/questions', formData);
  showLoading(false);

  if (res.success) {
    closeModal('addQModal');
    document.getElementById('nQName').value = '';
    document.getElementById('qPreview').style.display = 'none';
    document.getElementById('uploadText').style.display = 'block';
    document.getElementById('uploadArea').classList.remove('has-img');
    newQFile = null; selectedCorrect = null;
    loadAdmin(); showToast('✅ تم إضافة السؤال', 'ok');
  } else alert(res.message);
}

async function delQ(id) {
  if (!confirm('حذف هذا السؤال؟')) return;
  const res = await api.delete('/admin/questions/' + id);
  if (res.success) { const r = await api.get('/admin/questions'); renderQTable(r.questions || []); showToast('✅ تم الحذف', 'ok'); }
}

async function addCourse() {
  const name = document.getElementById('nCName').value.trim();
  const desc = document.getElementById('nCDesc').value.trim();
  const targetType = document.getElementById('nCType').value;
  if (!name) { alert('يرجى إدخال اسم الكورس'); return; }

  showLoading(true);
  const res = await api.post('/admin/courses', { name, description: desc, targetType });
  showLoading(false);

  if (res.success) { closeModal('addCourseModal'); loadCourses(); showToast('✅ تم إضافة الكورس', 'ok'); }
  else alert(res.message);
}

async function delCourse(id) {
  if (!confirm('حذف هذا الكورس؟')) return;
  const res = await api.delete('/admin/courses/' + id);
  if (res.success) { loadCourses(); showToast('✅ تم الحذف', 'ok'); }
}

// ===== ANSWER SHEET =====
async function openAnswerSheet(studentId) {
  showLoading(true);
  const res = await api.get('/admin/students/' + studentId + '/answer-sheet');
  showLoading(false);
  if (!res.success) { showToast('خطأ في تحميل ورقة الإجابة', 'err'); return; }

  const s = res.student;
  document.getElementById('asName').textContent = s.name;
  document.getElementById('asDate').textContent = new Date(s.createdAt).toLocaleDateString('ar-SA');

  const answers = s.answers || [];
  let totalTime = answers.reduce((a, b) => a + b.time, 0);
  let totalErrors = answers.reduce((a, b) => a + b.wrongCount, 0);
  document.getElementById('asStartTime').textContent = '00:00';
  document.getElementById('asEndTime').textContent = totalTime > 0 ? totalTime.toFixed(1) + 's' : '—';

  const qNames = ['العجوز','الكتاب','السفينة','التليفون','الطائر','الرجل','الأسد','التفاحة','القلم','الحذاء','السمك','الساعة','الزجاجة','الشجرة','السيارة','الخريطة','الوجه','الفرشاة','الكاميرا','الوردة','العنكبوت','التليفزيون'];

  const tbody = document.getElementById('asTableBody'); tbody.innerHTML = '';
  for (let i = 0; i < 22; i++) {
    const ans = answers[i];
    const qName = ans ? ans.name : (qNames[i] || '—');
    const time = ans ? ans.time.toFixed(1) + 's' : '—';
    const errors = ans ? ans.wrongCount : 0;
    const notes = ans ? (ans.wrongCount === 0 ? '✓ من أول محاولة' : ans.wrongCount + ' محاولة خاطئة') : '—';
    tbody.innerHTML += `<tr style="${i % 2 === 0 ? '' : 'background:#f4f7fc;'}">
      <td style="color:#7f8c9a;font-weight:700;">${i + 1}</td>
      <td style="font-weight:700;color:#1a3a5c;text-align:right;padding-right:12px;">${qName}</td>
      <td style="font-weight:700;color:#1a3a5c;">${ans ? (ans.wrongCount === 0 ? '✓' : ans.wrongCount + 1) : '—'}</td>
      <td>${time}</td>
      <td style="font-weight:700;color:${errors > 0 ? '#e74c3c' : '#2ecc71'};">${errors}</td>
      <td style="font-size:12px;color:#7f8c9a;">${notes}</td>
    </tr>`;
  }
  tbody.innerHTML += `<tr style="background:#e8f0fb;">
    <td colspan="2" style="font-weight:900;color:#1a3a5c;text-align:right;padding-right:12px;">المجموع</td>
    <td>—</td>
    <td style="font-weight:800;">${totalTime > 0 ? totalTime.toFixed(1) + 's' : '—'}</td>
    <td style="font-weight:800;color:#e74c3c;">${totalErrors}</td>
    <td style="font-size:12px;color:#7f8c9a;">نوع التفكير: <strong style="color:${s.thinkingType === 'fast' ? '#e74c3c' : '#2ecc71'};">${s.thinkingType === 'fast' ? 'متسرع ⚡' : 'متروّي 🎯'}</strong></td>
  </tr>`;

  document.getElementById('answerSheetOverlay').classList.add('show');
}

function closeAnswerSheet() { document.getElementById('answerSheetOverlay').classList.remove('show'); }

function previewFull(src) {
  const o = document.createElement('div');
  o.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.8);z-index:2000;display:flex;align-items:center;justify-content:center;cursor:pointer;';
  o.innerHTML = `<img src="${src}" style="max-width:90vw;max-height:90vh;border-radius:12px;">`;
  o.onclick = () => document.body.removeChild(o);
  document.body.appendChild(o);
}

document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && document.getElementById('loginScreen').classList.contains('active')) doLogin();
});
