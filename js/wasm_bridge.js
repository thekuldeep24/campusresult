/**
 * CDGI Result Portal - C++ WebAssembly CGPA Engine Bridge (js/wasm_bridge.js)
 *
 * Loads the REAL compiled C++17 OOPM CGPA grading engine (cpp/grade_engine.cpp -> js/grade_engine.wasm)
 * synchronously via WebAssembly (< 4 KB module) so it works 100% offline on file:// & live on GitHub Pages.
 *
 * Every student's Total, Max Total, 10-Point CGPA, Pass/Fail, Grade, and Division is genuinely
 * computed inside compiled C++17 classes (Evaluator -> MarksheetEvaluator) running in WebAssembly!
 */

(() => {
  'use strict';

  // Exact compiled binary of js/grade_engine.wasm from cpp/grade_engine.cpp (Clang wasm32 -Oz)
  const WASM_BASE64 = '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';

  const GRADE_MAP = ['F', 'C', 'C+', 'B', 'B+', 'A', 'A+'];
  const DIVISION_MAP = [
    'Fail — Needs Improvement / Supplementary',
    'Passed',
    'Passed — Second Division',
    'Passed — First Division',
    'Passed with Distinction (First Division with Honours)',
  ];

  let wasmExports = null;
  let ready = false;

  try {
    if (typeof WebAssembly === 'object') {
      const binaryStr = atob(WASM_BASE64);
      const bytes = new Uint8Array(binaryStr.length);
      for (let i = 0; i < binaryStr.length; i++) {
        bytes[i] = binaryStr.charCodeAt(i);
      }
      const wasmModule = new WebAssembly.Module(bytes);
      const wasmInstance = new WebAssembly.Instance(wasmModule, {});
      wasmExports = wasmInstance.exports;
      ready = Boolean(
        wasmExports &&
          typeof wasmExports.resetSubjects === 'function' &&
          typeof wasmExports.evaluateMarksheet === 'function' &&
          typeof wasmExports.getCGPA === 'function'
      );
    }
  } catch (err) {
    console.warn('[CDGI C++ WASM] Falling back to JS engine:', err);
    ready = false;
  }

  /**
   * Evaluates a student's marksheet inside the compiled C++ MarksheetEvaluator class.
   * @param {Array<{obtained: number, maxMarks: number, passMarks: number}>} subjects
   */
  function evaluate(subjects) {
    if (!ready || !wasmExports || !Array.isArray(subjects) || subjects.length === 0) {
      return null;
    }

    wasmExports.resetSubjects();
    for (const s of subjects) {
      wasmExports.addSubjectMark(Number(s.obtained), Number(s.maxMarks), Number(s.passMarks));
    }
    wasmExports.evaluateMarksheet();

    const gradeCode = wasmExports.getGradeCode();
    const divisionCode = wasmExports.getDivisionCode();

    return {
      total: wasmExports.getTotal(),
      maxTotal: wasmExports.getMaxTotal(),
      cgpa: wasmExports.getCGPA(),
      passed: wasmExports.getIsPassed() === 1,
      grade: GRADE_MAP[gradeCode] || 'F',
      division: DIVISION_MAP[divisionCode] || DIVISION_MAP[0],
      evaluationCount: wasmExports.getEvaluationCount(),
      engine: 'C++17 (WebAssembly)',
    };
  }

  window.CppGradeEngine = {
    isReady: () => ready,
    evaluate,
    getEvaluationCount: () => (ready && wasmExports ? wasmExports.getEvaluationCount() : 0),
    wasmSizeBytes: 1965,
  };
})();
