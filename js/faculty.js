/**
 * CDGI Result Portal - Dual-Mode Faculty Portal Script (js/faculty.js)
 *
 * Supports both:
 *   1. Marks-Based Exams (Mid-Semester Tests, e.g. out of 20)
 *   2. Credit & Grade-Based Exams (RGPV Semester SGPA / CGPA)
 * Powered by SheetJS (offline .xlsx) + live C++17 WebAssembly engine.
 */

(() => {
  'use strict';

  const FACULTY_PASSWORD = 'admin123';
  const SESSION_KEY = 'cr_faculty_authenticated';

  const {
    Student,
    Exam,
    Result,
    ResultStore,
    VALID_RGPV_GRADE_LIST,
    normalizeEnrollment,
  } = window.CampusModels;

  const page = document.body.dataset.page;
  const toastContainer = document.getElementById('toastContainer');

  // Official 17-student CDGI CS batch roster (sorted by enrollment)
  const SAMPLE_BATCH_STUDENTS = [
    { enrollment: '0832CS251137', name: 'KESHAV SHARMA', ratios: [0.92, 0.89, 0.94, 0.90, 0.91, 0.95], grades: ['A+', 'A', 'A+', 'A+', 'A+', 'A+'], cgpa: 9.45 },
    { enrollment: '0832CS251139', name: 'KESHVENDRA AHIRWAL', ratios: [0.84, 0.80, 0.82, 0.86, 0.79, 0.85], grades: ['A', 'A', 'A', 'A', 'B+', 'A'], cgpa: 8.65 },
    { enrollment: '0832CS251140', name: 'KHUSHI BAMNIYA', ratios: [0.91, 0.93, 0.88, 0.92, 0.95, 0.94], grades: ['A+', 'A+', 'A', 'A+', 'A+', 'A+'], cgpa: 9.52 },
    { enrollment: '0832CS251141', name: 'KHYATI DEVKAR', ratios: [0.78, 0.75, 0.81, 0.74, 0.77, 0.84], grades: ['B+', 'B+', 'A', 'B+', 'B+', 'A'], cgpa: 8.15 },
    { enrollment: '0832CS251142', name: 'KIRTAN PATIDAR', ratios: [0.69, 0.72, 0.65, 0.70, 0.68, 0.75], grades: ['B', 'B+', 'B', 'B+', 'B', 'B+'], cgpa: 7.35 },
    { enrollment: '0832CS251143', name: 'KIRTAN SHAHANI', ratios: [0.86, 0.83, 0.85, 0.81, 0.88, 0.90], grades: ['A', 'A', 'A', 'A', 'A', 'A+'], cgpa: 8.92 },
    { enrollment: '0832CS251144', name: 'KRASHNA GAYAKWAD', ratios: [0.61, 0.58, 0.64, 0.60, 0.62, 0.72], grades: ['B', 'C+', 'B', 'B', 'B', 'B+'], cgpa: 6.95 },
    { enrollment: '0832CS251146', name: 'KRATIK RAJPUT', ratios: [0.74, 0.71, 0.76, 0.73, 0.70, 0.80], grades: ['B+', 'B+', 'B+', 'B+', 'B+', 'A'], cgpa: 7.90 },
    { enrollment: '0832CS251147', name: 'KRISH KUSHWAH', failOne: true, ratios: [0.66, 0.60, 0.55, 0.62, 0.58, 0.70], grades: ['B', 'F', 'C+', 'B', 'C+', 'B+'], cgpa: 5.80 },
    { enrollment: '0832CS251148', name: 'KRISHNA CHOUHAN', ratios: [0.54, 0.52, 0.50, 0.57, 0.53, 0.68], grades: ['C+', 'C+', 'C+', 'C+', 'C+', 'B'], cgpa: 6.20 },
    { enrollment: '0832CS251149', name: 'KRISHNA DUBEY', ratios: [0.85, 0.82, 0.88, 0.84, 0.86, 0.92], grades: ['A', 'A', 'A', 'A', 'A', 'A+'], cgpa: 8.85 },
    { enrollment: '0832CS251150', name: 'KRISHNA KUMAWAT', ratios: [0.88, 0.86, 0.90, 0.84, 0.85, 0.91], grades: ['A', 'A', 'A+', 'A', 'A', 'A+'], cgpa: 9.02 },
    { enrollment: '0832CS251151', name: 'KRISHNA NAIYER', failAll: true, ratios: [0.24, 0.27, 0.22, 0.25, 0.26, 0.25], grades: ['F', 'F', 'F', 'F', 'F', 'F'], cgpa: 0.00 },
    { enrollment: '0832CS251152', name: 'KRISHNA VISHWKARMA', ratios: [0.47, 0.45, 0.44, 0.49, 0.46, 0.62], grades: ['C', 'C', 'C', 'C', 'C', 'B'], cgpa: 5.40 },
    { enrollment: '0832CS251154', name: 'KRITIKA CHOUHAN', ratios: [0.89, 0.87, 0.90, 0.86, 0.91, 0.93], grades: ['A', 'A', 'A+', 'A', 'A+', 'A+'], cgpa: 9.18 },
    { enrollment: '0832CS251155', name: 'KU.RASHMI RATHOD', ratios: [0.76, 0.78, 0.73, 0.75, 0.79, 0.85], grades: ['B+', 'B+', 'B+', 'B+', 'B+', 'A'], cgpa: 8.10 },
    { enrollment: '0832CS251156', name: 'KULDEEP', ratios: [0.95, 0.92, 0.94, 0.91, 0.96, 0.95], grades: ['A+', 'A+', 'A+', 'A+', 'A+', 'A+'], cgpa: 9.68 },
  ];

  function isLoggedIn() {
    return sessionStorage.getItem(SESSION_KEY) === 'true';
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function showToast(message, type = 'info') {
    if (!toastContainer) return;
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.textContent = message;
    toastContainer.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(-6px)';
      toast.style.transition = 'opacity 0.2s ease, transform 0.2s ease';
      setTimeout(() => toast.remove(), 220);
    }, 3800);
  }

  function buildGradeSelectOptions(selected = 'A') {
    return VALID_RGPV_GRADE_LIST.map(
      (g) => `<option value="${g}"${g === selected ? ' selected' : ''}>${g}</option>`
    ).join('');
  }

  /* ==========================================================================
   * PAGE 1: FACULTY LOGIN (faculty-login.html)
   * ========================================================================== */
  if (page === 'faculty-login') {
    if (isLoggedIn()) {
      window.location.replace('faculty.html');
      return;
    }

    const form = document.getElementById('facultyLoginForm');
    const passwordInput = document.getElementById('facultyPassword');
    const toggleBtn = document.getElementById('togglePasswordBtn');
    const errorBox = document.getElementById('loginError');
    const errorText = document.getElementById('loginErrorText');

    toggleBtn.addEventListener('click', () => {
      const isPassword = passwordInput.type === 'password';
      passwordInput.type = isPassword ? 'text' : 'password';
      toggleBtn.setAttribute('aria-label', isPassword ? 'Hide password' : 'Show password');
    });

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      errorBox.classList.add('hidden');

      const password = passwordInput.value;
      if (!password) {
        errorText.textContent = 'Please enter the faculty password.';
        errorBox.classList.remove('hidden');
        passwordInput.focus();
        return;
      }

      if (password !== FACULTY_PASSWORD) {
        errorText.textContent = 'Invalid faculty password.';
        errorBox.classList.remove('hidden');
        passwordInput.select();
        return;
      }

      sessionStorage.setItem(SESSION_KEY, 'true');
      window.location.replace('faculty.html');
    });
    return;
  }

  /* ==========================================================================
   * PAGE 2: FACULTY DASHBOARD (faculty.html)
   * ========================================================================== */
  if (page !== 'faculty-dashboard') return;

  if (!isLoggedIn()) {
    window.location.replace('faculty-login.html');
    return;
  }

  const state = {
    exams: [],
    selectedUploadExamId: '',
    selectedResultsExamId: '',
    currentResultsExam: null,
    currentResults: [],
    pendingUpload: null,
    pendingConfirmAction: null,
  };

  // DOM References
  const authGate = document.getElementById('authGate');
  const dashboardShell = document.getElementById('dashboardShell');
  const logoutBtn = document.getElementById('logoutBtn');
  const cppEngineStatus = document.getElementById('cppEngineStatus');

  const tabBtns = Array.from(document.querySelectorAll('.tab-btn'));
  const tabPanels = Array.from(document.querySelectorAll('.tab-panel'));

  // Exams Tab
  const createExamForm = document.getElementById('createExamForm');
  const createExamError = document.getElementById('createExamError');
  const createExamErrorText = document.getElementById('createExamErrorText');
  const examNameInput = document.getElementById('examNameInput');
  const examTypeSelect = document.getElementById('examTypeSelect');
  const examTypeHint = document.getElementById('examTypeHint');
  const subjectBuilderLabel = document.getElementById('subjectBuilderLabel');
  const subjectRowHead = document.getElementById('subjectRowHead');
  const subjectRowsContainer = document.getElementById('subjectRowsContainer');
  const addSubjectBtn = document.getElementById('addSubjectBtn');
  const fillMidSemPresetBtn = document.getElementById('fillMidSemPresetBtn');
  const fillSemesterPresetBtn = document.getElementById('fillSemesterPresetBtn');
  const refreshExamsBtn = document.getElementById('refreshExamsBtn');
  const examsLoading = document.getElementById('examsLoading');
  const examsEmpty = document.getElementById('examsEmpty');
  const examsTableWrap = document.getElementById('examsTableWrap');
  const examsTableBody = document.getElementById('examsTableBody');

  // Upload Tab
  const uploadModeBtns = Array.from(document.querySelectorAll('[data-upload-mode]'));
  const uploadExamSelect = document.getElementById('uploadExamSelect');
  const uploadExamHint = document.getElementById('uploadExamHint');
  const uploadExcelPanel = document.getElementById('uploadExcelPanel');
  const uploadManualPanel = document.getElementById('uploadManualPanel');
  const excelExpectedHeaders = document.getElementById('excelExpectedHeaders');
  const downloadTemplateBtn = document.getElementById('downloadTemplateBtn');
  const downloadSampleBtn = document.getElementById('downloadSampleBtn');
  const sheetDropzone = document.getElementById('sheetDropzone');
  const sheetFileInput = document.getElementById('sheetFileInput');
  const sheetFileLabel = document.getElementById('sheetFileLabel');
  const sheetFileSubtext = document.getElementById('sheetFileSubtext');
  const sheetErrorsBox = document.getElementById('sheetErrorsBox');
  const sheetErrorsTitle = document.getElementById('sheetErrorsTitle');
  const sheetErrorsList = document.getElementById('sheetErrorsList');
  const sheetSuccessBox = document.getElementById('sheetSuccessBox');
  const sheetSuccessTitle = document.getElementById('sheetSuccessTitle');
  const sheetSuccessText = document.getElementById('sheetSuccessText');
  const sheetPreviewBox = document.getElementById('sheetPreviewBox');
  const sheetPreviewTitle = document.getElementById('sheetPreviewTitle');
  const sheetPreviewSummary = document.getElementById('sheetPreviewSummary');
  const sheetPreviewHead = document.getElementById('sheetPreviewHead');
  const sheetPreviewBody = document.getElementById('sheetPreviewBody');
  const cancelPreviewBtn = document.getElementById('cancelPreviewBtn');
  const confirmUploadBtn = document.getElementById('confirmUploadBtn');

  // Manual Entry
  const manualResultForm = document.getElementById('manualResultForm');
  const manualEnrollment = document.getElementById('manualEnrollment');
  const manualName = document.getElementById('manualName');
  const manualCgpaWrap = document.getElementById('manualCgpaWrap');
  const manualCustomCgpa = document.getElementById('manualCustomCgpa');
  const manualSubjectsLabel = document.getElementById('manualSubjectsLabel');
  const manualSubjectInputs = document.getElementById('manualSubjectInputs');
  const manualSaveBtn = document.getElementById('manualSaveBtn');

  // Results Tab
  const resultsExamSelect = document.getElementById('resultsExamSelect');
  const resultsSearchInput = document.getElementById('resultsSearchInput');
  const refreshResultsBtn = document.getElementById('refreshResultsBtn');
  const exportResultsExcelBtn = document.getElementById('exportResultsExcelBtn');
  const resultsStats = document.getElementById('resultsStats');
  const statTotal = document.getElementById('statTotal');
  const statPassed = document.getElementById('statPassed');
  const statFailed = document.getElementById('statFailed');
  const statPassRate = document.getElementById('statPassRate');
  const statTopScore = document.getElementById('statTopScore');
  const statTopName = document.getElementById('statTopName');
  const resultsLoading = document.getElementById('resultsLoading');
  const resultsEmpty = document.getElementById('resultsEmpty');
  const resultsEmptyTitle = document.getElementById('resultsEmptyTitle');
  const resultsEmptyText = document.getElementById('resultsEmptyText');
  const resultsTableWrap = document.getElementById('resultsTableWrap');
  const resultsTableHead = document.getElementById('resultsTableHead');
  const resultsTableBody = document.getElementById('resultsTableBody');

  // Edit Modal
  const editModal = document.getElementById('editModal');
  const closeEditModalBtn = document.getElementById('closeEditModalBtn');
  const cancelEditBtn = document.getElementById('cancelEditBtn');
  const editResultForm = document.getElementById('editResultForm');
  const editPrevEnrollment = document.getElementById('editPrevEnrollment');
  const editEnrollment = document.getElementById('editEnrollment');
  const editName = document.getElementById('editName');
  const editCgpaWrap = document.getElementById('editCgpaWrap');
  const editCustomCgpa = document.getElementById('editCustomCgpa');
  const editSubjectsLabel = document.getElementById('editSubjectsLabel');
  const editSubjectInputs = document.getElementById('editSubjectInputs');

  // Confirm Modal
  const confirmModal = document.getElementById('confirmModal');
  const confirmModalTitle = document.getElementById('confirmModalTitle');
  const confirmModalMessage = document.getElementById('confirmModalMessage');
  const closeConfirmModalBtn = document.getElementById('closeConfirmModalBtn');
  const cancelConfirmBtn = document.getElementById('cancelConfirmBtn');
  const proceedConfirmBtn = document.getElementById('proceedConfirmBtn');

  function refreshCppEngineStatus() {
    if (!cppEngineStatus) return;
    if (window.CppGradeEngine && window.CppGradeEngine.isReady()) {
      const count = window.CppGradeEngine.getEvaluationCount();
      cppEngineStatus.textContent = `⚡ C++17 WebAssembly Active (${count} evaluation${count === 1 ? '' : 's'})`;
    } else {
      cppEngineStatus.textContent = 'Grading Engine: JavaScript';
    }
  }

  /* ── Tab Switching ──────────────────────────────────────────────────────── */
  function switchTab(tabName) {
    tabBtns.forEach((btn) => {
      const active = btn.dataset.tab === tabName;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });
    tabPanels.forEach((panel) => {
      panel.classList.toggle('hidden', panel.id !== `tab-${tabName}`);
    });
    if (tabName === 'results') {
      loadResultsForExam(state.selectedResultsExamId);
    }
  }

  tabBtns.forEach((btn) => btn.addEventListener('click', () => switchTab(btn.dataset.tab)));

  /* ── Subject Builder (Adapts to 'marks' vs 'cgpa') ──────────────────────── */
  function getCurrentBuilderMode() {
    return examTypeSelect.value === 'cgpa' ? 'cgpa' : 'marks';
  }

  function updateBuilderModeUI() {
    const isCgpa = getCurrentBuilderMode() === 'cgpa';
    examTypeHint.textContent = isCgpa
      ? 'RGPV Semester Exams use subject Credits + RGPV Grades (A+–F) to compute SGPA & CGPA.'
      : 'Mid-Sem Tests show Obtained / Max Marks & Total (no CGPA or per-subject grade).';
    subjectBuilderLabel.textContent = isCgpa
      ? 'Subjects & Total Credits (RGPV Format)'
      : 'Subjects, Max Marks & Pass Marks';

    subjectRowHead.className = isCgpa ? 'subject-row-head cgpa-mode' : 'subject-row-head';
    subjectRowHead.innerHTML = isCgpa
      ? '<span>Subject Name (e.g. BT201-[T])</span><span>Total Credit</span><span></span>'
      : '<span>Subject Name</span><span>Max Marks</span><span>Pass Marks</span><span></span>';
  }

  function addSubjectRow(name = '', val1 = null, val2 = null) {
    const isCgpa = getCurrentBuilderMode() === 'cgpa';
    const row = document.createElement('div');
    row.className = isCgpa ? 'subject-row cgpa-mode' : 'subject-row';

    if (isCgpa) {
      const creditVal = val1 !== null ? val1 : 3;
      row.innerHTML = `
        <input type="text" class="input subject-name-input" placeholder="e.g. CS301 OOPM [T]" value="${escapeHtml(name)}" maxlength="60" required />
        <input type="number" class="input subject-credit-input mono" placeholder="Credits" title="Total Credit" value="${escapeHtml(creditVal)}" min="1" max="10" step="any" required />
        <button type="button" class="icon-btn remove-subject-btn" title="Remove subject" aria-label="Remove subject">✕</button>
      `;
    } else {
      const maxVal = val1 !== null ? val1 : 20;
      const passVal = val2 !== null ? val2 : Math.ceil(maxVal * 0.35);
      row.innerHTML = `
        <input type="text" class="input subject-name-input" placeholder="Subject name (e.g. OOPM)" value="${escapeHtml(name)}" maxlength="60" required />
        <input type="number" class="input subject-max-input mono" placeholder="Max" title="Maximum marks" value="${escapeHtml(maxVal)}" min="1" max="1000" step="any" required />
        <input type="number" class="input subject-pass-input mono" placeholder="Pass" title="Passing marks" value="${escapeHtml(passVal)}" min="0" max="1000" step="any" required />
        <button type="button" class="icon-btn remove-subject-btn" title="Remove subject" aria-label="Remove subject">✕</button>
      `;
      const maxInput = row.querySelector('.subject-max-input');
      const passInput = row.querySelector('.subject-pass-input');
      maxInput.addEventListener('change', () => {
        const m = Number(maxInput.value);
        const p = Number(passInput.value);
        if (Number.isFinite(m) && m > 0 && (!Number.isFinite(p) || p > m)) {
          passInput.value = String(Math.ceil(m * 0.35));
        }
      });
    }

    row.querySelector('.remove-subject-btn').addEventListener('click', () => {
      if (subjectRowsContainer.children.length <= 1) {
        showToast('An exam needs at least one subject.', 'error');
        return;
      }
      row.remove();
    });

    subjectRowsContainer.appendChild(row);
  }

  function resetSubjectRows() {
    updateBuilderModeUI();
    subjectRowsContainer.innerHTML = '';
    if (getCurrentBuilderMode() === 'cgpa') {
      addSubjectRow('', 4);
      addSubjectRow('', 3);
      addSubjectRow('', 3);
    } else {
      addSubjectRow('', 20, 7);
      addSubjectRow('', 20, 7);
      addSubjectRow('', 20, 7);
    }
  }

  examTypeSelect.addEventListener('change', () => {
    createExamError.classList.add('hidden');
    resetSubjectRows();
  });

  addSubjectBtn.addEventListener('click', () => addSubjectRow());

  fillMidSemPresetBtn.addEventListener('click', () => {
    createExamError.classList.add('hidden');
    examTypeSelect.value = 'marks';
    updateBuilderModeUI();
    examNameInput.value = 'Mid Sem Test 1 - 2026';
    subjectRowsContainer.innerHTML = '';
    ['OOPM', 'Data Structures', 'DBMS', 'Operating Systems', 'Mathematics'].forEach((sub) => {
      addSubjectRow(sub, 20, 7);
    });
    showToast('Filled Mid-Sem Test preset (Marks out of 20, Pass 7).', 'info');
  });

  fillSemesterPresetBtn.addEventListener('click', () => {
    createExamError.classList.add('hidden');
    examTypeSelect.value = 'cgpa';
    updateBuilderModeUI();
    examNameInput.value = 'B.Tech Semester Exam - June 2026';
    subjectRowsContainer.innerHTML = '';
    [
      ['CS301 OOPM [T]', 4],
      ['CS302 Data Structures [T]', 4],
      ['CS303 Discrete Structures [T]', 3],
      ['CS304 Digital Systems [T]', 3],
      ['CS305 EEE [T]', 3],
      ['CS306 OOPM Lab [P]', 2],
    ].forEach(([sub, cr]) => addSubjectRow(sub, cr));
    showToast('Filled RGPV Semester Exam preset (Credits & Grades).', 'info');
  });

  /* ── Excel Template & Sample Generators (Dual-Mode) ─────────────────────── */
  function downloadExcelTemplateForExam(exam) {
    if (!exam) return showToast('Select or create an exam first.', 'error');
    if (typeof window.XLSX === 'undefined') return showToast('SheetJS library not loaded.', 'error');

    const isCgpa = exam.evaluationType === 'cgpa';
    const headers = isCgpa
      ? ['Enrollment', 'Name', ...exam.subjects.map((s) => s.name), 'CGPA']
      : ['Enrollment', 'Name', ...exam.subjects.map((s) => s.name)];

    const exampleRow = isCgpa
      ? ['0832CS251149', 'KRISHNA DUBEY', ...exam.subjects.map((_, i) => (i % 2 === 0 ? 'A' : 'B+')), 8.50]
      : [
          '0832CS251149',
          'KRISHNA DUBEY',
          ...exam.subjects.map((s) => Math.min(s.maxMarks, Math.max(s.passMarks, Math.round(s.maxMarks * 0.85)))),
        ];

    const ws = window.XLSX.utils.aoa_to_sheet([headers, exampleRow]);
    ws['!cols'] = headers.map((h, i) => ({
      wch: i === 0 ? 16 : i === 1 ? 22 : Math.max(14, h.length + 3),
    }));

    const wb = window.XLSX.utils.book_new();
    window.XLSX.utils.book_append_sheet(wb, ws, 'Results');
    window.XLSX.writeFile(wb, `${exam.id}-template.xlsx`);
    showToast(`Downloaded Excel template for "${exam.name}".`, 'success');
  }

  function downloadSampleExcelForExam(exam) {
    if (!exam) return showToast('Select or create an exam first.', 'error');
    if (typeof window.XLSX === 'undefined') return showToast('SheetJS library not loaded.', 'error');

    const isCgpa = exam.evaluationType === 'cgpa';
    const headers = isCgpa
      ? ['Enrollment', 'Name', ...exam.subjects.map((s) => s.name), 'CGPA']
      : ['Enrollment', 'Name', ...exam.subjects.map((s) => s.name)];

    const dataRows = SAMPLE_BATCH_STUDENTS.map((profile) => {
      if (isCgpa) {
        const grades = exam.subjects.map((_, idx) => profile.grades[idx % profile.grades.length]);
        return [profile.enrollment, profile.name, ...grades, profile.cgpa];
      }

      const marks = exam.subjects.map((sub, idx) => {
        const failScore = sub.passMarks > 0 ? Math.max(0, Math.floor(sub.passMarks * 0.6)) : 0;
        if (profile.failAll) return Math.min(sub.maxMarks, failScore);
        const failIdx = exam.subjects.length > 1 ? 1 : 0;
        if (profile.failOne && idx === failIdx) return Math.min(sub.maxMarks, failScore);
        const ratio = profile.ratios[idx % profile.ratios.length];
        return Math.min(sub.maxMarks, Math.max(sub.passMarks, Math.round(sub.maxMarks * ratio)));
      });
      return [profile.enrollment, profile.name, ...marks];
    });

    const ws = window.XLSX.utils.aoa_to_sheet([headers, ...dataRows]);
    ws['!cols'] = headers.map((h, i) => ({
      wch: i === 0 ? 16 : i === 1 ? 24 : Math.max(14, h.length + 3),
    }));

    const wb = window.XLSX.utils.book_new();
    window.XLSX.utils.book_append_sheet(wb, ws, 'Results');
    window.XLSX.writeFile(wb, `${exam.id}-sample-17-students.xlsx`);
    showToast(`Downloaded 17-student sample Excel matching "${exam.name}".`, 'success');
  }

  /* ── Load & Render Exams ────────────────────────────────────────────────── */
  function getExamById(examId) {
    return state.exams.find((e) => e.id === examId) || null;
  }

  function populateExamSelects() {
    const optionsHtml = state.exams.length
      ? state.exams
          .map((e) => {
            const tag = e.evaluationType === 'cgpa' ? ' [RGPV CGPA]' : ' [Marks-Based]';
            return `<option value="${escapeHtml(e.id)}">${escapeHtml(e.name + tag)}</option>`;
          })
          .join('')
      : '<option value="">No exams created yet</option>';

    uploadExamSelect.innerHTML = optionsHtml;
    resultsExamSelect.innerHTML = optionsHtml;
    uploadExamSelect.disabled = state.exams.length === 0;
    resultsExamSelect.disabled = state.exams.length === 0;

    if (state.exams.length === 0) {
      state.selectedUploadExamId = '';
      state.selectedResultsExamId = '';
    } else {
      if (!getExamById(state.selectedUploadExamId)) state.selectedUploadExamId = state.exams[0].id;
      if (!getExamById(state.selectedResultsExamId)) state.selectedResultsExamId = state.exams[0].id;
      uploadExamSelect.value = state.selectedUploadExamId;
      resultsExamSelect.value = state.selectedResultsExamId;
    }

    syncUploadPanelWithExam();
  }

  function renderExamsTable() {
    examsLoading.classList.add('hidden');
    if (state.exams.length === 0) {
      examsEmpty.classList.remove('hidden');
      examsTableWrap.classList.add('hidden');
      return;
    }

    examsEmpty.classList.add('hidden');
    examsTableWrap.classList.remove('hidden');

    examsTableBody.innerHTML = state.exams
      .map((exam) => {
        const isCgpa = exam.evaluationType === 'cgpa';
        const subjectList = isCgpa
          ? exam.subjects.map((s) => `${escapeHtml(s.name)} (${escapeHtml(s.credits)} Cr)`).join(', ')
          : exam.subjects.map((s) => `${escapeHtml(s.name)} (${escapeHtml(s.passMarks)}/${escapeHtml(s.maxMarks)})`).join(', ');
        const totalBadge = isCgpa ? `${exam.totalCredits} Cr` : `${exam.totalMaxMarks} Marks`;
        const dateStr = exam.createdAt
          ? new Date(exam.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
          : '—';

        return `
          <tr>
            <td><strong>${escapeHtml(exam.name)}</strong></td>
            <td>
              <span class="badge ${isCgpa ? 'badge-grade' : 'badge-neutral'}">
                ${isCgpa ? 'RGPV CGPA' : 'Marks-Based'}
              </span>
            </td>
            <td style="max-width: 280px; font-size: 0.8rem; color: var(--text-secondary);">${subjectList}</td>
            <td class="text-right mono">${escapeHtml(totalBadge)}</td>
            <td class="text-right mono"><strong>${escapeHtml(exam.resultCount ?? 0)}</strong></td>
            <td style="white-space: nowrap; font-size: 0.82rem; color: var(--text-secondary);">${escapeHtml(dateStr)}</td>
            <td class="text-right">
              <div class="action-group">
                <button type="button" class="btn btn-soft btn-xs" data-action="template-exam" data-id="${escapeHtml(exam.id)}">↓ .xlsx</button>
                <button type="button" class="btn btn-secondary btn-xs" data-action="upload-exam" data-id="${escapeHtml(exam.id)}">Upload</button>
                <button type="button" class="btn btn-secondary btn-xs" data-action="view-exam" data-id="${escapeHtml(exam.id)}">Results</button>
                <button type="button" class="btn btn-danger btn-xs" data-action="delete-exam" data-id="${escapeHtml(exam.id)}">Del</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join('');
  }

  function loadExams() {
    state.exams = ResultStore.listExams().map((exam) => ({
      ...exam.toJSON(),
      resultCount: ResultStore.countResultsByExam(exam.id),
    }));
    renderExamsTable();
    populateExamSelects();
  }

  examNameInput.addEventListener('input', () => createExamError.classList.add('hidden'));

  createExamForm.addEventListener('submit', (event) => {
    event.preventDefault();
    createExamError.classList.add('hidden');

    const name = examNameInput.value.trim();
    const evaluationType = getCurrentBuilderMode();
    const rows = Array.from(subjectRowsContainer.querySelectorAll('.subject-row'));

    const subjects = rows.map((r) => {
      const subName = r.querySelector('.subject-name-input').value.trim();
      if (evaluationType === 'cgpa') {
        return { name: subName, credits: Number(r.querySelector('.subject-credit-input').value) };
      }
      return {
        name: subName,
        maxMarks: Number(r.querySelector('.subject-max-input').value),
        passMarks: Number(r.querySelector('.subject-pass-input').value),
      };
    });

    try {
      const exam = new Exam({ name, evaluationType, subjects });
      ResultStore.saveExam(exam);

      showToast(`Exam "${exam.name}" created!`, 'success');
      examNameInput.value = '';
      resetSubjectRows();
      state.selectedUploadExamId = exam.id;
      state.selectedResultsExamId = exam.id;
      loadExams();
    } catch (err) {
      const msg = err.message || 'Could not create exam.';
      createExamErrorText.textContent = msg;
      createExamError.classList.remove('hidden');
      showToast(msg, 'error');
      if (msg.toLowerCase().includes('already exists') || msg.toLowerCase().includes('exam name')) {
        examNameInput.focus();
        examNameInput.select();
      }
    }
  });

  refreshExamsBtn.addEventListener('click', () => {
    loadExams();
    showToast('Exams list refreshed.', 'info');
  });

  examsTableBody.addEventListener('click', (event) => {
    const btn = event.target.closest('button[data-action]');
    if (!btn) return;
    const action = btn.dataset.action;
    const examId = btn.dataset.id;
    const exam = getExamById(examId);
    if (!exam) return;

    if (action === 'template-exam') {
      downloadExcelTemplateForExam(exam);
    } else if (action === 'view-exam') {
      state.selectedResultsExamId = examId;
      resultsExamSelect.value = examId;
      switchTab('results');
    } else if (action === 'upload-exam') {
      state.selectedUploadExamId = examId;
      uploadExamSelect.value = examId;
      resetSpreadsheetState();
      syncUploadPanelWithExam();
      switchTab('upload');
    } else if (action === 'delete-exam') {
      openConfirmModal(
        'Delete Examination',
        `Delete "${exam.name}" and all ${exam.resultCount ?? 0} associated student result(s)? This cannot be undone.`,
        'Delete',
        'btn-danger-solid',
        () => {
          ResultStore.deleteExam(examId);
          showToast(`Deleted exam "${exam.name}".`, 'success');
          loadExams();
        }
      );
    }
  });

  /* ── Upload Tab (Excel / CSV + Manual Entry) ────────────────────────────── */
  uploadModeBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.uploadMode;
      uploadModeBtns.forEach((b) => b.classList.toggle('active', b === btn));
      uploadExcelPanel.classList.toggle('hidden', mode !== 'excel');
      uploadManualPanel.classList.toggle('hidden', mode !== 'manual');
    });
  });

  function resetSpreadsheetState() {
    state.pendingUpload = null;
    sheetFileInput.value = '';
    sheetFileLabel.textContent =
      'Click to choose an Excel (.xlsx / .xls) or CSV file, or drag & drop here';
    sheetFileSubtext.textContent =
      'Parsed and validated locally before saving — nothing is saved until you click Confirm Upload';
    sheetErrorsBox.classList.add('hidden');
    sheetPreviewBox.classList.add('hidden');
  }

  function syncUploadPanelWithExam() {
    const exam = getExamById(state.selectedUploadExamId);
    if (!exam) {
      uploadExamHint.textContent = 'Create an exam in the Exams tab first.';
      excelExpectedHeaders.textContent = 'Enrollment | Name | <Subject 1> | ...';
      downloadTemplateBtn.disabled = true;
      downloadSampleBtn.disabled = true;
      manualCgpaWrap.classList.add('hidden');
      manualSubjectInputs.innerHTML = '<p class="form-hint">Create an exam first to enter results.</p>';
      manualSaveBtn.disabled = true;
      return;
    }

    const isCgpa = exam.evaluationType === 'cgpa';
    uploadExamHint.textContent = isCgpa
      ? `RGPV Grading System · ${exam.subjects.length} subject(s) · Total Credits: ${exam.totalCredits} (Accepts grades A+–F or marks 0–100)`
      : `Marks-Based Mid-Sem System · ${exam.subjects.length} subject(s) · Max total: ${exam.totalMaxMarks} marks`;

    excelExpectedHeaders.textContent =
      ['Enrollment', 'Name', ...exam.subjects.map((s) => s.name)].join(' | ') +
      (isCgpa ? ' | CGPA (optional)' : '');

    downloadTemplateBtn.disabled = false;
    downloadSampleBtn.disabled = false;

    manualCgpaWrap.classList.toggle('hidden', !isCgpa);
    manualSubjectsLabel.textContent = isCgpa ? 'Subject Grades (RGPV Scale)' : 'Subject Marks';

    manualSubjectInputs.innerHTML = exam.subjects
      .map((sub, idx) => {
        if (isCgpa) {
          return `
            <div class="form-group">
              <label for="manualSub_${idx}" class="form-label">
                ${escapeHtml(sub.name)} <span class="form-hint">(${escapeHtml(sub.credits)} Cr)</span>
              </label>
              <select id="manualSub_${idx}" class="select mono manual-mark-input" data-subject="${escapeHtml(sub.name)}" required>
                ${buildGradeSelectOptions('A')}
              </select>
            </div>
          `;
        }
        return `
          <div class="form-group">
            <label for="manualSub_${idx}" class="form-label">
              ${escapeHtml(sub.name)} <span class="form-hint">(Pass ${escapeHtml(sub.passMarks)} / Max ${escapeHtml(sub.maxMarks)})</span>
            </label>
            <input
              type="number"
              id="manualSub_${idx}"
              class="input mono manual-mark-input"
              data-subject="${escapeHtml(sub.name)}"
              min="0"
              max="${escapeHtml(sub.maxMarks)}"
              step="any"
              placeholder="0 - ${escapeHtml(sub.maxMarks)}"
              required
            />
          </div>
        `;
      })
      .join('');

    manualSaveBtn.disabled = false;
  }

  uploadExamSelect.addEventListener('change', () => {
    state.selectedUploadExamId = uploadExamSelect.value;
    sheetSuccessBox.classList.add('hidden');
    resetSpreadsheetState();
    syncUploadPanelWithExam();
  });

  downloadTemplateBtn.addEventListener('click', () =>
    downloadExcelTemplateForExam(getExamById(state.selectedUploadExamId))
  );
  downloadSampleBtn.addEventListener('click', () =>
    downloadSampleExcelForExam(getExamById(state.selectedUploadExamId))
  );

  function renderPreviewTable(validation) {
    const { exam, items, addedCount, updatedCount } = validation;
    const isCgpa = exam.evaluationType === 'cgpa';

    sheetPreviewTitle.textContent = `Preview Ready — ${items.length} Valid Student Row(s)`;
    sheetPreviewSummary.textContent = `${addedCount} new student(s) will be added · ${updatedCount} existing student(s) will be updated in "${exam.name}".`;

    const subjectHeaders = exam.subjects
      .map((s) =>
        isCgpa
          ? `<th class="text-center">${escapeHtml(s.name)}<br><small style="font-weight:500;">${escapeHtml(s.credits)} Cr</small></th>`
          : `<th class="text-right">${escapeHtml(s.name)}<br><small style="font-weight:500;">/${escapeHtml(s.maxMarks)}</small></th>`
      )
      .join('');

    sheetPreviewHead.innerHTML = isCgpa
      ? `
        <tr>
          <th style="width: 36px;">#</th>
          <th>Type</th>
          <th>Enrollment</th>
          <th>Name</th>
          ${subjectHeaders}
          <th class="text-right">Credits</th>
          <th class="text-right">SGPA</th>
          <th class="text-right">CGPA</th>
          <th class="text-center">Status</th>
        </tr>
      `
      : `
        <tr>
          <th style="width: 36px;">#</th>
          <th>Type</th>
          <th>Enrollment</th>
          <th>Name</th>
          ${subjectHeaders}
          <th class="text-right">Total</th>
          <th class="text-right">%</th>
          <th class="text-center">Status</th>
        </tr>
      `;

    sheetPreviewBody.innerHTML = items
      .map((item) => {
        const r = item.result.toJSON();
        const isPass = r.status === 'PASS';
        const isUpdate = item.action === 'update';

        if (isCgpa) {
          const gradeCells = exam.subjects
            .map((s) => `<td class="text-center mono"><strong>${escapeHtml(r.marks[s.name])}</strong></td>`)
            .join('');
          return `
            <tr>
              <td class="mono">${item.rowNumber}</td>
              <td><span class="badge ${isUpdate ? 'badge-update' : 'badge-new'}">${isUpdate ? 'UPD' : 'NEW'}</span></td>
              <td class="mono col-enroll"><strong>${escapeHtml(r.student.enrollment)}</strong></td>
              <td class="col-name">${escapeHtml(r.student.name)}</td>
              ${gradeCells}
              <td class="text-right mono">${escapeHtml(r.earnedCredits)}/${escapeHtml(r.totalCredits)}</td>
              <td class="text-right mono"><strong>${Number(r.sgpa).toFixed(2)}</strong></td>
              <td class="text-right mono">${Number(r.cgpa).toFixed(2)}</td>
              <td class="text-center"><span class="badge ${isPass ? 'badge-pass' : 'badge-fail'}">${escapeHtml(r.status)}</span></td>
            </tr>
          `;
        }

        const markCells = exam.subjects
          .map((s) => `<td class="text-right mono">${escapeHtml(r.marks[s.name])}</td>`)
          .join('');
        return `
          <tr>
            <td class="mono">${item.rowNumber}</td>
            <td><span class="badge ${isUpdate ? 'badge-update' : 'badge-new'}">${isUpdate ? 'UPD' : 'NEW'}</span></td>
            <td class="mono col-enroll"><strong>${escapeHtml(r.student.enrollment)}</strong></td>
            <td class="col-name">${escapeHtml(r.student.name)}</td>
            ${markCells}
            <td class="text-right mono"><strong>${escapeHtml(r.total)}</strong>/${escapeHtml(r.maxTotal)}</td>
            <td class="text-right mono">${Number(r.percentage).toFixed(1)}%</td>
            <td class="text-center"><span class="badge ${isPass ? 'badge-pass' : 'badge-fail'}">${escapeHtml(r.status)}</span></td>
          </tr>
        `;
      })
      .join('');

    sheetPreviewBox.classList.remove('hidden');
    refreshCppEngineStatus();
  }

  function handleSpreadsheetFile(file) {
    if (!file) return;
    sheetFileInput.value = '';
    sheetSuccessBox.classList.add('hidden');
    sheetErrorsBox.classList.add('hidden');
    sheetPreviewBox.classList.add('hidden');
    state.pendingUpload = null;

    if (!state.selectedUploadExamId) {
      return showToast('Please create or select an exam before uploading.', 'error');
    }
    if (typeof window.XLSX === 'undefined') {
      return showToast('SheetJS library not loaded.', 'error');
    }

    const ext = file.name.split('.').pop().toLowerCase();
    if (!['xlsx', 'xls', 'csv'].includes(ext)) {
      return showToast('Please upload an .xlsx, .xls, or .csv file.', 'error');
    }

    sheetFileLabel.textContent = `Selected: ${file.name}`;
    sheetFileSubtext.textContent = `Parsing ${(file.size / 1024).toFixed(1)} KB...`;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const buffer = new Uint8Array(e.target.result);
        const workbook = window.XLSX.read(buffer, { type: 'array' });
        const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
        const rows = window.XLSX.utils.sheet_to_json(firstSheet, {
          header: 1,
          defval: '',
          blankrows: true,
        });

        const validation = ResultStore.validateSpreadsheetRows(state.selectedUploadExamId, rows);
        if (!validation.ok) {
          sheetFileSubtext.textContent = `Validation failed for ${file.name}. Fix the errors below and re-upload.`;
          sheetErrorsTitle.textContent = validation.error || 'Validation failed.';
          sheetErrorsList.innerHTML = (validation.details || [])
            .map((msg) => `<li>${escapeHtml(msg)}</li>`)
            .join('');
          sheetErrorsBox.classList.remove('hidden');
          showToast(validation.error || 'Spreadsheet has validation errors.', 'error');
          return;
        }

        state.pendingUpload = {
          examId: state.selectedUploadExamId,
          filename: file.name,
          ...validation,
        };
        sheetFileSubtext.textContent = `${validation.items.length} valid row(s) parsed from "${file.name}". Review below and click Confirm Upload.`;
        renderPreviewTable(validation);
      } catch (err) {
        sheetFileSubtext.textContent = 'Could not read spreadsheet.';
        sheetErrorsTitle.textContent = 'File Parse Error';
        sheetErrorsList.innerHTML = `<li>${escapeHtml(err.message || 'Invalid Excel/CSV file.')}</li>`;
        sheetErrorsBox.classList.remove('hidden');
        showToast('Could not parse the selected spreadsheet.', 'error');
      }
    };
    reader.readAsArrayBuffer(file);
  }

  sheetDropzone.addEventListener('click', () => sheetFileInput.click());
  sheetDropzone.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      sheetFileInput.click();
    }
  });
  sheetFileInput.addEventListener('change', () => handleSpreadsheetFile(sheetFileInput.files[0]));
  sheetDropzone.addEventListener('dragover', (e) => {
    e.preventDefault();
    sheetDropzone.classList.add('dragover');
  });
  sheetDropzone.addEventListener('dragleave', () => sheetDropzone.classList.remove('dragover'));
  sheetDropzone.addEventListener('drop', (e) => {
    e.preventDefault();
    sheetDropzone.classList.remove('dragover');
    handleSpreadsheetFile(e.dataTransfer.files[0]);
  });

  cancelPreviewBtn.addEventListener('click', () => {
    resetSpreadsheetState();
    showToast('Upload cancelled.', 'info');
  });

  confirmUploadBtn.addEventListener('click', () => {
    if (!state.pendingUpload) return;
    try {
      const summary = ResultStore.commitValidatedResults(
        state.pendingUpload.examId,
        state.pendingUpload.items
      );
      sheetSuccessTitle.textContent = 'Results Saved Successfully';
      sheetSuccessText.textContent = `${summary.addedCount} added, ${summary.updatedCount} updated (${summary.totalCount} total) in "${summary.examName}".`;
      sheetSuccessBox.classList.remove('hidden');
      resetSpreadsheetState();
      loadExams();
      showToast(`Upload complete: ${summary.addedCount} added, ${summary.updatedCount} updated.`, 'success');
    } catch (err) {
      showToast(err.message || 'Could not save uploaded results.', 'error');
    }
  });

  manualResultForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const exam = ResultStore.getExam(state.selectedUploadExamId);
    if (!exam) return showToast('Please select an exam first.', 'error');

    const isCgpa = exam.evaluationType === 'cgpa';
    const enrollment = normalizeEnrollment(manualEnrollment.value);
    const name = manualName.value.trim();
    const marks = {};
    manualSubjectInputs.querySelectorAll('.manual-mark-input').forEach((inp) => {
      marks[inp.dataset.subject] = isCgpa ? inp.value : inp.value === '' ? '' : Number(inp.value);
    });
    const customCgpa = isCgpa && manualCustomCgpa.value.trim() !== '' ? Number(manualCustomCgpa.value) : null;

    try {
      const student = new Student(name, enrollment);
      const result = new Result({ student, exam, marks, customCgpa });
      const { updated } = ResultStore.saveResult(result);
      showToast(`${updated ? 'Updated' : 'Added'} result for ${student.name}.`, 'success');
      manualResultForm.reset();
      loadExams();
      refreshCppEngineStatus();
    } catch (err) {
      showToast(err.message || 'Could not save result.', 'error');
    }
  });

  /* ── Results Tab (Dual-Mode Table + Search + Edit + Delete + Excel Export) ─ */
  function renderResultsTable() {
    const exam = state.currentResultsExam;
    const isCgpa = exam && exam.evaluationType === 'cgpa';
    const query = resultsSearchInput.value.trim().toLowerCase();

    const filtered = state.currentResults.filter((r) => {
      if (!query) return true;
      return (
        r.student.name.toLowerCase().includes(query) ||
        r.student.enrollment.toLowerCase().includes(query)
      );
    });

    const total = state.currentResults.length;
    const passed = state.currentResults.filter((r) => r.status === 'PASS').length;
    const failed = total - passed;
    const passRate = total > 0 ? ((passed / total) * 100).toFixed(1) : '0';

    statTotal.textContent = String(total);
    statPassed.textContent = String(passed);
    statFailed.textContent = String(failed);
    statPassRate.textContent = `${passRate}%`;

    const passedList = state.currentResults.filter((r) => r.status === 'PASS');
    const pool = passedList.length > 0 ? passedList : state.currentResults;
    if (pool.length > 0) {
      if (isCgpa) {
        const top = pool.reduce((best, cur) => (cur.sgpa > best.sgpa ? cur : best), pool[0]);
        statTopScore.textContent = `${Number(top.sgpa).toFixed(2)} SGPA`;
        statTopName.textContent = top.student.name;
      } else {
        const top = pool.reduce((best, cur) => (cur.percentage > best.percentage ? cur : best), pool[0]);
        statTopScore.textContent = `${top.total}/${top.maxTotal}`;
        statTopName.textContent = `${top.student.name} (${Number(top.percentage).toFixed(1)}%)`;
      }
    } else {
      statTopScore.textContent = '—';
      statTopName.textContent = '—';
    }

    resultsStats.classList.toggle('hidden', total === 0);
    exportResultsExcelBtn.classList.toggle('hidden', total === 0);

    if (!exam || filtered.length === 0) {
      resultsTableWrap.classList.add('hidden');
      resultsEmpty.classList.remove('hidden');
      resultsEmptyTitle.textContent = total === 0 ? 'No Results Uploaded Yet' : 'No Matching Students';
      resultsEmptyText.textContent =
        total === 0
          ? 'Upload an Excel file or add students manually from the Upload Results tab.'
          : `No student matched "${resultsSearchInput.value.trim()}".`;
      return;
    }

    resultsEmpty.classList.add('hidden');
    resultsTableWrap.classList.remove('hidden');

    const subjectCols = exam.subjects
      .map((s) =>
        isCgpa
          ? `<th class="text-center">${escapeHtml(s.name)}<br><small style="font-weight:500;">${escapeHtml(s.credits)} Cr</small></th>`
          : `<th class="text-right">${escapeHtml(s.name)}<br><small style="font-weight:500;">/${escapeHtml(s.maxMarks)}</small></th>`
      )
      .join('');

    resultsTableHead.innerHTML = isCgpa
      ? `
        <tr>
          <th>Enrollment</th>
          <th>Student Name</th>
          ${subjectCols}
          <th class="text-right">Credits</th>
          <th class="text-right">SGPA</th>
          <th class="text-right">CGPA</th>
          <th class="text-center">Status</th>
          <th class="text-right">Actions</th>
        </tr>
      `
      : `
        <tr>
          <th>Enrollment</th>
          <th>Student Name</th>
          ${subjectCols}
          <th class="text-right">Total</th>
          <th class="text-right">%</th>
          <th class="text-center">Status</th>
          <th class="text-right">Actions</th>
        </tr>
      `;

    resultsTableBody.innerHTML = filtered
      .map((r) => {
        const isPass = r.status === 'PASS';
        if (isCgpa) {
          const gradeCells = exam.subjects
            .map((s) => `<td class="text-center mono"><strong>${escapeHtml(r.marks[s.name] ?? '—')}</strong></td>`)
            .join('');
          return `
            <tr>
              <td class="mono col-enroll"><strong>${escapeHtml(r.student.enrollment)}</strong></td>
              <td class="col-name">${escapeHtml(r.student.name)}</td>
              ${gradeCells}
              <td class="text-right mono">${escapeHtml(r.earnedCredits)}/${escapeHtml(r.totalCredits)}</td>
              <td class="text-right mono"><strong>${Number(r.sgpa).toFixed(2)}</strong></td>
              <td class="text-right mono">${Number(r.cgpa).toFixed(2)}</td>
              <td class="text-center"><span class="badge ${isPass ? 'badge-pass' : 'badge-fail'}">${escapeHtml(r.status)}</span></td>
              <td class="text-right">
                <div class="action-group">
                  <button type="button" class="btn btn-soft btn-xs" data-res-action="edit" data-enrollment="${escapeHtml(r.student.enrollment)}">Edit</button>
                  <button type="button" class="btn btn-danger btn-xs" data-res-action="delete" data-enrollment="${escapeHtml(r.student.enrollment)}">Del</button>
                </div>
              </td>
            </tr>
          `;
        }

        const markCells = exam.subjects
          .map((s) => `<td class="text-right mono">${escapeHtml(r.marks[s.name] ?? '—')}</td>`)
          .join('');
        return `
          <tr>
            <td class="mono col-enroll"><strong>${escapeHtml(r.student.enrollment)}</strong></td>
            <td class="col-name">${escapeHtml(r.student.name)}</td>
            ${markCells}
            <td class="text-right mono"><strong>${escapeHtml(r.total)}</strong>/${escapeHtml(r.maxTotal)}</td>
            <td class="text-right mono">${Number(r.percentage).toFixed(1)}%</td>
            <td class="text-center"><span class="badge ${isPass ? 'badge-pass' : 'badge-fail'}">${escapeHtml(r.status)}</span></td>
            <td class="text-right">
              <div class="action-group">
                <button type="button" class="btn btn-soft btn-xs" data-res-action="edit" data-enrollment="${escapeHtml(r.student.enrollment)}">Edit</button>
                <button type="button" class="btn btn-danger btn-xs" data-res-action="delete" data-enrollment="${escapeHtml(r.student.enrollment)}">Del</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join('');
  }

  function loadResultsForExam(examId) {
    resultsLoading.classList.add('hidden');
    if (!examId) {
      state.currentResultsExam = null;
      state.currentResults = [];
      renderResultsTable();
      return;
    }

    const { exam, results } = ResultStore.listResultsByExam(examId);
    state.currentResultsExam = exam ? exam.toJSON() : null;
    state.currentResults = results.map((r) => r.toJSON());
    renderResultsTable();
    refreshCppEngineStatus();
  }

  resultsExamSelect.addEventListener('change', () => {
    state.selectedResultsExamId = resultsExamSelect.value;
    resultsSearchInput.value = '';
    loadResultsForExam(state.selectedResultsExamId);
  });

  resultsSearchInput.addEventListener('input', renderResultsTable);
  refreshResultsBtn.addEventListener('click', () => {
    loadResultsForExam(state.selectedResultsExamId);
    showToast('Results refreshed.', 'info');
  });

  exportResultsExcelBtn.addEventListener('click', () => {
    const exam = state.currentResultsExam;
    if (!exam || state.currentResults.length === 0) return showToast('No results to export.', 'error');
    if (typeof window.XLSX === 'undefined') return showToast('SheetJS library failed to load.', 'error');

    const isCgpa = exam.evaluationType === 'cgpa';
    const headers = isCgpa
      ? ['Enrollment', 'Name', ...exam.subjects.map((s) => `${s.name} (${s.credits}Cr)`), 'Earned Credits', 'Total Credits', 'SGPA', 'CGPA', 'Result Des.']
      : ['Enrollment', 'Name', ...exam.subjects.map((s) => `${s.name} (/${s.maxMarks})`), 'Total', 'Max Total', 'Percentage (%)', 'Status'];

    const rows = state.currentResults.map((r) =>
      isCgpa
        ? [r.student.enrollment, r.student.name, ...exam.subjects.map((s) => r.marks[s.name]), r.earnedCredits, r.totalCredits, Number(r.sgpa), Number(r.cgpa), r.status]
        : [r.student.enrollment, r.student.name, ...exam.subjects.map((s) => r.marks[s.name]), r.total, r.maxTotal, Number(r.percentage), r.status]
    );

    const ws = window.XLSX.utils.aoa_to_sheet([headers, ...rows]);
    ws['!cols'] = headers.map((h, i) => ({ wch: i === 0 ? 16 : i === 1 ? 24 : Math.max(12, h.length + 2) }));
    const wb = window.XLSX.utils.book_new();
    window.XLSX.utils.book_append_sheet(wb, ws, 'Results Report');
    window.XLSX.writeFile(wb, `${exam.id}-results-report.xlsx`);
    showToast(`Exported ${rows.length} result(s) to Excel.`, 'success');
  });

  resultsTableBody.addEventListener('click', (event) => {
    const btn = event.target.closest('button[data-res-action]');
    if (!btn) return;
    const action = btn.dataset.resAction;
    const enrollment = btn.dataset.enrollment;
    const record = state.currentResults.find((r) => r.student.enrollment === enrollment);
    if (!record) return;

    if (action === 'edit') {
      openEditModal(record);
    } else if (action === 'delete') {
      openConfirmModal(
        'Delete Student Result',
        `Delete result for ${record.student.name} (${record.student.enrollment}) from "${record.examName}"?`,
        'Delete',
        'btn-danger-solid',
        () => {
          ResultStore.deleteResult(state.selectedResultsExamId, record.student.enrollment);
          showToast(`Deleted result for ${record.student.enrollment}.`, 'success');
          loadResultsForExam(state.selectedResultsExamId);
          loadExams();
        }
      );
    }
  });

  /* ── Edit Result Modal ──────────────────────────────────────────────────── */
  function openEditModal(record) {
    const exam = state.currentResultsExam;
    if (!exam) return;
    const isCgpa = exam.evaluationType === 'cgpa';

    editPrevEnrollment.value = record.student.enrollment;
    editEnrollment.value = record.student.enrollment;
    editName.value = record.student.name;

    editCgpaWrap.classList.toggle('hidden', !isCgpa);
    editCustomCgpa.value = isCgpa && record.customCgpa !== null && record.customCgpa !== undefined ? record.customCgpa : '';
    editSubjectsLabel.textContent = isCgpa ? 'Subject Grades' : 'Subject Marks';

    editSubjectInputs.innerHTML = exam.subjects
      .map((sub, idx) => {
        if (isCgpa) {
          return `
            <div class="form-group">
              <label for="editSub_${idx}" class="form-label">${escapeHtml(sub.name)} <span class="form-hint">(${escapeHtml(sub.credits)} Cr)</span></label>
              <select id="editSub_${idx}" class="select mono edit-mark-input" data-subject="${escapeHtml(sub.name)}" required>
                ${buildGradeSelectOptions(record.marks[sub.name] || 'A')}
              </select>
            </div>
          `;
        }
        return `
          <div class="form-group">
            <label for="editSub_${idx}" class="form-label">${escapeHtml(sub.name)} <span class="form-hint">(Pass ${escapeHtml(sub.passMarks)} / Max ${escapeHtml(sub.maxMarks)})</span></label>
            <input type="number" id="editSub_${idx}" class="input mono edit-mark-input" data-subject="${escapeHtml(sub.name)}" value="${escapeHtml(record.marks[sub.name] ?? '')}" min="0" max="${escapeHtml(sub.maxMarks)}" step="any" required />
          </div>
        `;
      })
      .join('');

    editModal.classList.remove('hidden');
    editName.focus();
  }

  function closeEditModal() {
    editModal.classList.add('hidden');
  }

  closeEditModalBtn.addEventListener('click', closeEditModal);
  cancelEditBtn.addEventListener('click', closeEditModal);
  editModal.addEventListener('click', (e) => {
    if (e.target === editModal) closeEditModal();
  });

  editResultForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const exam = ResultStore.getExam(state.selectedResultsExamId);
    if (!exam) return;
    const isCgpa = exam.evaluationType === 'cgpa';

    const marks = {};
    editSubjectInputs.querySelectorAll('.edit-mark-input').forEach((inp) => {
      marks[inp.dataset.subject] = isCgpa ? inp.value : inp.value === '' ? '' : Number(inp.value);
    });
    const customCgpa = isCgpa && editCustomCgpa.value.trim() !== '' ? Number(editCustomCgpa.value) : null;

    try {
      const student = new Student(editName.value.trim(), normalizeEnrollment(editEnrollment.value));
      const result = new Result({ student, exam, marks, customCgpa });
      ResultStore.saveResult(result, editPrevEnrollment.value);

      showToast(`Updated result for ${student.name}.`, 'success');
      closeEditModal();
      loadResultsForExam(state.selectedResultsExamId);
    } catch (err) {
      showToast(err.message || 'Could not update result.', 'error');
    }
  });

  /* ── Confirm Modal ──────────────────────────────────────────────────────── */
  function openConfirmModal(title, message, confirmLabel, btnClass, onConfirm) {
    confirmModalTitle.textContent = title;
    confirmModalMessage.textContent = message;
    proceedConfirmBtn.textContent = confirmLabel || 'Confirm';
    proceedConfirmBtn.className = `btn ${btnClass || 'btn-danger-solid'}`;
    state.pendingConfirmAction = onConfirm;
    confirmModal.classList.remove('hidden');
  }

  function closeConfirmModal() {
    confirmModal.classList.add('hidden');
    state.pendingConfirmAction = null;
  }

  closeConfirmModalBtn.addEventListener('click', closeConfirmModal);
  cancelConfirmBtn.addEventListener('click', closeConfirmModal);
  confirmModal.addEventListener('click', (e) => {
    if (e.target === confirmModal) closeConfirmModal();
  });

  proceedConfirmBtn.addEventListener('click', () => {
    if (!state.pendingConfirmAction) return;
    try {
      state.pendingConfirmAction();
      closeConfirmModal();
    } catch (err) {
      showToast(err.message || 'Action failed.', 'error');
    }
  });

  /* ── Logout & Boot ──────────────────────────────────────────────────────── */
  logoutBtn.addEventListener('click', () => {
    sessionStorage.removeItem(SESSION_KEY);
    window.location.replace('faculty-login.html');
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeEditModal();
      closeConfirmModal();
    }
  });

  authGate.classList.add('hidden');
  dashboardShell.classList.remove('hidden');
  resetSubjectRows();
  loadExams();
  refreshCppEngineStatus();
})();
