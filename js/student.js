/**
 * Campus Result - Public Student Result Portal Script (js/student.js)
 *
 * Pure frontend (works directly via file:// or any static host).
 * Reads fresh exam list and marksheets from browser localStorage on every lookup,
 * and stays live-synced across browser tabs via the `storage` event.
 */

(() => {
  'use strict';

  const { ResultStore, normalizeEnrollment } = window.CampusModels;

  // Track currently displayed result so live `storage` updates can refresh it automatically
  let activeLookup = null; // { examId, enrollment }

  // DOM References
  const form = document.getElementById('resultSearchForm');
  const examSelect = document.getElementById('examSelect');
  const enrollmentInput = document.getElementById('enrollmentInput');
  const searchBtn = document.getElementById('searchBtn');
  const searchBtnSpinner = document.getElementById('searchBtnSpinner');
  const searchBtnText = document.getElementById('searchBtnText');

  const errorCard = document.getElementById('errorCard');
  const errorTitle = document.getElementById('errorTitle');
  const errorMessage = document.getElementById('errorMessage');

  const marksheetSection = document.getElementById('marksheetSection');
  const highlightsSection = document.getElementById('highlightsSection');
  const printBtn = document.getElementById('printBtn');
  const searchAnotherBtn = document.getElementById('searchAnotherBtn');

  // Marksheet fields
  const msPrintDate = document.getElementById('msPrintDate');
  const msStudentName = document.getElementById('msStudentName');
  const msEnrollment = document.getElementById('msEnrollment');
  const msExamName = document.getElementById('msExamName');
  const msStatusBadge = document.getElementById('msStatusBadge');
  const msTableBody = document.getElementById('msTableBody');
  const msTotal = document.getElementById('msTotal');
  const msCgpa = document.getElementById('msCgpa') || document.getElementById('msPercentage');
  const msGrade = document.getElementById('msGrade');
  const msOutcome = document.getElementById('msOutcome');
  const msRemark = document.getElementById('msRemark');
  const msEngineLabel = document.getElementById('msEngineLabel');

  const toastContainer = document.getElementById('toastContainer');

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
    }, 3400);
  }

  function setSearchLoading(isLoading) {
    searchBtn.disabled = isLoading;
    searchBtnSpinner.classList.toggle('hidden', !isLoading);
    searchBtnText.textContent = isLoading ? 'Searching...' : 'View Result';
  }

  function showError(title, message) {
    activeLookup = null;
    errorTitle.textContent = title;
    errorMessage.textContent = message;
    errorCard.classList.remove('hidden');
    marksheetSection.classList.add('hidden');
    highlightsSection.classList.remove('hidden');
  }

  function hideError() {
    errorCard.classList.add('hidden');
  }

  /**
   * Reads fresh exams from localStorage and updates the exam dropdown.
   */
  function loadExams(preferredExamId = '') {
    const previousValue = preferredExamId || examSelect.value;
    const exams = ResultStore.listExams();

    if (exams.length === 0) {
      examSelect.innerHTML = '<option value="">No exams published yet</option>';
      examSelect.disabled = true;
      return exams;
    }

    examSelect.innerHTML = [
      '<option value="">Select an examination...</option>',
      ...exams.map(
        (exam) => `<option value="${escapeHtml(exam.id)}">${escapeHtml(exam.name)}</option>`
      ),
    ].join('');

    const stillExists = exams.some((e) => e.id === previousValue);
    examSelect.value = stillExists ? previousValue : exams[0].id;
    examSelect.disabled = false;
    return exams;
  }

  /**
   * Renders the student's marksheet card.
   */
  function renderMarksheet(result, scrollIntoView = true) {
    const isPass = result.status === 'PASS';
    const todayFormatted = new Date().toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });

    if (msPrintDate) msPrintDate.textContent = todayFormatted;
    if (msStudentName) msStudentName.textContent = result.student?.name || '—';
    if (msEnrollment) msEnrollment.textContent = result.student?.enrollment || '—';
    if (msExamName) msExamName.textContent = result.examName || '—';

    if (msStatusBadge) {
      msStatusBadge.textContent = result.status;
      msStatusBadge.className = `badge ${isPass ? 'badge-pass' : 'badge-fail'}`;
    }

    if (msTableBody) {
      msTableBody.innerHTML = (result.subjects || [])
        .map((item, idx) => {
          const subPass = item.status === 'PASS';
          return `
            <tr>
              <td class="mono">${idx + 1}</td>
              <td><strong>${escapeHtml(item.subject)}</strong></td>
              <td class="text-right mono"><strong>${escapeHtml(item.obtained)}</strong></td>
              <td class="text-right mono">${escapeHtml(item.maxMarks)}</td>
              <td class="text-right mono"><strong>${escapeHtml(item.gradePoint)}</strong> / 10</td>
              <td class="text-center">
                <span class="badge ${subPass ? 'badge-pass' : 'badge-fail'}">${escapeHtml(item.status)}</span>
              </td>
            </tr>
          `;
        })
        .join('');
    }

    if (msTotal) msTotal.textContent = `${result.total} / ${result.maxTotal}`;
    if (msCgpa) msCgpa.textContent = `${Number(result.cgpa).toFixed(2)} / 10`;
    if (msGrade) {
      msGrade.innerHTML = `<span class="badge badge-grade" style="font-size: 1rem; padding: 5px 16px;">${escapeHtml(result.grade)}</span>`;
    }
    if (msOutcome) {
      msOutcome.innerHTML = `<span class="badge ${isPass ? 'badge-pass' : 'badge-fail'}" style="font-size: 0.92rem; padding: 5px 14px;">${escapeHtml(result.status)}</span>`;
    }

    if (msRemark) {
      msRemark.textContent =
        result.division ||
        (isPass ? 'Passed' : 'Fail — Needs Improvement / Supplementary');
    }

    if (msEngineLabel) {
      msEngineLabel.textContent = result.engine
        ? `• Evaluated by ${result.engine}`
        : '';
    }

    hideError();
    highlightsSection.classList.add('hidden');
    marksheetSection.classList.remove('hidden');
    if (scrollIntoView) {
      marksheetSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  /**
   * Handles student result search submission (always reads fresh from localStorage).
   */
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    hideError();

    // Refresh exam list fresh from localStorage before checking selection
    const selectedBefore = examSelect.value.trim();
    const freshExams = loadExams(selectedBefore);
    const examId = examSelect.value.trim();

    // Normalize enrollment: ignore case and extra spaces
    const enrollment = normalizeEnrollment(enrollmentInput.value);
    enrollmentInput.value = enrollment;

    if (freshExams.length === 0 || !examId) {
      showError(
        'No Examination Selected',
        freshExams.length === 0
          ? 'No examinations have been published yet. Please check back later.'
          : 'Please choose an examination from the dropdown first.'
      );
      examSelect.focus();
      return;
    }

    if (!enrollment) {
      showError('Enrollment Number Required', 'Please enter your enrollment number to view your result.');
      enrollmentInput.focus();
      return;
    }

    setSearchLoading(true);

    setTimeout(() => {
      try {
        const { exam, result } = ResultStore.getResult(examId, enrollment);
        if (!exam) {
          showError('Exam Not Found', 'The selected examination is no longer available.');
          loadExams();
          return;
        }
        if (!result) {
          showError(
            'Result Not Found',
            `No result found for enrollment "${enrollment}" in "${exam.name}". Please check your enrollment number and try again.`
          );
          return;
        }

        activeLookup = { examId: exam.id, enrollment: result.student.enrollment };
        renderMarksheet(result.toJSON(), true);
        showToast('Result loaded successfully.', 'success');
      } catch (err) {
        showError('Unable to Load Result', err.message || 'Unexpected error while reading result.');
      } finally {
        setSearchLoading(false);
      }
    }, 100);
  });

  printBtn.addEventListener('click', () => {
    msPrintDate.textContent = new Date().toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
    window.print();
  });

  searchAnotherBtn.addEventListener('click', () => {
    activeLookup = null;
    marksheetSection.classList.add('hidden');
    highlightsSection.classList.remove('hidden');
    enrollmentInput.value = '';
    enrollmentInput.focus();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  /**
   * Live cross-tab sync: automatically updates exam list and open marksheet
   * whenever localStorage changes in another tab of the same browser.
   */
  function syncFromStorage(notify = false) {
    loadExams();

    if (activeLookup && !marksheetSection.classList.contains('hidden')) {
      const { exam, result } = ResultStore.getResult(activeLookup.examId, activeLookup.enrollment);
      if (exam && result) {
        renderMarksheet(result.toJSON(), false);
        if (notify) {
          showToast('Result updated live.', 'info');
        }
      } else {
        showError(
          'Result Removed',
          'This result or examination was removed. Please search again.'
        );
      }
    }
  }

  window.addEventListener('storage', (event) => {
    if (event.key === null || event.key === ResultStore.STORAGE_KEY) {
      syncFromStorage(true);
    }
  });

  // Also refresh exams when returning to this tab or interacting with dropdown (helps on file://)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      syncFromStorage(false);
    }
  });

  window.addEventListener('focus', () => syncFromStorage(false));
  examSelect.addEventListener('mousedown', () => loadExams());

  // Boot
  loadExams();
})();
