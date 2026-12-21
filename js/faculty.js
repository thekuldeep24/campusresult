/**
 * Campus Result - Faculty Portal Script (js/faculty.js)
 *
 * Pure frontend (works directly via file:// or any static host).
 * - Fixed faculty password: `admin123` (session saved in sessionStorage)
 * - Data stored in browser localStorage via `ResultStore` (js/models.js)
 * - SheetJS (`XLSX` from js/xlsx.full.min.js) powers Excel (.xlsx) template
 *   generation and .xlsx / .xls / .csv upload with validation & preview table.
 */

(() => {
  'use strict';

  // Fixed faculty password & sessionStorage key
  const FACULTY_PASSWORD = 'admin123';
  const SESSION_KEY = 'cr_faculty_authenticated';

  const { Student, Exam, Result, ResultStore, normalizeEnrollment } = window.CampusModels;
  const page = document.body.dataset.page;
  const toastContainer = document.getElementById('toastContainer');

  /* ==========================================================================
   * Shared Helpers
   * ========================================================================== */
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

  function triggerFileDownload(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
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

  // Immediate sessionStorage guard: redirect if not logged in
  if (!isLoggedIn()) {
    window.location.replace('faculty-login.html');
    return;
  }

  // Application State
  const state = {
    exams: [],
    selectedUploadExamId: '',
    selectedResultsExamId: '',
    currentResultsExam: null,
    currentResults: [],
    pendingUpload: null, // { examId, filename, exam, items, addedCount, updatedCount }
    pendingConfirmAction: null,
  };

  // DOM References
  const authGate = document.getElementById('authGate');
  const dashboardShell = document.getElementById('dashboardShell');
  const logoutBtn = document.getElementById('logoutBtn');
  const exportJsonBtn = document.getElementById('exportJsonBtn');
  const importJsonBtn = document.getElementById('importJsonBtn');
  const importJsonInput = document.getElementById('importJsonInput');
  const cppEngineStatus = document.getElementById('cppEngineStatus');

  function refreshCppEngineStatus() {
    if (!cppEngineStatus) return;
    if (window.CppGradeEngine && window.CppGradeEngine.isReady()) {
      const count = window.CppGradeEngine.getEvaluationCount();
      cppEngineStatus.textContent = `⚡ C++17 WebAssembly Active (${count} marksheet evaluation${count === 1 ? '' : 's'})`;
    } else {
      cppEngineStatus.textContent = 'Grading Engine: JavaScript';
    }
  }

  // Tabs
  const tabBtns = Array.from(document.querySelectorAll('.tab-btn'));
  const tabPanels = Array.from(document.querySelectorAll('.tab-panel'));

  // Exams Tab
  const createExamForm = document.getElementById('createExamForm');
  const createExamError = document.getElementById('createExamError');
  const createExamErrorText = document.getElementById('createExamErrorText');
  const examNameInput = document.getElementById('examNameInput');
  const subjectRowsContainer = document.getElementById('subjectRowsContainer');
  const addSubjectBtn = document.getElementById('addSubjectBtn');
  const loadSamplePresetBtn = document.getElementById('loadSamplePresetBtn');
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

  // Manual Upload Form
  const manualResultForm = document.getElementById('manualResultForm');
  const manualEnrollment = document.getElementById('manualEnrollment');
  const manualName = document.getElementById('manualName');
  const manualSubjectInputs = document.getElementById('manualSubjectInputs');
  const manualSaveBtn = document.getElementById('manualSaveBtn');

  // Results Tab
  const resultsExamSelect = document.getElementById('resultsExamSelect');
  const resultsSearchInput = document.getElementById('resultsSearchInput');
  const refreshResultsBtn = document.getElementById('refreshResultsBtn');
  const resultsStats = document.getElementById('resultsStats');
  const statTotal = document.getElementById('statTotal');
  const statPassed = document.getElementById('statPassed');
  const statFailed = document.getElementById('statFailed');
  const statPassRate = document.getElementById('statPassRate');
  const statTopScore = document.getElementById('statTopScore');
  const statTopName = document.getElementById('statTopName');
  const exportResultsExcelBtn = document.getElementById('exportResultsExcelBtn');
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
  const editSubjectInputs = document.getElementById('editSubjectInputs');

  // Confirm Modal
  const confirmModal = document.getElementById('confirmModal');
  const confirmModalTitle = document.getElementById('confirmModalTitle');
  const confirmModalMessage = document.getElementById('confirmModalMessage');
  const closeConfirmModalBtn = document.getElementById('closeConfirmModalBtn');
  const cancelConfirmBtn = document.getElementById('cancelConfirmBtn');
  const proceedConfirmBtn = document.getElementById('proceedConfirmBtn');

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

  tabBtns.forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  /* ── Excel Template Generator (SheetJS) ─────────────────────────────────── */
  function downloadExcelTemplateForExam(exam) {
    if (!exam) {
      showToast('Select or create an exam first.', 'error');
      return;
    }
    if (typeof window.XLSX === 'undefined') {
      showToast('SheetJS library failed to load. Please check js/xlsx.full.min.js.', 'error');
      return;
    }

    // Exact required header row: Enrollment | Name | <subject 1> | <subject 2> | ...
    const headers = ['Enrollment', 'Name', ...exam.subjects.map((s) => s.name)];
    const exampleRow = [
      '0832CS251137',
      'KESHAV SHARMA',
      ...exam.subjects.map((s) => Math.min(s.maxMarks, Math.max(s.passMarks, Math.round(s.maxMarks * 0.85)))),
    ];

    const worksheet = window.XLSX.utils.aoa_to_sheet([headers, exampleRow]);
    worksheet['!cols'] = headers.map((header, idx) => ({
      wch: idx === 0 ? 16 : idx === 1 ? 22 : Math.max(14, header.length + 4),
    }));

    const workbook = window.XLSX.utils.book_new();
    window.XLSX.utils.book_append_sheet(workbook, worksheet, 'Results');
    window.XLSX.writeFile(workbook, `${exam.id}-template.xlsx`);
    showToast(`Downloaded Excel template for "${exam.name}".`, 'success');
  }

  /**
   * Generates a 17-student sample .xlsx matching the CURRENTLY SELECTED exam's
   * exact subjects, maxMarks, and passMarks (using the official CS batch roster).
   */
  function downloadSampleExcelForExam(exam) {
    if (!exam) {
      showToast('Select or create an exam first.', 'error');
      return;
    }
    if (typeof window.XLSX === 'undefined') {
      showToast('SheetJS library failed to load. Please check js/xlsx.full.min.js.', 'error');
      return;
    }

    const headers = ['Enrollment', 'Name', ...exam.subjects.map((s) => s.name)];
    const sampleProfiles = [
      { enrollment: '0832CS251137', name: 'KESHAV SHARMA', ratios: [0.92, 0.89, 0.94, 0.90, 0.91] },
      { enrollment: '0832CS251139', name: 'KESHVENDRA AHIRWAL', ratios: [0.84, 0.80, 0.82, 0.86, 0.79] },
      { enrollment: '0832CS251140', name: 'KHUSHI BAMNIYA', ratios: [0.91, 0.93, 0.88, 0.92, 0.95] },
      { enrollment: '0832CS251141', name: 'KHYATI DEVKAR', ratios: [0.78, 0.75, 0.81, 0.74, 0.77] },
      { enrollment: '0832CS251142', name: 'KIRTAN PATIDAR', ratios: [0.69, 0.72, 0.65, 0.70, 0.68] },
      { enrollment: '0832CS251143', name: 'KIRTAN SHAHANI', ratios: [0.86, 0.83, 0.85, 0.81, 0.88] },
      { enrollment: '0832CS251144', name: 'KRASHNA GAYAKWAD', ratios: [0.61, 0.58, 0.64, 0.60, 0.62] },
      { enrollment: '0832CS251146', name: 'KRATIK RAJPUT', ratios: [0.74, 0.71, 0.76, 0.73, 0.70] },
      { enrollment: '0832CS251147', name: 'KRISH KUSHWAH', failOne: true, ratios: [0.66, 0.60, 0.55, 0.62, 0.58] },
      { enrollment: '0832CS251148', name: 'KRISHNA CHOUHAN', ratios: [0.54, 0.52, 0.50, 0.57, 0.53] },
      { enrollment: '0832CS251149', name: 'KRISHNA DUBEY', ratios: [0.81, 0.79, 0.84, 0.82, 0.80] },
      { enrollment: '0832CS251150', name: 'KRISHNA KUMAWAT', ratios: [0.65, 0.63, 0.67, 0.61, 0.64] },
      { enrollment: '0832CS251151', name: 'KRISHNA NAIYER', failAll: true, ratios: [0.24, 0.27, 0.22, 0.25, 0.26] },
      { enrollment: '0832CS251152', name: 'KRISHNA VISHWKARMA', ratios: [0.47, 0.45, 0.44, 0.49, 0.46] },
      { enrollment: '0832CS251154', name: 'KRITIKA CHOUHAN', ratios: [0.89, 0.87, 0.90, 0.86, 0.91] },
      { enrollment: '0832CS251155', name: 'KU.RASHMI RATHOD', ratios: [0.76, 0.78, 0.73, 0.75, 0.79] },
      { enrollment: '0832CS251156', name: 'KULDEEP', ratios: [0.95, 0.92, 0.94, 0.91, 0.96] },
    ];

    const dataRows = sampleProfiles.map((profile) => {
      const marks = exam.subjects.map((sub, idx) => {
        const failScore = sub.passMarks > 0 ? Math.max(0, Math.floor(sub.passMarks * 0.75)) : 0;
        if (profile.failAll) {
          return Math.min(sub.maxMarks, failScore);
        }
        const failIdx = exam.subjects.length > 1 ? 1 : 0;
        if (profile.failOne && idx === failIdx) {
          return Math.min(sub.maxMarks, failScore);
        }
        const ratio = profile.ratios[idx % profile.ratios.length];
        const computed = Math.round(sub.maxMarks * ratio);
        return Math.min(sub.maxMarks, Math.max(sub.passMarks, computed));
      });
      return [profile.enrollment, profile.name, ...marks];
    });

    const worksheet = window.XLSX.utils.aoa_to_sheet([headers, ...dataRows]);
    worksheet['!cols'] = headers.map((header, idx) => ({
      wch: idx === 0 ? 16 : idx === 1 ? 24 : Math.max(14, header.length + 4),
    }));

    const workbook = window.XLSX.utils.book_new();
    window.XLSX.utils.book_append_sheet(workbook, worksheet, 'Results');
    window.XLSX.writeFile(workbook, `${exam.id}-sample-17-students.xlsx`);
    showToast(`Downloaded 17-student sample Excel matching "${exam.name}".`, 'success');
  }

  /* ── Subject Builder (Create Exam) ──────────────────────────────────────── */
  function addSubjectRow(name = '', maxMarks = 100, passMarks = 33) {
    const row = document.createElement('div');
    row.className = 'subject-row';
    row.innerHTML = `
      <input type="text" class="input subject-name-input" placeholder="Subject name (e.g. OOPM)" value="${escapeHtml(name)}" maxlength="60" required />
      <input type="number" class="input subject-max-input mono" placeholder="Max" title="Maximum marks" value="${escapeHtml(maxMarks)}" min="1" max="1000" step="any" required />
      <input type="number" class="input subject-pass-input mono" placeholder="Pass" title="Passing marks" value="${escapeHtml(passMarks)}" min="0" max="1000" step="any" required />
      <button type="button" class="icon-btn remove-subject-btn" title="Remove subject" aria-label="Remove subject">✕</button>
    `;

    const maxInput = row.querySelector('.subject-max-input');
    const passInput = row.querySelector('.subject-pass-input');

    // Keep pass marks valid automatically when max marks is lowered (e.g. 50 or 20)
    maxInput.addEventListener('change', () => {
      const maxVal = Number(maxInput.value);
      const passVal = Number(passInput.value);
      if (Number.isFinite(maxVal) && maxVal > 0 && (!Number.isFinite(passVal) || passVal > maxVal)) {
        passInput.value = String(Math.ceil(maxVal * 0.33));
      }
    });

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
    subjectRowsContainer.innerHTML = '';
    addSubjectRow('', 100, 33);
    addSubjectRow('', 100, 33);
    addSubjectRow('', 100, 33);
  }

  addSubjectBtn.addEventListener('click', () => addSubjectRow('', 100, 33));

  loadSamplePresetBtn.addEventListener('click', () => {
    examNameInput.value = 'Mid Sem 1 - 2026';
    subjectRowsContainer.innerHTML = '';
    ['OOPM', 'Data Structures', 'DBMS', 'Operating Systems', 'Mathematics'].forEach((sub) => {
      addSubjectRow(sub, 100, 33);
    });
    showToast('Filled sample exam matching sample/sample_results.xlsx.', 'info');
  });

  /* ── Load & Render Exams ────────────────────────────────────────────────── */
  function getExamById(examId) {
    return state.exams.find((e) => e.id === examId) || null;
  }

  function populateExamSelects() {
    const optionsHtml = state.exams.length
      ? state.exams
          .map((e) => `<option value="${escapeHtml(e.id)}">${escapeHtml(e.name)}</option>`)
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
      if (!getExamById(state.selectedUploadExamId)) {
        state.selectedUploadExamId = state.exams[0].id;
      }
      if (!getExamById(state.selectedResultsExamId)) {
        state.selectedResultsExamId = state.exams[0].id;
      }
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
        const subjectList = exam.subjects
          .map((s) => `${escapeHtml(s.name)} (${escapeHtml(s.passMarks)}/${escapeHtml(s.maxMarks)})`)
          .join(', ');
        const dateStr = exam.createdAt
          ? new Date(exam.createdAt).toLocaleDateString('en-IN', {
              day: '2-digit',
              month: 'short',
              year: 'numeric',
            })
          : '—';

        return `
          <tr>
            <td><strong>${escapeHtml(exam.name)}</strong></td>
            <td style="max-width: 300px; font-size: 0.84rem; color: var(--text-secondary);">${subjectList}</td>
            <td class="text-right mono">${escapeHtml(exam.totalMaxMarks)}</td>
            <td class="text-right mono"><strong>${escapeHtml(exam.resultCount ?? 0)}</strong></td>
            <td style="white-space: nowrap; font-size: 0.85rem; color: var(--text-secondary);">${escapeHtml(dateStr)}</td>
            <td class="text-right">
              <div class="action-group">
                <button type="button" class="btn btn-soft btn-sm" data-action="template-exam" data-id="${escapeHtml(exam.id)}" title="Download Excel template">↓ .xlsx</button>
                <button type="button" class="btn btn-secondary btn-sm" data-action="upload-exam" data-id="${escapeHtml(exam.id)}">Upload</button>
                <button type="button" class="btn btn-secondary btn-sm" data-action="view-exam" data-id="${escapeHtml(exam.id)}">Results</button>
                <button type="button" class="btn btn-danger btn-sm" data-action="delete-exam" data-id="${escapeHtml(exam.id)}">Delete</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join('');
  }

  function loadExams() {
    const examObjects = ResultStore.listExams();
    state.exams = examObjects.map((exam) => ({
      ...exam.toJSON(),
      resultCount: ResultStore.countResultsByExam(exam.id),
    }));
    renderExamsTable();
    populateExamSelects();
  }

  examNameInput.addEventListener('input', () => {
    createExamError.classList.add('hidden');
  });

  createExamForm.addEventListener('submit', (event) => {
    event.preventDefault();
    createExamError.classList.add('hidden');

    const name = examNameInput.value.trim();
    const rows = Array.from(subjectRowsContainer.querySelectorAll('.subject-row'));
    const subjects = rows.map((r) => ({
      name: r.querySelector('.subject-name-input').value.trim(),
      maxMarks: Number(r.querySelector('.subject-max-input').value),
      passMarks: Number(r.querySelector('.subject-pass-input').value),
    }));

    try {
      const exam = new Exam({ name, subjects });
      ResultStore.saveExam(exam);

      showToast(`Exam "${exam.name}" created! You can now download its Excel template.`, 'success');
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
        `Are you sure you want to delete "${exam.name}" and all ${exam.resultCount ?? 0} associated student result(s)? This cannot be undone.`,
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

  /* ── Upload Tab (Excel / CSV + Preview + Manual Entry) ──────────────────── */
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
      excelExpectedHeaders.textContent = 'Enrollment | Name | <Subject 1> | <Subject 2> | ...';
      downloadTemplateBtn.disabled = true;
      downloadSampleBtn.disabled = true;
      manualSubjectInputs.innerHTML =
        '<p class="form-hint">Create an exam first to enter subject marks.</p>';
      manualSaveBtn.disabled = true;
      return;
    }

    uploadExamHint.textContent = `${exam.subjects.length} subject(s) · Max total: ${exam.totalMaxMarks} marks`;
    excelExpectedHeaders.textContent = [
      'Enrollment',
      'Name',
      ...exam.subjects.map((s) => s.name),
    ].join(' | ');
    downloadTemplateBtn.disabled = false;
    downloadSampleBtn.disabled = false;

    manualSubjectInputs.innerHTML = exam.subjects
      .map(
        (sub, idx) => `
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
        `
      )
      .join('');

    manualSaveBtn.disabled = false;
  }

  uploadExamSelect.addEventListener('change', () => {
    state.selectedUploadExamId = uploadExamSelect.value;
    sheetSuccessBox.classList.add('hidden');
    resetSpreadsheetState();
    syncUploadPanelWithExam();
  });

  downloadTemplateBtn.addEventListener('click', () => {
    downloadExcelTemplateForExam(getExamById(state.selectedUploadExamId));
  });

  downloadSampleBtn.addEventListener('click', () => {
    downloadSampleExcelForExam(getExamById(state.selectedUploadExamId));
  });

  function renderPreviewTable(validation) {
    const { exam, items, addedCount, updatedCount } = validation;

    sheetPreviewTitle.textContent = `Preview Ready — ${items.length} Valid Student Row(s)`;
    sheetPreviewSummary.textContent = `${addedCount} new student(s) will be added · ${updatedCount} existing student(s) will be updated in "${exam.name}".`;

    const subjectHeaders = exam.subjects
      .map(
        (s) =>
          `<th class="text-right">${escapeHtml(s.name)}<br><small style="font-weight:500;">/${escapeHtml(s.maxMarks)}</small></th>`
      )
      .join('');

    sheetPreviewHead.innerHTML = `
      <tr>
        <th style="width: 38px;">#</th>
        <th>Type</th>
        <th>Enrollment</th>
        <th>Name</th>
        ${subjectHeaders}
        <th class="text-right">Total</th>
        <th class="text-right">%</th>
        <th class="text-center">Grade</th>
        <th class="text-center">Status</th>
      </tr>
    `;

    sheetPreviewBody.innerHTML = items
      .map((item) => {
        const r = item.result.toJSON();
        const isPass = r.status === 'PASS';
        const isUpdate = item.action === 'update';
        const markCells = exam.subjects
          .map((s) => `<td class="text-right mono">${escapeHtml(r.marks[s.name])}</td>`)
          .join('');

        return `
          <tr>
            <td class="mono">${item.rowNumber}</td>
            <td>
              <span class="badge ${isUpdate ? 'badge-update' : 'badge-new'}">
                ${isUpdate ? 'UPD' : 'NEW'}
              </span>
            </td>
            <td class="mono col-enroll"><strong>${escapeHtml(r.student.enrollment)}</strong></td>
            <td class="col-name">${escapeHtml(r.student.name)}</td>
            ${markCells}
            <td class="text-right mono"><strong>${escapeHtml(r.total)}</strong>/${escapeHtml(r.maxTotal)}</td>
            <td class="text-right mono">${Number(r.percentage).toFixed(1)}%</td>
            <td class="text-center"><span class="badge badge-grade">${escapeHtml(r.grade)}</span></td>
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
    // Allow re-uploading the exact same filename after fixing errors in Excel
    sheetFileInput.value = '';
    sheetSuccessBox.classList.add('hidden');
    sheetErrorsBox.classList.add('hidden');
    sheetPreviewBox.classList.add('hidden');
    state.pendingUpload = null;

    if (!state.selectedUploadExamId) {
      showToast('Please create or select an exam before uploading a file.', 'error');
      return;
    }

    if (typeof window.XLSX === 'undefined') {
      showToast('SheetJS library is not loaded. Check js/xlsx.full.min.js.', 'error');
      return;
    }

    const ext = file.name.split('.').pop().toLowerCase();
    if (!['xlsx', 'xls', 'csv'].includes(ext)) {
      showToast('Unsupported file type. Please upload an .xlsx, .xls, or .csv file.', 'error');
      return;
    }

    sheetFileLabel.textContent = `Selected: ${file.name}`;
    sheetFileSubtext.textContent = `Parsing ${(file.size / 1024).toFixed(1)} KB...`;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const buffer = new Uint8Array(e.target.result);
        const workbook = window.XLSX.read(buffer, { type: 'array' });
        if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
          throw new Error('The uploaded workbook has no worksheets.');
        }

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
        sheetErrorsList.innerHTML = `<li>${escapeHtml(err.message || 'Invalid or corrupted Excel/CSV file.')}</li>`;
        sheetErrorsBox.classList.remove('hidden');
        showToast('Could not parse the selected spreadsheet.', 'error');
      }
    };
    reader.onerror = () => showToast('Failed to read file.', 'error');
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
      const { examId, items } = state.pendingUpload;
      const summary = ResultStore.commitValidatedResults(examId, items);

      const message = `${summary.addedCount} added, ${summary.updatedCount} updated (${summary.totalCount} total) in "${summary.examName}".`;
      sheetSuccessTitle.textContent = 'Results Saved Successfully';
      sheetSuccessText.textContent = message;
      sheetSuccessBox.classList.remove('hidden');

      resetSpreadsheetState();
      loadExams();
      showToast(`Upload complete: ${summary.addedCount} added, ${summary.updatedCount} updated.`, 'success');
    } catch (err) {
      showToast(err.message || 'Could not save uploaded results.', 'error');
    }
  });

  // Manual single student save
  manualResultForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const exam = ResultStore.getExam(state.selectedUploadExamId);
    if (!exam) {
      showToast('Please select an exam first.', 'error');
      return;
    }

    const enrollment = normalizeEnrollment(manualEnrollment.value);
    const name = manualName.value.trim();
    const marks = {};
    manualSubjectInputs.querySelectorAll('.manual-mark-input').forEach((inp) => {
      marks[inp.dataset.subject] = inp.value === '' ? '' : Number(inp.value);
    });

    try {
      const student = new Student(name, enrollment);
      const result = new Result({ student, exam, marks });
      const { updated } = ResultStore.saveResult(result);

      showToast(
        `${updated ? 'Updated' : 'Added'} result for ${student.name} (${student.enrollment}).`,
        'success'
      );
      manualResultForm.reset();
      loadExams();
    } catch (err) {
      showToast(err.message || 'Could not save result.', 'error');
    }
  });

  /* ── Results Tab (Table + Search + Edit + Delete) ───────────────────────── */
  function renderResultsTable() {
    const exam = state.currentResultsExam;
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
      const top = pool.reduce((best, cur) => (cur.percentage > best.percentage ? cur : best), pool[0]);
      statTopScore.textContent = `${Number(top.percentage).toFixed(1)}%`;
      statTopName.textContent = `${top.student.name} (${top.grade})`;
    } else {
      statTopScore.textContent = '—';
      statTopName.textContent = '—';
    }

    resultsStats.classList.toggle('hidden', total === 0);
    exportResultsExcelBtn.classList.toggle('hidden', total === 0);

    if (!exam || filtered.length === 0) {
      resultsTableWrap.classList.add('hidden');
      resultsEmpty.classList.remove('hidden');
      resultsEmptyTitle.textContent =
        total === 0 ? 'No Results Uploaded Yet' : 'No Matching Students';
      resultsEmptyText.textContent =
        total === 0
          ? 'Upload an Excel file or add students manually from the Upload Results tab.'
          : `No student matched "${resultsSearchInput.value.trim()}".`;
      return;
    }

    resultsEmpty.classList.add('hidden');
    resultsTableWrap.classList.remove('hidden');

    const subjectCols = exam.subjects
      .map(
        (s) =>
          `<th class="text-right">${escapeHtml(s.name)}<br><small style="font-weight:500;">/${escapeHtml(s.maxMarks)}</small></th>`
      )
      .join('');

    resultsTableHead.innerHTML = `
      <tr>
        <th>Enrollment</th>
        <th>Student Name</th>
        ${subjectCols}
        <th class="text-right">Total</th>
        <th class="text-right">%</th>
        <th class="text-center">Grade</th>
        <th class="text-center">Status</th>
        <th class="text-right">Actions</th>
      </tr>
    `;

    resultsTableBody.innerHTML = filtered
      .map((r) => {
        const isPass = r.status === 'PASS';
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
            <td class="text-center"><span class="badge badge-grade">${escapeHtml(r.grade)}</span></td>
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

  // Export computed exam results report to Excel (.xlsx)
  exportResultsExcelBtn.addEventListener('click', () => {
    const exam = state.currentResultsExam;
    if (!exam || state.currentResults.length === 0) {
      showToast('No results to export for this exam.', 'error');
      return;
    }
    if (typeof window.XLSX === 'undefined') {
      showToast('SheetJS library failed to load.', 'error');
      return;
    }

    const headers = [
      'Enrollment',
      'Name',
      ...exam.subjects.map((s) => `${s.name} (/${s.maxMarks})`),
      'Total',
      'Max Total',
      'Percentage (%)',
      'Grade',
      'Status',
    ];

    const rows = state.currentResults.map((r) => [
      r.student.enrollment,
      r.student.name,
      ...exam.subjects.map((s) => r.marks[s.name]),
      r.total,
      r.maxTotal,
      Number(r.percentage),
      r.grade,
      r.status,
    ]);

    const ws = window.XLSX.utils.aoa_to_sheet([headers, ...rows]);
    ws['!cols'] = headers.map((h, i) => ({
      wch: i === 0 ? 16 : i === 1 ? 24 : Math.max(12, h.length + 2),
    }));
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

    editPrevEnrollment.value = record.student.enrollment;
    editEnrollment.value = record.student.enrollment;
    editName.value = record.student.name;

    editSubjectInputs.innerHTML = exam.subjects
      .map(
        (sub, idx) => `
          <div class="form-group">
            <label for="editSub_${idx}" class="form-label">
              ${escapeHtml(sub.name)} <span class="form-hint">(Pass ${escapeHtml(sub.passMarks)} / Max ${escapeHtml(sub.maxMarks)})</span>
            </label>
            <input
              type="number"
              id="editSub_${idx}"
              class="input mono edit-mark-input"
              data-subject="${escapeHtml(sub.name)}"
              value="${escapeHtml(record.marks[sub.name] ?? '')}"
              min="0"
              max="${escapeHtml(sub.maxMarks)}"
              step="any"
              required
            />
          </div>
        `
      )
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

    const marks = {};
    editSubjectInputs.querySelectorAll('.edit-mark-input').forEach((inp) => {
      marks[inp.dataset.subject] = inp.value === '' ? '' : Number(inp.value);
    });

    try {
      const student = new Student(
        editName.value.trim(),
        normalizeEnrollment(editEnrollment.value)
      );
      const result = new Result({ student, exam, marks });
      ResultStore.saveResult(result, editPrevEnrollment.value);

      showToast(`Updated result for ${student.name}.`, 'success');
      closeEditModal();
      loadResultsForExam(state.selectedResultsExamId);
    } catch (err) {
      showToast(err.message || 'Could not update result.', 'error');
    }
  });

  /* ── Export & Import JSON (Move Data Between Devices) ───────────────────── */
  exportJsonBtn.addEventListener('click', () => {
    const json = ResultStore.exportJSON();
    const today = new Date().toISOString().slice(0, 10);
    triggerFileDownload(`cdgi-result-backup-${today}.json`, json, 'application/json');
    showToast('Exported all exams and results to JSON.', 'success');
  });

  importJsonBtn.addEventListener('click', () => {
    importJsonInput.value = '';
    importJsonInput.click();
  });

  importJsonInput.addEventListener('change', () => {
    const file = importJsonInput.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const preview = ResultStore.validateImportJSON(String(reader.result || ''));
        openConfirmModal(
          'Import JSON Backup',
          `Ready to import ${preview.examCount} exam(s) and ${preview.resultCount} student result(s) from "${file.name}". This will replace your current browser data. Continue?`,
          'Import Data',
          'btn-primary',
          () => {
            ResultStore.applyImportData(preview.data);
            loadExams();
            loadResultsForExam(state.selectedResultsExamId);
            showToast(
              `Imported ${preview.examCount} exam(s) and ${preview.resultCount} result(s).`,
              'success'
            );
          }
        );
      } catch (err) {
        showToast(err.message || 'Invalid JSON backup file.', 'error');
      }
    };
    reader.onerror = () => showToast('Failed to read JSON file.', 'error');
    reader.readAsText(file);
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

  /* ── Logout ─────────────────────────────────────────────────────────────── */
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

  /* ── Boot Dashboard ─────────────────────────────────────────────────────── */
  authGate.classList.add('hidden');
  dashboardShell.classList.remove('hidden');
  resetSubjectRows();
  loadExams();
  refreshCppEngineStatus();
})();
