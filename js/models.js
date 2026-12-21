/**
 * Campus Result - Object-Oriented Domain Models & LocalStorage Store (js/models.js)
 *
 * Loaded via classic <script src="js/models.js"> (no bundler, no server, works via file://).
 *
 * Demonstrates core OOPM (Object-Oriented Programming & Methodology) concepts
 * using ES6+ classes:
 *   1. Abstraction    -> Abstract-style base class `Person` + hidden calculation methods in `Result`
 *   2. Encapsulation  -> Private class fields (#field) with validated getters & setters
 *   3. Inheritance    -> `Student extends Person`
 *   4. Polymorphism   -> `Student` overrides `Person.prototype.describe()`
 *   5. Static Member  -> `Student.count` & `Student.getCount()`
 *   6. Composition    -> `Result` composes a `Student` instance and an `Exam` definition
 *   7. Persistence    -> `ResultStore` encapsulates browser localStorage, Excel/CSV validation, & JSON backup
 */

/* ============================================================================
 * Utility Helpers
 * ============================================================================ */

/**
 * Normalizes enrollment numbers by ignoring case and stripping extra spaces.
 */
function normalizeEnrollment(value) {
  if (typeof value !== 'string' && typeof value !== 'number') {
    return '';
  }
  return String(value).trim().replace(/\s+/g, '').toUpperCase();
}

function roundTwo(num) {
  return Math.round((num + Number.EPSILON) * 100) / 100;
}

/* ============================================================================
 * 1. ABSTRACT-STYLE BASE CLASS: Person (Abstraction + Encapsulation)
 * ============================================================================ */
class Person {
  // Private fields enforce strict encapsulation
  #name;
  #enrollment;

  constructor(name, enrollment) {
    // Prevent direct instantiation to mimic an abstract base class in JS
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

  /**
   * Polymorphic method meant to be overridden by subclasses.
   */
  describe() {
    return `Person: ${this.#name} (${this.#enrollment})`;
  }
}

/* ============================================================================
 * 2. DERIVED CLASS: Student extends Person (Inheritance + Polymorphism + Static)
 * ============================================================================ */
class Student extends Person {
  // Static member shared across all Student objects
  static count = 0;

  constructor(name, enrollment) {
    super(name, enrollment);
    Student.count++;
  }

  static getCount() {
    return Student.count;
  }

  /**
   * Method Overriding (Runtime Polymorphism):
   * Provides a student-specific description replacing Person.describe().
   */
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
 * 3. ENTITY CLASS: Exam (Encapsulation + Validation)
 * ============================================================================ */
class Exam {
  #id;
  #name;
  #subjects;
  #createdAt;

  constructor({ id, name, subjects, createdAt } = {}) {
    this.id = id || Exam.generateId(name);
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
    // Return defensive copies to preserve encapsulation
    return this.#subjects.map((sub) => ({
      name: sub.name,
      maxMarks: sub.maxMarks,
      passMarks: sub.passMarks,
    }));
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
        throw new Error('Each subject must have a name, maxMarks, and passMarks.');
      }
      const subName =
        typeof item.name === 'string' ? item.name.trim().replace(/\s+/g, ' ') : '';
      if (subName.length < 1 || subName.length > 60) {
        throw new Error('Each subject name must be between 1 and 60 characters.');
      }

      const lower = subName.toLowerCase();
      if (lower === 'enrollment' || lower === 'name') {
        throw new Error(`Subject name "${subName}" is reserved. Please choose another name.`);
      }
      if (seen.has(lower)) {
        throw new Error(`Duplicate subject "${subName}" is not allowed.`);
      }
      seen.add(lower);

      const max = Number(item.maxMarks);
      if (!Number.isFinite(max) || max <= 0 || max > 1000) {
        throw new Error(`Max marks for "${subName}" must be a number between 1 and 1000.`);
      }

      // Default pass marks to 33% of maxMarks if omitted in older backups
      const rawPass =
        item.passMarks === undefined || item.passMarks === null || item.passMarks === ''
          ? Math.ceil(max * 0.33)
          : Number(item.passMarks);

      if (!Number.isFinite(rawPass) || rawPass < 0 || rawPass > max) {
        throw new Error(
          `Pass marks for "${subName}" must be a number between 0 and ${roundTwo(max)}.`
        );
      }

      validated.push({
        name: subName,
        maxMarks: roundTwo(max),
        passMarks: roundTwo(rawPass),
      });
    }

    this.#subjects = validated;
  }

  get maxMarks() {
    const map = {};
    for (const sub of this.#subjects) {
      map[sub.name] = sub.maxMarks;
    }
    return map;
  }

  get passMarks() {
    const map = {};
    for (const sub of this.#subjects) {
      map[sub.name] = sub.passMarks;
    }
    return map;
  }

  get createdAt() {
    return this.#createdAt;
  }

  getTotalMaxMarks() {
    return roundTwo(this.#subjects.reduce((sum, sub) => sum + sub.maxMarks, 0));
  }

  toJSON() {
    return {
      id: this.#id,
      name: this.#name,
      subjects: this.subjects,
      maxMarks: this.maxMarks,
      passMarks: this.passMarks,
      totalMaxMarks: this.getTotalMaxMarks(),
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
      subjects: data.subjects,
      createdAt: data.createdAt,
    });
  }
}

/* ============================================================================
 * 4. RESULT CLASS: Result (Abstraction + Composition)
 * ============================================================================ */
class Result {
  #student;
  #exam;
  #marks;
  #updatedAt;
  #cppEval;

  constructor({ student, exam, marks, updatedAt } = {}) {
    if (!(student instanceof Student)) {
      throw new Error('Result requires a valid Student instance.');
    }
    if (!(exam instanceof Exam)) {
      throw new Error('Result requires a valid Exam instance.');
    }
    if (!marks || typeof marks !== 'object' || Array.isArray(marks)) {
      throw new Error('Marks must be provided as an object mapping subject names to numbers.');
    }

    const incomingLookup = new Map();
    for (const [key, val] of Object.entries(marks)) {
      incomingLookup.set(key.trim().toLowerCase(), val);
    }

    const validatedMarks = {};
    for (const subject of exam.subjects) {
      const raw = incomingLookup.has(subject.name.toLowerCase())
        ? incomingLookup.get(subject.name.toLowerCase())
        : undefined;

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
      validatedMarks[subject.name] = roundTwo(num);
    }

    this.#student = student;
    this.#exam = exam;
    this.#marks = validatedMarks;
    this.#updatedAt = updatedAt || new Date().toISOString();

    // Compute Total, Percentage, Pass/Fail, Grade, and Division using compiled C++ WebAssembly engine
    const cppEntries = exam.subjects.map((sub) => ({
      obtained: validatedMarks[sub.name],
      maxMarks: sub.maxMarks,
      passMarks: sub.passMarks,
    }));
    this.#cppEval =
      typeof window !== 'undefined' &&
      window.CppGradeEngine &&
      window.CppGradeEngine.isReady()
        ? window.CppGradeEngine.evaluate(cppEntries)
        : null;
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

  get updatedAt() {
    return this.#updatedAt;
  }

  /**
   * Abstraction: computes total marks obtained (powered by C++ WebAssembly when active).
   */
  calculateTotal() {
    if (this.#cppEval) return this.#cppEval.total;
    let total = 0;
    for (const subject of this.#exam.subjects) {
      total += this.#marks[subject.name];
    }
    return roundTwo(total);
  }

  calculateMaxTotal() {
    if (this.#cppEval) return this.#cppEval.maxTotal;
    return this.#exam.getTotalMaxMarks();
  }

  /**
   * Abstraction: computes overall percentage rounded to 2 decimal places (via C++ WASM).
   */
  calculatePercentage() {
    if (this.#cppEval) return this.#cppEval.percentage;
    const maxTotal = this.calculateMaxTotal();
    if (maxTotal <= 0) return 0;
    return roundTwo((this.calculateTotal() / maxTotal) * 100);
  }

  /**
   * Passes if obtained marks >= subject.passMarks in every subject (via C++ WASM).
   */
  isPassed() {
    if (this.#cppEval) return this.#cppEval.passed;
    return this.#exam.subjects.every((subject) => {
      const obtained = this.#marks[subject.name];
      return obtained >= subject.passMarks;
    });
  }

  getStatus() {
    return this.isPassed() ? 'PASS' : 'FAIL';
  }

  /**
   * Abstraction: encapsulates grading rules (evaluated by C++ MarksheetEvaluator).
   */
  getGrade() {
    if (this.#cppEval) return this.#cppEval.grade;
    if (!this.isPassed()) {
      return 'F';
    }
    const pct = this.calculatePercentage();
    if (pct >= 90) return 'A+';
    if (pct >= 80) return 'A';
    if (pct >= 70) return 'B+';
    if (pct >= 60) return 'B';
    if (pct >= 50) return 'C';
    return 'D';
  }

  getDivision() {
    if (this.#cppEval) return this.#cppEval.division;
    if (!this.isPassed()) return 'Fail — Needs Improvement / Supplementary';
    const pct = this.calculatePercentage();
    if (pct >= 75) return 'Passed with Distinction (First Division with Honours)';
    if (pct >= 60) return 'Passed — First Division';
    if (pct >= 45) return 'Passed — Second Division';
    return 'Passed';
  }

  getEngineName() {
    return this.#cppEval ? this.#cppEval.engine : 'JavaScript (Fallback)';
  }

  getSubjectBreakdown() {
    return this.#exam.subjects.map((subject) => {
      const obtained = this.#marks[subject.name];
      const percentage = roundTwo((obtained / subject.maxMarks) * 100);
      const passed = obtained >= subject.passMarks;
      return {
        subject: subject.name,
        obtained,
        maxMarks: subject.maxMarks,
        passMarks: subject.passMarks,
        percentage,
        status: passed ? 'PASS' : 'FAIL',
      };
    });
  }

  toStorageRecord() {
    return {
      name: this.#student.name,
      enrollment: this.#student.enrollment,
      marks: this.marks,
      updatedAt: this.#updatedAt,
    };
  }

  toJSON() {
    return {
      student: this.#student.toJSON(),
      examId: this.#exam.id,
      examName: this.#exam.name,
      marks: this.marks,
      maxMarks: this.#exam.maxMarks,
      passMarks: this.#exam.passMarks,
      subjects: this.getSubjectBreakdown(),
      total: this.calculateTotal(),
      maxTotal: this.calculateMaxTotal(),
      percentage: this.calculatePercentage(),
      grade: this.getGrade(),
      division: this.getDivision(),
      status: this.getStatus(),
      engine: this.getEngineName(),
      updatedAt: this.#updatedAt,
    };
  }
}

/* ============================================================================
 * 5. PERSISTENCE CLASS: ResultStore (localStorage + Excel/CSV + JSON Backup)
 * ============================================================================ */
class ResultStore {
  static STORAGE_KEY = 'campus_result_data_v1';
  static MAX_UPLOAD_ROWS = 2000;

  static #readRaw() {
    try {
      const raw = localStorage.getItem(ResultStore.STORAGE_KEY);
      if (!raw) {
        return { version: 1, exams: {}, results: {} };
      }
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

    // Prevent duplicate exam names (case- and extra-space-insensitive)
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

    // Fallback scan normalizing keys in case imported data had spaces/lowercase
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

  /* ── Excel / CSV Spreadsheet Validation & Commit ────────────────────────── */

  /**
   * Validates a 2D array of spreadsheet rows (e.g., from SheetJS `sheet_to_json(..., { header: 1 })`)
   * against the selected Exam BEFORE saving anything.
   *
   * Returns:
   *  - On error: { ok: false, error, details: string[] }
   *  - On success: { ok: true, exam, items: [{ rowNumber, action, result }], addedCount, updatedCount }
   */
  static validateSpreadsheetRows(examId, sheetRows) {
    const exam = ResultStore.getExam(examId);
    if (!exam) {
      return { ok: false, error: 'Selected exam was not found.', details: [] };
    }

    if (!Array.isArray(sheetRows) || sheetRows.length === 0) {
      return { ok: false, error: 'The uploaded spreadsheet is empty.', details: [] };
    }

    const normalizeHeader = (h) => String(h ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
    const expectedHeaders = ['Enrollment', 'Name', ...exam.subjects.map((s) => s.name)];
    const expectedLowerSet = new Set(expectedHeaders.map(normalizeHeader));

    // Parse header row (Row 1)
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
      if (!expectedLowerSet.has(lower)) {
        unknownHeaders.push(label);
      }
    });

    const missingColumns = expectedHeaders.filter((h) => !headerIndex.has(normalizeHeader(h)));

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
      headerErrors.push(`Expected exact columns: ${expectedHeaders.join(' | ')}`);
      return {
        ok: false,
        error: 'Column header mismatch. Please match the exam template.',
        details: headerErrors,
      };
    }

    // Collect non-empty data rows with exact 1-based Excel row numbers
    const nonEmptyRows = [];
    for (let i = 1; i < sheetRows.length; i++) {
      const cols = Array.isArray(sheetRows[i]) ? sheetRows[i] : [];
      const hasAnyValue = cols.some((c) => String(c ?? '').trim() !== '');
      if (hasAnyValue) {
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
    const existingResultsMap = db.results[exam.id] || {};
    const existingEnrollments = new Set(
      Object.keys(existingResultsMap).map((k) => normalizeEnrollment(k))
    );

    const enrollmentIdx = headerIndex.get('enrollment');
    const nameIdx = headerIndex.get('name');

    const seenInFile = new Map(); // normalizedEnrollment -> first rowNumber
    const validatedItems = [];
    const rowErrors = [];
    let addedCount = 0;
    let updatedCount = 0;

    for (const { rowNumber, cols } of nonEmptyRows) {
      const rawEnrollment = cols[enrollmentIdx] ?? '';
      const rawName = cols[nameIdx] ?? '';
      const rowIssues = [];

      // Validate enrollment & name individually so all issues on a row are reported
      const normEnroll = normalizeEnrollment(rawEnrollment);
      if (!normEnroll) {
        rowIssues.push(`Row ${rowNumber}: Enrollment number is empty.`);
      } else if (!/^[A-Z0-9][A-Z0-9\-/_]{1,31}$/.test(normEnroll)) {
        rowIssues.push(
          `Row ${rowNumber}: Invalid enrollment "${String(rawEnrollment).trim()}" (use 2-32 letters/digits/"-"/"/"/"_").`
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
        rowIssues.push(
          `Row ${rowNumber}: Student name "${cleanedName}" must be 2-100 characters.`
        );
      }

      // Validate each subject mark
      const marks = {};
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

      if (rowIssues.length > 0) {
        rowErrors.push(...rowIssues);
        continue;
      }

      try {
        const student = new Student(cleanedName, normEnroll);
        const result = new Result({ student, exam, marks });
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

  /**
   * Commits validated spreadsheet items into localStorage (inserts new, updates existing).
   */
  static commitValidatedResults(examId, validatedItems) {
    const exam = ResultStore.getExam(examId);
    if (!exam) {
      throw new Error('Selected exam not found.');
    }
    if (!Array.isArray(validatedItems) || validatedItems.length === 0) {
      throw new Error('No validated results to save.');
    }

    const db = ResultStore.#readRaw();
    if (!db.results[exam.id]) {
      db.results[exam.id] = {};
    }

    let addedCount = 0;
    let updatedCount = 0;

    for (const item of validatedItems) {
      const resObj = item.result;
      if (!(resObj instanceof Result)) {
        throw new Error('Invalid Result object in commit batch.');
      }
      const record = resObj.toStorageRecord();
      if (db.results[exam.id][record.enrollment]) {
        updatedCount++;
      } else {
        addedCount++;
      }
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

  /* ── Export & Import JSON (Move Data Between Devices) ───────────────────── */

  static exportJSON() {
    const db = ResultStore.#readRaw();
    return JSON.stringify(
      {
        app: 'Campus Result',
        version: 1,
        exportedAt: new Date().toISOString(),
        exams: db.exams,
        results: db.results,
      },
      null,
      2
    );
  }

  static validateImportJSON(jsonText) {
    let parsed;
    try {
      parsed = JSON.parse(jsonText);
    } catch {
      throw new Error('The selected file is not valid JSON.');
    }

    if (!parsed || typeof parsed !== 'object' || typeof parsed.exams !== 'object') {
      throw new Error('Invalid Campus Result backup format (missing "exams" object).');
    }

    const validatedExams = {};
    const validatedResults = {};
    let examCount = 0;
    let resultCount = 0;

    for (const rawExam of Object.values(parsed.exams)) {
      const exam = Exam.fromJSON(rawExam);
      validatedExams[exam.id] = exam.toJSON();
      validatedResults[exam.id] = {};
      examCount++;

      const rawExamResults = parsed.results?.[exam.id] || {};
      if (rawExamResults && typeof rawExamResults === 'object') {
        for (const rawRec of Object.values(rawExamResults)) {
          const student = new Student(rawRec.name, rawRec.enrollment);
          const result = new Result({
            student,
            exam,
            marks: rawRec.marks,
            updatedAt: rawRec.updatedAt,
          });
          const storageRec = result.toStorageRecord();
          validatedResults[exam.id][storageRec.enrollment] = storageRec;
          resultCount++;
        }
      }
    }

    return {
      examCount,
      resultCount,
      data: {
        version: 1,
        exams: validatedExams,
        results: validatedResults,
      },
    };
  }

  static applyImportData(validatedData) {
    ResultStore.#writeRaw(validatedData);
  }
}

// Expose namespace cleanly alongside global ES6 classes
window.CampusModels = {
  Person,
  Student,
  Exam,
  Result,
  ResultStore,
  normalizeEnrollment,
};
