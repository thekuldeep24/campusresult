/**
 * CDGI Result Portal - Public Student Portal Script (js/student.js)
 *
 * Dynamically renders two official marksheet formats:
 *   1. 'marks' -> Mid-Semester Test (Obtained / Max Marks, Total, Percentage, PASS/FAIL — no CGPA, no subject grade)
 *   2. 'cgpa'  -> RGPV Semester Exam (Total Credit, Earned Credit, Grade A+-F, SGPA, CGPA, Result Des.)
 */

(() => {
  'use strict';

  const { ResultStore, normalizeEnrollment } = window.CampusModels;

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
  const msDocTitle = document.getElementById('msDocTitle');
  const msPrintDate = document.getElementById('msPrintDate');
  const msStudentName = document.getElementById('msStudentName');
  const msEnrollment = document.getElementById('msEnrollment');
  const msExamName = document.getElementById('msExamName');
  const msStatusBadge = document.getElementById('msStatusBadge');
  const msTableHead = document.getElementById('msTableHead');
  const msTableBody = document.getElementById('msTableBody');
  const msSummaryGrid = document.getElementById('msSummaryGrid');
  const msRemark = document.getElementById('msRemark');
  const msModeNote = document.getElementById('msModeNote');
  const msEngineLabel = document.getElementById('msEngineLabel');

  const toastContainer = document.getElementById('toastContainer');
  const supportModal = document.getElementById('supportModal');
  const openSupportModalBtn = document.getElementById('openSupportModalBtn');
  const closeSupportModalBtn = document.getElementById('closeSupportModalBtn');
  const doneSupportModalBtn = document.getElementById('doneSupportModalBtn');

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
    if (searchBtn) searchBtn.disabled = isLoading;
    if (searchBtnSpinner) searchBtnSpinner.classList.toggle('hidden', !isLoading);
    if (searchBtnText) searchBtnText.textContent = isLoading ? 'Searching...' : 'View Result';
  }

  function showError(title, message) {
    activeLookup = null;
    if (errorTitle) errorTitle.textContent = title;
    if (errorMessage) errorMessage.textContent = message;
    if (errorCard) errorCard.classList.remove('hidden');
    if (marksheetSection) marksheetSection.classList.add('hidden');
    if (highlightsSection) highlightsSection.classList.remove('hidden');
  }

  function hideError() {
    if (errorCard) errorCard.classList.add('hidden');
  }

  function loadExams(preferredExamId = '') {
    const previousValue = preferredExamId || (examSelect ? examSelect.value : '');
    const exams = ResultStore.listExams();

    if (!examSelect) return exams;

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

  function renderMarksheet(result, scrollIntoView = true) {
    const isPass = result.status === 'PASS';
    const isCgpa = result.evaluationType === 'cgpa';
    const todayFormatted = new Date().toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });

    if (msDocTitle) {
      msDocTitle.textContent = isCgpa
        ? 'RGPV / CDGI — Semester Statement of Marks'
        : 'CDGI Result Portal — Mid-Semester Marks Statement';
    }
    if (msPrintDate) msPrintDate.textContent = todayFormatted;
    if (msStudentName) msStudentName.textContent = result.student?.name || '—';
    if (msEnrollment) msEnrollment.textContent = result.student?.enrollment || '—';
    if (msExamName) msExamName.textContent = result.examName || '—';

    if (msStatusBadge) {
      msStatusBadge.textContent = result.status;
      msStatusBadge.className = `badge ${isPass ? 'badge-pass' : 'badge-fail'}`;
    }

    if (isCgpa) {
      // Official RGPV Semester Format: Subject | Total Credit | Earned Credit | Grade
      if (msTableHead) {
        msTableHead.innerHTML = `
          <tr>
            <th style="width: 44px;">#</th>
            <th>Subject</th>
            <th class="text-right">Total Credit</th>
            <th class="text-right">Earned Credit</th>
            <th class="text-center">Grade</th>
          </tr>
        `;
      }
      if (msTableBody) {
        msTableBody.innerHTML = (result.subjects || [])
          .map((item, idx) => {
            const subPass = item.status === 'PASS';
            // Show Grade for passed subjects; show 'F (6)' (exact marks) or 'F' for failed subjects
            const failLabel =
              item.obtained !== null && item.obtained !== undefined
                ? `F (${escapeHtml(item.obtained)})`
                : 'F';
            const gradeDisplay = subPass
              ? `<span class="badge badge-grade">${escapeHtml(item.grade)}</span>`
              : `<span class="badge badge-fail">${failLabel}</span>`;
            return `
              <tr>
                <td class="mono">${idx + 1}</td>
                <td><strong>${escapeHtml(item.subject)}</strong></td>
                <td class="text-right mono">${escapeHtml(item.totalCredit)}</td>
                <td class="text-right mono"><strong>${escapeHtml(item.earnedCredit)}</strong></td>
                <td class="text-center">${gradeDisplay}</td>
              </tr>
            `;
          })
          .join('');
      }
      if (msSummaryGrid) {
        msSummaryGrid.className = 'summary-grid';
        msSummaryGrid.innerHTML = `
          <div class="summary-tile">
            <div class="summary-tile-label">Result Des.</div>
            <div class="summary-tile-value">
              <span class="badge ${isPass ? 'badge-pass' : 'badge-fail'}" style="font-size: 0.92rem; padding: 5px 14px;">${escapeHtml(result.status)}</span>
            </div>
          </div>
          <div class="summary-tile">
            <div class="summary-tile-label">Earned Credits</div>
            <div class="summary-tile-value">${escapeHtml(result.earnedCredits)} / ${escapeHtml(result.totalCredits)}</div>
          </div>
          <div class="summary-tile">
            <div class="summary-tile-label">SGPA</div>
            <div class="summary-tile-value" style="color: var(--primary);">${Number(result.sgpa).toFixed(2)}</div>
          </div>
          <div class="summary-tile">
            <div class="summary-tile-label">CGPA</div>
            <div class="summary-tile-value" style="color: var(--violet);">${Number(result.cgpa).toFixed(2)}</div>
          </div>
        `;
      }
      if (msModeNote) {
        msModeNote.textContent = 'RGPV Credit & Grade Evaluation System';
      }
    } else {
      // Mid-Semester Marks-Based Format: # | Subject | Marks Obtained | Max Marks | Status (NO CGPA, NO subject grade)
      if (msTableHead) {
        msTableHead.innerHTML = `
          <tr>
            <th style="width: 44px;">#</th>
            <th>Subject</th>
            <th class="text-right">Marks Obtained</th>
            <th class="text-right">Max Marks</th>
            <th class="text-center">Status</th>
          </tr>
        `;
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
                <td class="text-center">
                  <span class="badge ${subPass ? 'badge-pass' : 'badge-fail'}">${escapeHtml(item.status)}</span>
                </td>
              </tr>
            `;
          })
          .join('');
      }
      if (msSummaryGrid) {
        msSummaryGrid.className = 'summary-grid cols-3';
        msSummaryGrid.innerHTML = `
          <div class="summary-tile">
            <div class="summary-tile-label">Total Marks</div>
            <div class="summary-tile-value">${escapeHtml(result.total)} / ${escapeHtml(result.maxTotal)}</div>
          </div>
          <div class="summary-tile">
            <div class="summary-tile-label">Percentage</div>
            <div class="summary-tile-value" style="color: var(--primary);">${Number(result.percentage).toFixed(2)}%</div>
          </div>
          <div class="summary-tile">
            <div class="summary-tile-label">Final Result</div>
            <div class="summary-tile-value">
              <span class="badge ${isPass ? 'badge-pass' : 'badge-fail'}" style="font-size: 0.92rem; padding: 5px 14px;">${escapeHtml(result.status)}</span>
            </div>
          </div>
        `;
      }
      if (msModeNote) {
        msModeNote.textContent = 'Mid-Semester Marks-Based Evaluation';
      }
    }

    if (msRemark) {
      msRemark.textContent =
        result.division ||
        (isPass ? 'Passed' : 'Fail — Needs Improvement / Supplementary');
    }

    if (msEngineLabel) {
      msEngineLabel.textContent = result.engine ? ` • Evaluated by ${result.engine}` : '';
    }

    hideError();
    if (highlightsSection) highlightsSection.classList.add('hidden');
    if (marksheetSection) {
      marksheetSection.classList.remove('hidden');
      if (scrollIntoView) {
        marksheetSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    hideError();

    const selectedBefore = examSelect.value.trim();
    const freshExams = loadExams(selectedBefore);
    const examId = examSelect.value.trim();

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
    if (msPrintDate) {
      msPrintDate.textContent = new Date().toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
    }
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

  function syncFromStorage(notify = false) {
    loadExams();

    if (activeLookup && !marksheetSection.classList.contains('hidden')) {
      const { exam, result } = ResultStore.getResult(activeLookup.examId, activeLookup.enrollment);
      if (exam && result) {
        renderMarksheet(result.toJSON(), false);
        if (notify) showToast('Result updated live.', 'info');
      } else {
        showError('Result Removed', 'This result or examination was removed. Please search again.');
      }
    }
  }

  window.addEventListener('storage', (event) => {
    if (event.key === null || event.key === ResultStore.STORAGE_KEY) {
      syncFromStorage(true);
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') syncFromStorage(false);
  });

  window.addEventListener('focus', () => syncFromStorage(false));
  examSelect.addEventListener('mousedown', () => loadExams());

  // Support & Revaluation Help Modal
  function closeSupportModal() {
    if (supportModal) supportModal.classList.add('hidden');
  }
  if (openSupportModalBtn && supportModal) {
    openSupportModalBtn.addEventListener('click', () => supportModal.classList.remove('hidden'));
  }
  if (closeSupportModalBtn) closeSupportModalBtn.addEventListener('click', closeSupportModal);
  if (doneSupportModalBtn) doneSupportModalBtn.addEventListener('click', closeSupportModal);
  if (supportModal) {
    supportModal.addEventListener('click', (e) => {
      if (e.target === supportModal) closeSupportModal();
    });
  }
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeSupportModal();
  });

  loadExams();
})();
