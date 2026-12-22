/**
 * Campus Result / CDGI Result Portal - Dual-Mode OOP Domain Models (js/models.js)
 *
 * Supports two exam evaluation systems:
 *   1. 'marks' -> Marks-Based (Mid-Semester Tests, e.g., marks out of 20 — Total & Percentage, no CGPA)
 *   2. 'cgpa'  -> Credit & Grade-Based (RGPV Semester Exams — Credits, Grade A+-F, SGPA & CGPA)
 *
 * Demonstrates core OOPM concepts in ES6+ classes:
 *   - Abstraction (Person base guard, Result calculation methods)
 *   - Encapsulation (private #fields + validated getters/setters)
 *   - Inheritance (Student extends Person)
 *   - Polymorphism (Student overrides describe(), plus C++ WASM MarksEvaluator vs CreditCGPAEvaluator)
 *   - Static Members (Student.count, ResultStore static persistence)
 */

const RGPV_GRADES = Object.freeze({
  'A+': 10,
  A: 9,
  'B+': 8,
  B: 7,
  'C+': 6,
  C: 5,
  D: 4,
  F: 0,
});

const VALID_RGPV_GRADE_LIST = Object.keys(RGPV_GRADES);

function normalizeEnrollment(value) {
  if (typeof value !== 'string' && typeof value !== 'number') {
    return '';
  }
  return String(value).trim().replace(/\s+/g, '').toUpperCase();
}

function roundTwo(num) {
  return Math.round((num + Number.EPSILON) * 100) / 100;
}

/**
 * Normalizes an RGPV grade string (A+, A, B+, B, C+, C, D, F) or converts 0-100 marks into an RGPV grade.
 * Returns null if invalid.
 */
function normalizeRgpvGrade(raw) {
  if (raw === undefined || raw === null) return null;
  const str = String(raw).trim().toUpperCase();
  if (!str) return null;
  if (Object.prototype.hasOwnProperty.call(RGPV_GRADES, str)) {
    return str;
  }
  // Also allow numeric 0-100 scores to map cleanly to RGPV grades
  const num = Number(str);
  if (Number.isFinite(num) && num >= 0 && num <= 100) {
    if (num >= 90) return 'A+';
    if (num >= 80) return 'A';
    if (num >= 70) return 'B+';
    if (num >= 60) return 'B';
    if (num >= 50) return 'C+';
    if (num >= 40) return 'C';
    if (num >= 33) return 'D';
    return 'F';
  }
  return null;
}

/* ============================================================================
 * 1. ABSTRACT-STYLE BASE CLASS: Person (Abstraction + Encapsulation)
 * ============================================================================ */
class Person {
  #name;
  #enrollment;

  constructor(name, enrollment) {
    if (new.target === Person) {
      throw new Error(
        'Cannot instantiate abstract base class Person directly. Use a subclass like Student.'
      );
    }
    this.name = name;
    this.enrollment = enrollment;
  }

  get name() {
    return this.#name;
  }

  set name(value) {
    if (typeof value !== 'string') {
      throw new Error('Student name is required.');
    }
    const cleaned = value.trim().replace(/\s+/g, ' ');
    if (cleaned.length < 2 || cleaned.length > 100) {
      throw new Error('Student name must be between 2 and 100 characters.');
    }
    this.#name = cleaned;
  }

  get enrollment() {
    return this.#enrollment;
  }

  set enrollment(value) {
    const normalized = normalizeEnrollment(value);
    if (!normalized) {
      throw new Error('Enrollment number is required.');
    }
    if (!/^[A-Z0-9][A-Z0-9\-/_]{1,31}$/.test(normalized)) {
      throw new Error(
        'Enrollment number must be 2-32 characters (letters, digits, "-", "/", or "_").'
      );
    }
    this.#enrollment = normalized;
  }

  describe() {
    return `Person: ${this.#name} (${this.#enrollment})`;
  }
}

/* ============================================================================
 * 2. DERIVED CLASS: Student extends Person (Inheritance + Polymorphism + Static)
 * ============================================================================ */
class Student extends Person {
  static count = 0;

  constructor(name, enrollment) {
    super(name, enrollment);
    Student.count++;
  }

  static getCount() {
    return Student.count;
  }

  describe() {
    return `Student: ${this.name} [Enrollment: ${this.enrollment}]`;
  }

  toJSON() {
    return {
      name: this.name,
      enrollment: this.enrollment,
      description: this.describe(),
    };
  }
}

/* ============================================================================
 * 3. ENTITY CLASS: Exam (Supports 'marks' Mid-Sem & 'cgpa' RGPV Semester)
 * ============================================================================ */
class Exam {
  #id;
  #name;
  #evaluationType; // 'marks' | 'cgpa'
  #subjects;
  #createdAt;

  constructor({ id, name, evaluationType = 'marks', subjects, createdAt } = {}) {
    this.id = id || Exam.generateId(name);
    this.evaluationType = evaluationType;
    this.name = name;
    this.subjects = subjects;
    this.#createdAt = createdAt || new Date().toISOString();
  }

  static generateId(name = 'exam') {
    const slug =
      String(name || 'exam')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 32) || 'exam';
    const suffix = Math.random().toString(36).slice(2, 8);
    return `${slug}-${suffix}`;
  }

  get id() {
    return this.#id;
  }

  set id(value) {
    if (typeof value !== 'string' || !/^[a-zA-Z0-9_-]{3,64}$/.test(value.trim())) {
      throw new Error('Invalid exam ID.');
    }
    this.#id = value.trim();
  }

  get evaluationType() {
    return this.#evaluationType;
  }

  set evaluationType(val) {
    const cleaned = String(val || 'marks').trim().toLowerCase();
    if (cleaned !== 'marks' && cleaned !== 'cgpa') {
      throw new Error('Evaluation type must be either "marks" (Mid-Sem) or "cgpa" (Semester Grading).');
    }
    this.#evaluationType = cleaned;
  }

  get name() {
    return this.#name;
  }

  set name(value) {
    if (typeof value !== 'string') {
      throw new Error('Exam name is required.');
    }
    const cleaned = value.trim().replace(/\s+/g, ' ');
    if (cleaned.length < 2 || cleaned.length > 100) {
      throw new Error('Exam name must be between 2 and 100 characters.');
    }
    this.#name = cleaned;
  }

  get subjects() {
    return this.#subjects.map((sub) => ({ ...sub }));
  }

  set subjects(list) {
    if (!Array.isArray(list) || list.length === 0) {
      throw new Error('An exam must include at least one subject.');
    }
    if (list.length > 20) {
      throw new Error('An exam cannot have more than 20 subjects.');
    }

    const seen = new Set();
    const validated = [];

    for (const item of list) {
      if (!item || typeof item !== 'object') {
        throw new Error('Invalid subject definition.');
      }
      const subName =
        typeof item.name === 'string' ? item.name.trim().replace(/\s+/g, ' ') : '';
      if (subName.length < 1 || subName.length > 60) {
        throw new Error('Each subject name must be between 1 and 60 characters.');
      }

      const lower = subName.toLowerCase();
      if (lower === 'enrollment' || lower === 'name' || lower === 'cgpa') {
        throw new Error(`Subject name "${subName}" is reserved. Please choose another name.`);
      }
      if (seen.has(lower)) {
        throw new Error(`Duplicate subject "${subName}" is not allowed.`);
      }
      seen.add(lower);

      if (this.#evaluationType === 'cgpa') {
        const credits = Number(item.credits ?? item.totalCredit ?? 3);
        if (!Number.isFinite(credits) || credits <= 0 || credits > 10) {
          throw new Error(`Total credit for "${subName}" must be between 1 and 10.`);
        }
        validated.push({
          name: subName,
          credits: roundTwo(credits),
        });
      } else {
        const max = Number(item.maxMarks);
        if (!Number.isFinite(max) || max <= 0 || max > 1000) {
          throw new Error(`Max marks for "${subName}" must be a number between 1 and 1000.`);
        }
        const rawPass =
          item.passMarks === undefined || item.passMarks === null || item.passMarks === ''
            ? Math.ceil(max * 0.35)
            : Number(item.passMarks);
        if (!Number.isFinite(rawPass) || rawPass < 0 || rawPass > max) {
          throw new Error(
            `Pass marks for "${subName}" must be between 0 and ${roundTwo(max)}.`
          );
        }
        validated.push({
          name: subName,
          maxMarks: roundTwo(max),
          passMarks: roundTwo(rawPass),
        });
      }
    }

    this.#subjects = validated;
  }

  get createdAt() {
    return this.#createdAt;
  }

  getTotalMaxMarks() {
    if (this.#evaluationType === 'cgpa') return 0;
    return roundTwo(this.#subjects.reduce((sum, sub) => sum + sub.maxMarks, 0));
  }

  getTotalCredits() {
    if (this.#evaluationType !== 'cgpa') return 0;
    return roundTwo(this.#subjects.reduce((sum, sub) => sum + sub.credits, 0));
  }

  toJSON() {
    return {
      id: this.#id,
      name: this.#name,
      evaluationType: this.#evaluationType,
      subjects: this.subjects,
      totalMaxMarks: this.getTotalMaxMarks(),
      totalCredits: this.getTotalCredits(),
      createdAt: this.#createdAt,
    };
  }

  static fromJSON(data) {
    if (!data || typeof data !== 'object') {
      throw new Error('Invalid exam data.');
    }
    return new Exam({
      id: data.id,
      name: data.name,
      evaluationType: data.evaluationType || 'marks',
      subjects: data.subjects,
      createdAt: data.createdAt,
    });
  }
}

/* ============================================================================
 * 4. RESULT CLASS: Result (Supports both 'marks' & 'cgpa' via C++17 WASM)
 * ============================================================================ */
class Result {
  #student;
  #exam;
  #marks;          // 'marks' mode: { [sub]: number } | 'cgpa' mode: { [sub]: 'A+'|'A'|...|'F' }
  #customCgpa;     // Optional cumulative CGPA override for RGPV semester exams
  #updatedAt;
  #cppEval;

  constructor({ student, exam, marks, customCgpa = null, updatedAt } = {}) {
    if (!(student instanceof Student)) {
      throw new Error('Result requires a valid Student instance.');
    }
    if (!(exam instanceof Exam)) {
      throw new Error('Result requires a valid Exam instance.');
    }
    if (!marks || typeof marks !== 'object' || Array.isArray(marks)) {
      throw new Error('Subject scores/grades must be provided as an object.');
    }

    const incomingLookup = new Map();
    for (const [key, val] of Object.entries(marks)) {
      incomingLookup.set(key.trim().replace(/\s+/g, ' ').toLowerCase(), val);
    }

    const validatedScores = {};

    if (exam.evaluationType === 'cgpa') {
      for (const subject of exam.subjects) {
        const key = subject.name.trim().replace(/\s+/g, ' ').toLowerCase();
        const raw = incomingLookup.has(key) ? incomingLookup.get(key) : undefined;
        const grade = normalizeRgpvGrade(raw);
        if (!grade) {
          throw new Error(
            `Invalid grade for "${subject.name}" (expected A+, A, B+, B, C+, C, D, or F).`
          );
        }
        validatedScores[subject.name] = grade;
      }

      if (customCgpa !== null && customCgpa !== undefined && String(customCgpa).trim() !== '') {
        const cNum = Number(String(customCgpa).trim());
        if (!Number.isFinite(cNum) || cNum < 0 || cNum > 10) {
          throw new Error('Cumulative CGPA must be a number between 0 and 10.');
        }
        this.#customCgpa = roundTwo(cNum);
      } else {
        this.#customCgpa = null;
      }
    } else {
      for (const subject of exam.subjects) {
        const key = subject.name.trim().replace(/\s+/g, ' ').toLowerCase();
        const raw = incomingLookup.has(key) ? incomingLookup.get(key) : undefined;
        if (raw === undefined || raw === null || String(raw).trim() === '') {
          throw new Error(`Missing marks for subject "${subject.name}".`);
        }
        const num = typeof raw === 'number' ? raw : Number(String(raw).trim());
        if (!Number.isFinite(num)) {
          throw new Error(`Marks for "${subject.name}" must be a valid number (got "${raw}").`);
        }
        if (num < 0) {
          throw new Error(`Marks for "${subject.name}" cannot be negative (got ${num}).`);
        }
        if (num > subject.maxMarks) {
          throw new Error(
            `Marks for "${subject.name}" (${num}) exceed maximum marks (${subject.maxMarks}).`
          );
        }
        validatedScores[subject.name] = roundTwo(num);
      }
      this.#customCgpa = null;
    }

    this.#student = student;
    this.#exam = exam;
    this.#marks = validatedScores;
    this.#updatedAt = updatedAt || new Date().toISOString();

    // Evaluate live inside our dual-mode compiled C++17 WebAssembly engine
    const hasCpp =
      typeof window !== 'undefined' &&
      window.CppGradeEngine &&
      window.CppGradeEngine.isReady();

    if (hasCpp) {
      if (exam.evaluationType === 'cgpa') {
        const entries = exam.subjects.map((sub) => ({
          gradePoint: RGPV_GRADES[validatedScores[sub.name]],
          credits: sub.credits,
        }));
        this.#cppEval = window.CppGradeEngine.evaluateCGPA(entries);
      } else {
        const entries = exam.subjects.map((sub) => ({
          obtained: validatedScores[sub.name],
          maxMarks: sub.maxMarks,
          passMarks: sub.passMarks,
        }));
        this.#cppEval = window.CppGradeEngine.evaluateMarks(entries);
      }
    } else {
      this.#cppEval = null;
    }
  }

  get student() {
    return this.#student;
  }

  get exam() {
    return this.#exam;
  }

  get marks() {
    return { ...this.#marks };
  }

  get customCgpa() {
    return this.#customCgpa;
  }

  get updatedAt() {
    return this.#updatedAt;
  }

  /* ── Marks-Based Calculations (Mid-Semester Tests) ──────────────────────── */

  calculateTotal() {
    if (this.#exam.evaluationType !== 'marks') return 0;
    if (this.#cppEval) return this.#cppEval.total;
    return roundTwo(
      this.#exam.subjects.reduce((sum, s) => sum + this.#marks[s.name], 0)
    );
  }

  calculateMaxTotal() {
    if (this.#exam.evaluationType !== 'marks') return 0;
    if (this.#cppEval) return this.#cppEval.maxTotal;
    return this.#exam.getTotalMaxMarks();
  }

  calculatePercentage() {
    if (this.#exam.evaluationType !== 'marks') return 0;
    if (this.#cppEval) return this.#cppEval.percentage;
    const maxTotal = this.calculateMaxTotal();
    return maxTotal > 0 ? roundTwo((this.calculateTotal() / maxTotal) * 100) : 0;
  }

  /* ── Credit & Grade-Based Calculations (RGPV Semester Exams) ────────────── */

  calculateEarnedCredits() {
    if (this.#exam.evaluationType !== 'cgpa') return 0;
    if (this.#cppEval) return this.#cppEval.earnedCredits;
    return roundTwo(
      this.#exam.subjects.reduce(
        (sum, s) => sum + (RGPV_GRADES[this.#marks[s.name]] >= 4 ? s.credits : 0),
        0
      )
    );
  }

  calculateTotalCredits() {
    if (this.#exam.evaluationType !== 'cgpa') return 0;
    if (this.#cppEval) return this.#cppEval.totalCredits;
    return this.#exam.getTotalCredits();
  }

  calculateSGPA() {
    if (this.#exam.evaluationType !== 'cgpa') return 0;
    if (this.#cppEval) return this.#cppEval.sgpa;
    const totalCredits = this.calculateTotalCredits();
    if (totalCredits <= 0) return 0;
    const weighted = this.#exam.subjects.reduce(
      (sum, s) => sum + s.credits * RGPV_GRADES[this.#marks[s.name]],
      0
    );
    return roundTwo(weighted / totalCredits);
  }

  calculateCGPA() {
    if (this.#exam.evaluationType !== 'cgpa') return 0;
    return this.#customCgpa !== null ? this.#customCgpa : this.calculateSGPA();
  }

  /* ── Shared Status, Division & Serialization ────────────────────────────── */

  isPassed() {
    if (this.#cppEval) return this.#cppEval.passed;
    if (this.#exam.evaluationType === 'cgpa') {
      return this.#exam.subjects.every((s) => RGPV_GRADES[this.#marks[s.name]] >= 4);
    }
    return this.#exam.subjects.every((s) => this.#marks[s.name] >= s.passMarks);
  }

  getStatus() {
    return this.isPassed() ? 'PASS' : 'FAIL';
  }

  getDivision() {
    if (this.#cppEval) return this.#cppEval.division;
    if (!this.isPassed()) return 'Fail — Needs Improvement / Supplementary';
    const score =
      this.#exam.evaluationType === 'cgpa'
        ? this.calculateSGPA()
        : this.calculatePercentage() / 10;
    if (score >= 7.5) return 'Passed with Distinction (First Division with Honours)';
    if (score >= 6.0) return 'Passed — First Division';
    if (score >= 4.5) return 'Passed — Second Division';
    return 'Passed';
  }

  getEngineName() {
    return this.#cppEval ? this.#cppEval.engine : 'JavaScript (Fallback)';
  }

  getSubjectBreakdown() {
    if (this.#exam.evaluationType === 'cgpa') {
      return this.#exam.subjects.map((subject) => {
        const grade = this.#marks[subject.name];
        const gp = RGPV_GRADES[grade];
        const passed = gp >= 4;
        return {
          subject: subject.name,
          totalCredit: subject.credits,
          earnedCredit: passed ? subject.credits : 0,
          grade,
          gradePoint: gp,
          status: passed ? 'PASS' : 'FAIL',
        };
      });
    }

    return this.#exam.subjects.map((subject) => {
      const obtained = this.#marks[subject.name];
      const passed = obtained >= subject.passMarks;
      return {
        subject: subject.name,
        obtained,
        maxMarks: subject.maxMarks,
        passMarks: subject.passMarks,
        status: passed ? 'PASS' : 'FAIL',
      };
    });
  }

  toStorageRecord() {
    const rec = {
      name: this.#student.name,
      enrollment: this.#student.enrollment,
      marks: this.marks,
      updatedAt: this.#updatedAt,
    };
    if (this.#customCgpa !== null) {
      rec.customCgpa = this.#customCgpa;
    }
    return rec;
  }

  toJSON() {
    const base = {
      student: this.#student.toJSON(),
      examId: this.#exam.id,
      examName: this.#exam.name,
      evaluationType: this.#exam.evaluationType,
      marks: this.marks,
      subjects: this.getSubjectBreakdown(),
      status: this.getStatus(),
      division: this.getDivision(),
      engine: this.getEngineName(),
      updatedAt: this.#updatedAt,
    };

    if (this.#exam.evaluationType === 'cgpa') {
      return {
        ...base,
        earnedCredits: this.calculateEarnedCredits(),
        totalCredits: this.calculateTotalCredits(),
        sgpa: this.calculateSGPA(),
        cgpa: this.calculateCGPA(),
        customCgpa: this.#customCgpa,
      };
    }

    return {
      ...base,
      total: this.calculateTotal(),
      maxTotal: this.calculateMaxTotal(),
      percentage: this.calculatePercentage(),
    };
  }
}

/* ============================================================================
 * 5. PERSISTENCE CLASS: ResultStore (localStorage + Dual-Mode Excel Validation)
 * ============================================================================ */
class ResultStore {
  static STORAGE_KEY = 'campus_result_data_v1';
  static MAX_UPLOAD_ROWS = 2000;

  static #readRaw() {
    try {
      const raw = localStorage.getItem(ResultStore.STORAGE_KEY);
      if (!raw) return { version: 1, exams: {}, results: {} };
      const parsed = JSON.parse(raw);
      return {
        version: 1,
        exams: parsed && typeof parsed.exams === 'object' && parsed.exams ? parsed.exams : {},
        results:
          parsed && typeof parsed.results === 'object' && parsed.results ? parsed.results : {},
      };
    } catch {
      return { version: 1, exams: {}, results: {} };
    }
  }

  static #writeRaw(db) {
    localStorage.setItem(
      ResultStore.STORAGE_KEY,
      JSON.stringify({
        version: 1,
        updatedAt: new Date().toISOString(),
        exams: db.exams,
        results: db.results,
      })
    );
  }

  static #hydrateResult(exam, record) {
    const student = new Student(record.name, record.enrollment);
    return new Result({
      student,
      exam,
      marks: record.marks,
      customCgpa: record.customCgpa ?? null,
      updatedAt: record.updatedAt,
    });
  }

  /* ── Exam CRUD ──────────────────────────────────────────────────────────── */

  static listExams() {
    const db = ResultStore.#readRaw();
    const exams = [];
    for (const rawExam of Object.values(db.exams)) {
      try {
        exams.push(Exam.fromJSON(rawExam));
      } catch {
        // Skip corrupted entries safely
      }
    }
    exams.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    return exams;
  }

  static getExam(examId) {
    if (!examId) return null;
    const db = ResultStore.#readRaw();
    const rawExam = db.exams[examId];
    return rawExam ? Exam.fromJSON(rawExam) : null;
  }

  static saveExam(exam) {
    if (!(exam instanceof Exam)) {
      throw new Error('saveExam requires an Exam instance.');
    }
    const db = ResultStore.#readRaw();

    const normalizedNewName = exam.name.trim().replace(/\s+/g, ' ').toLowerCase();
    for (const existing of Object.values(db.exams)) {
      if (!existing || existing.id === exam.id) continue;
      const existingName = String(existing.name || '').trim().replace(/\s+/g, ' ').toLowerCase();
      if (existingName === normalizedNewName) {
        throw new Error(
          `Exam "${exam.name}" already exists. Please choose a different exam name.`
        );
      }
    }

    db.exams[exam.id] = exam.toJSON();
    if (!db.results[exam.id]) {
      db.results[exam.id] = {};
    }
    ResultStore.#writeRaw(db);
    return exam;
  }

  static deleteExam(examId) {
    const db = ResultStore.#readRaw();
    if (!db.exams[examId]) return false;
    delete db.exams[examId];
    delete db.results[examId];
    ResultStore.#writeRaw(db);
    return true;
  }

  static countResultsByExam(examId) {
    const db = ResultStore.#readRaw();
    const map = db.results[examId];
    return map ? Object.keys(map).length : 0;
  }

  /* ── Result CRUD ────────────────────────────────────────────────────────── */

  static getResult(examId, enrollment) {
    const exam = ResultStore.getExam(examId);
    if (!exam) return { exam: null, result: null };

    const normalized = normalizeEnrollment(enrollment);
    if (!normalized) return { exam, result: null };

    const db = ResultStore.#readRaw();
    const examMap = db.results[exam.id] || {};
    let record = examMap[normalized];

    if (!record) {
      for (const [k, v] of Object.entries(examMap)) {
        if (normalizeEnrollment(k) === normalized || normalizeEnrollment(v?.enrollment) === normalized) {
          record = v;
          break;
        }
      }
    }

    if (!record) return { exam, result: null };
    return { exam, result: ResultStore.#hydrateResult(exam, record) };
  }

  static listResultsByExam(examId) {
    const exam = ResultStore.getExam(examId);
    if (!exam) return { exam: null, results: [] };

    const db = ResultStore.#readRaw();
    const examResults = db.results[exam.id] || {};
    const results = [];

    for (const record of Object.values(examResults)) {
      try {
        results.push(ResultStore.#hydrateResult(exam, record));
      } catch {
        // Skip invalid entries safely
      }
    }

    results.sort((a, b) => a.student.enrollment.localeCompare(b.student.enrollment));
    return { exam, results };
  }

  static saveResult(result, previousEnrollment = '') {
    if (!(result instanceof Result)) {
      throw new Error('saveResult requires a Result instance.');
    }
    const db = ResultStore.#readRaw();
    const examId = result.exam.id;
    if (!db.results[examId]) {
      db.results[examId] = {};
    }

    const prevNorm = normalizeEnrollment(previousEnrollment);
    const record = result.toStorageRecord();
    if (prevNorm && prevNorm !== record.enrollment) {
      delete db.results[examId][prevNorm];
    }

    const existed = Boolean(db.results[examId][record.enrollment]);
    db.results[examId][record.enrollment] = record;
    ResultStore.#writeRaw(db);
    return { result, updated: existed };
  }

  static deleteResult(examId, enrollment) {
    const normalized = normalizeEnrollment(enrollment);
    const db = ResultStore.#readRaw();
    if (!db.results[examId] || !db.results[examId][normalized]) {
      return false;
    }
    delete db.results[examId][normalized];
    ResultStore.#writeRaw(db);
    return true;
  }

  /* ── Dual-Mode Excel / CSV Validation & Commit ──────────────────────────── */

  static validateSpreadsheetRows(examId, sheetRows) {
    const exam = ResultStore.getExam(examId);
    if (!exam) {
      return { ok: false, error: 'Selected exam was not found.', details: [] };
    }

    if (!Array.isArray(sheetRows) || sheetRows.length === 0) {
      return { ok: false, error: 'The uploaded spreadsheet is empty.', details: [] };
    }

    const isCgpa = exam.evaluationType === 'cgpa';
    const normalizeHeader = (h) => String(h ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
    const requiredHeaders = ['Enrollment', 'Name', ...exam.subjects.map((s) => s.name)];
    const allowedLowerSet = new Set(requiredHeaders.map(normalizeHeader));
    if (isCgpa) {
      allowedLowerSet.add('cgpa'); // Optional cumulative CGPA column for RGPV semester sheets
    }

    const rawHeaderRow = Array.isArray(sheetRows[0]) ? sheetRows[0] : [];
    const headerIndex = new Map();
    const duplicateHeaders = [];
    const unknownHeaders = [];

    rawHeaderRow.forEach((cell, idx) => {
      const label = String(cell ?? '').trim().replace(/\s+/g, ' ');
      if (!label) return;
      const lower = label.toLowerCase();
      if (headerIndex.has(lower)) {
        duplicateHeaders.push(label);
      } else {
        headerIndex.set(lower, idx);
      }
      if (!allowedLowerSet.has(lower)) {
        unknownHeaders.push(label);
      }
    });

    const missingColumns = requiredHeaders.filter((h) => !headerIndex.has(normalizeHeader(h)));
    const headerErrors = [];
    if (missingColumns.length > 0) {
      headerErrors.push(`Row 1: Missing required column(s): ${missingColumns.join(', ')}`);
    }
    if (unknownHeaders.length > 0) {
      headerErrors.push(`Row 1: Unexpected / wrong column(s): ${unknownHeaders.join(', ')}`);
    }
    if (duplicateHeaders.length > 0) {
      headerErrors.push(`Row 1: Duplicate column header(s): ${duplicateHeaders.join(', ')}`);
    }

    if (headerErrors.length > 0) {
      headerErrors.push(
        `Expected columns: ${requiredHeaders.join(' | ')}${isCgpa ? ' (optional: CGPA)' : ''}`
      );
      return {
        ok: false,
        error: 'Column header mismatch. Please match the exam template.',
        details: headerErrors,
      };
    }

    const nonEmptyRows = [];
    for (let i = 1; i < sheetRows.length; i++) {
      const cols = Array.isArray(sheetRows[i]) ? sheetRows[i] : [];
      if (cols.some((c) => String(c ?? '').trim() !== '')) {
        nonEmptyRows.push({ rowNumber: i + 1, cols });
      }
    }

    if (nonEmptyRows.length === 0) {
      return {
        ok: false,
        error: 'Spreadsheet contains headers only and no student data rows.',
        details: [],
      };
    }

    if (nonEmptyRows.length > ResultStore.MAX_UPLOAD_ROWS) {
      return {
        ok: false,
        error: `Too many rows (${nonEmptyRows.length}). Maximum allowed is ${ResultStore.MAX_UPLOAD_ROWS}.`,
        details: [],
      };
    }

    const db = ResultStore.#readRaw();
    const existingEnrollments = new Set(
      Object.keys(db.results[exam.id] || {}).map((k) => normalizeEnrollment(k))
    );

    const enrollmentIdx = headerIndex.get('enrollment');
    const nameIdx = headerIndex.get('name');
    const cgpaIdx = isCgpa && headerIndex.has('cgpa') ? headerIndex.get('cgpa') : -1;

    const seenInFile = new Map();
    const validatedItems = [];
    const rowErrors = [];
    let addedCount = 0;
    let updatedCount = 0;

    for (const { rowNumber, cols } of nonEmptyRows) {
      const rawEnrollment = cols[enrollmentIdx] ?? '';
      const rawName = cols[nameIdx] ?? '';
      const rowIssues = [];

      const normEnroll = normalizeEnrollment(rawEnrollment);
      if (!normEnroll) {
        rowIssues.push(`Row ${rowNumber}: Enrollment number is empty.`);
      } else if (!/^[A-Z0-9][A-Z0-9\-/_]{1,31}$/.test(normEnroll)) {
        rowIssues.push(
          `Row ${rowNumber}: Invalid enrollment "${String(rawEnrollment).trim()}".`
        );
      } else if (seenInFile.has(normEnroll)) {
        rowIssues.push(
          `Row ${rowNumber}: Duplicate enrollment "${normEnroll}" (already appeared on Row ${seenInFile.get(normEnroll)}).`
        );
      }

      const cleanedName = String(rawName ?? '').trim().replace(/\s+/g, ' ');
      if (!cleanedName) {
        rowIssues.push(`Row ${rowNumber}: Student name is empty.`);
      } else if (cleanedName.length < 2 || cleanedName.length > 100) {
        rowIssues.push(`Row ${rowNumber}: Student name "${cleanedName}" must be 2-100 characters.`);
      }

      const marks = {};
      if (isCgpa) {
        for (const subject of exam.subjects) {
          const subIdx = headerIndex.get(normalizeHeader(subject.name));
          const rawCell = cols[subIdx];
          const grade = normalizeRgpvGrade(rawCell);
          if (!grade) {
            rowIssues.push(
              `Row ${rowNumber}: Invalid grade for "${subject.name}" (found "${String(rawCell ?? '').trim()}", use A+, A, B+, B, C+, C, D, F).`
            );
          } else {
            marks[subject.name] = grade;
          }
        }
      } else {
        for (const subject of exam.subjects) {
          const subIdx = headerIndex.get(normalizeHeader(subject.name));
          const rawCell = cols[subIdx];
          if (rawCell === undefined || rawCell === null || String(rawCell).trim() === '') {
            rowIssues.push(`Row ${rowNumber}: Missing marks for "${subject.name}".`);
            continue;
          }
          const num = typeof rawCell === 'number' ? rawCell : Number(String(rawCell).trim());
          if (!Number.isFinite(num)) {
            rowIssues.push(
              `Row ${rowNumber}: Marks for "${subject.name}" must be a number (found "${String(rawCell).trim()}").`
            );
          } else if (num < 0) {
            rowIssues.push(
              `Row ${rowNumber}: Marks for "${subject.name}" cannot be negative (found ${num}).`
            );
          } else if (num > subject.maxMarks) {
            rowIssues.push(
              `Row ${rowNumber}: Marks for "${subject.name}" (${num}) exceed max marks (${subject.maxMarks}).`
            );
          } else {
            marks[subject.name] = roundTwo(num);
          }
        }
      }

      let customCgpa = null;
      if (cgpaIdx !== -1) {
        const rawCgpa = cols[cgpaIdx];
        if (rawCgpa !== undefined && rawCgpa !== null && String(rawCgpa).trim() !== '') {
          const cNum = Number(String(rawCgpa).trim());
          if (!Number.isFinite(cNum) || cNum < 0 || cNum > 10) {
            rowIssues.push(`Row ${rowNumber}: CGPA must be between 0 and 10 (found "${rawCgpa}").`);
          } else {
            customCgpa = roundTwo(cNum);
          }
        }
      }

      if (rowIssues.length > 0) {
        rowErrors.push(...rowIssues);
        continue;
      }

      try {
        const student = new Student(cleanedName, normEnroll);
        const result = new Result({ student, exam, marks, customCgpa });
        seenInFile.set(student.enrollment, rowNumber);

        const isUpdate = existingEnrollments.has(student.enrollment);
        if (isUpdate) updatedCount++;
        else addedCount++;

        validatedItems.push({
          rowNumber,
          action: isUpdate ? 'update' : 'add',
          result,
        });
      } catch (err) {
        rowErrors.push(`Row ${rowNumber}: ${err.message}`);
      }
    }

    if (rowErrors.length > 0) {
      return {
        ok: false,
        error: `Validation failed with ${rowErrors.length} error(s). Please fix the spreadsheet and try again.`,
        details: rowErrors.slice(0, 40),
      };
    }

    return {
      ok: true,
      exam,
      items: validatedItems,
      addedCount,
      updatedCount,
    };
  }

  static commitValidatedResults(examId, validatedItems) {
    const exam = ResultStore.getExam(examId);
    if (!exam) throw new Error('Selected exam not found.');
    if (!Array.isArray(validatedItems) || validatedItems.length === 0) {
      throw new Error('No validated results to save.');
    }

    const db = ResultStore.#readRaw();
    if (!db.results[exam.id]) db.results[exam.id] = {};

    let addedCount = 0;
    let updatedCount = 0;

    for (const item of validatedItems) {
      const resObj = item.result;
      if (!(resObj instanceof Result)) throw new Error('Invalid Result object.');
      const record = resObj.toStorageRecord();
      if (db.results[exam.id][record.enrollment]) updatedCount++;
      else addedCount++;
      db.results[exam.id][record.enrollment] = record;
    }

    ResultStore.#writeRaw(db);
    return {
      examName: exam.name,
      addedCount,
      updatedCount,
      totalCount: addedCount + updatedCount,
    };
  }
}

window.CampusModels = {
  Person,
  Student,
  Exam,
  Result,
  ResultStore,
  RGPV_GRADES,
  VALID_RGPV_GRADE_LIST,
  normalizeEnrollment,
  normalizeRgpvGrade,
};
