/**
 * CDGI Result Portal - Dual-Mode C++17 WebAssembly Bridge (js/wasm_bridge.js)
 *
 * Loads the REAL compiled C++17 OOPM engine (cpp/grade_engine.cpp -> js/grade_engine.wasm)
 * synchronously via WebAssembly (< 4 KB module) for 100% offline + GitHub Pages execution.
 *
 * Polymorphic C++ Modes:
 *   Mode 0 -> MarksEvaluator       (Mid-Semester Marks-Based Exams: Total, Percentage, PASS/FAIL)
 *   Mode 1 -> CreditCGPAEvaluator  (RGPV Semester Credit & Grade Exams: Earned Credits, SGPA/CGPA, PASS/FAIL)
 */

(() => {
  'use strict';

  const WASM_BASE64 = 'AGFzbQEAAAABIQdgAX8BfGABfwF/YAAAYAN8fHwBf2ABfwBgAAF8YAABfwMVFAIDBAQFBQUGBgYAAAABAQAAAAEBBAUBcAELCwUDAQACBggBfwFBgIAECwejAQoGbWVtb3J5AgANcmVzZXRTdWJqZWN0cwAAD2FkZFN1YmplY3RFbnRyeQABEWV2YWx1YXRlTWFya3NoZWV0AAINZ2V0UHJpbWFyeVN1bQAECWdldE1heFN1bQAFD2dldFByaW1hcnlTY29yZQAGC2dldElzUGFzc2VkAAcPZ2V0RGl2aXNpb25Db2RlAAgSZ2V0RXZhbHVhdGlvbkNvdW50AAkJEAEAQQELCgoLDA0ODxAREhMKrxEUDQBBAEEANgLAgISAAAteAQJ/QQAhAwJAQQAoAsCAhIAAIgRBE0oNAEEBIQNBACAEQQFqNgLAgISAACAEQRhsIgRB4ICEgABqIAI5AwAgBEHYgISAAGogATkDACAEQdCAhIAAaiAAOQMACyADC54EBAV/AnwCfwF8I4CAgIAAQfADayIBJICAgIAAAkACQCAAQQFHDQAgAUGIgISAADYCAEEAIQBBACgCwICEgAAiAkEAIAJBAEobIgJBFCACQRRIG0EYbCEDIAFBqAFqIQQgAUEIaiEFQQAhAgJAA0AgAyAARg0BAkAgAkETSg0AIABB0ICEgABqKwMAIgZEAAAAAAAAAABjDQAgBkQAAAAAAAAkQGQNACAAQdiAhIAAaisDACIHRAAAAAAAAAAAZQ0AIAQgAkEDdCIIaiAHOQMAIAUgCGogBjkDACACQQFqIQILIABBGGohAAwACwtBAEEAKALQhISAAEEBajYC0ISEgAAgASACNgLIAgwBCyABQaSAhIAANgIAQQAhAEEAKALAgISAACICQQAgAkEAShsiAkEUIAJBFEgbQRhsIQMgAUHIAmohBCABQagBaiEFIAFBCGohCUEAIQICQANAIAMgAEYNAQJAIAJBE0oNACAAQdCAhIAAaisDACIGIABB2ICEgABqKwMAIgdkDQAgBkQAAAAAAAAAAGMNACAHRAAAAAAAAAAAZQ0AIABB4ICEgABqKwMAIQogBSACQQN0IghqIAc5AwAgCSAIaiAGOQMAIAQgCGogCjkDACACQQFqIQILIABBGGohAAwACwtBAEEAKALQhISAAEEBajYC0ISEgAAgASACNgLoAwsgARCDgICAACABQfADaiSAgICAAAuYAQBBACAAIAAoAgAoAgARgICAgACAgICAADkDsISEgABBACAAIAAoAgAoAgQRgICAgACAgICAADkDuISEgABBACAAIAAoAgAoAggRgICAgACAgICAADkDwISEgABBACAAIAAoAgAoAgwRgYCAgACAgICAADYCyISEgABBACAAIAAoAgAoAhARgYCAgACAgICAADYCzISEgAALCwBBACsDsISEgAALCwBBACsDuISEgAALCwBBACsDwISEgAALCwBBACgCyISEgAALCwBBACgCzISEgAALCwBBACgC0ISEgAALogECAX8BfCAAKALIAiIBQQAgAUEAShshASAAQagBaiEARAAAAAAAAAAAIQICQANAIAFFDQECQCAAQeB+aisDAEQAAAAAAAAQQGZFDQAgAiAAKwMAoCECCyABQX9qIQEgAEEIaiEADAALCyACRAAAAAAAAFlAokQAAAAAAADgP0QAAAAAAADgvyACRAAAAAAAAAAAZhug/Aa5RAAAAAAAAFlAowuJAQIBfwF8IAAoAsgCIgFBACABQQBKGyEBIABBqAFqIQBEAAAAAAAAAAAhAgN8AkAgAQ0AIAJEAAAAAAAAWUCiRAAAAAAAAOA/RAAAAAAAAOC/IAJEAAAAAAAAAABmG6D8BrlEAAAAAAAAWUCjDwsgAUF/aiEBIAIgACsDAKAhAiAAQQhqIQAMAAsLzgECAnwBf0QAAAAAAAAAACEBAkAgACAAKAIAKAIEEYCAgIAAgICAgAAiAkQAAAAAAAAAAGUNACAAKALIAiIDQQAgA0EAShshAyAAQagBaiEARAAAAAAAAAAAIQEDQAJAIAMNACABIAKjIgFEAAAAAAAAWUCiRAAAAAAAAOA/RAAAAAAAAOC/IAFEAAAAAAAAAABmG6D8BrlEAAAAAAAAWUCjIQEMAgsgA0F/aiEDIAArAwAgAEHgfmorAwCiIAGgIQEgAEEIaiEADAALCyABC1UCAX8BfAJAIAAoAsgCIgFBAUgNACABQQFqIQEgAEEIaiEAA0ACQCABQX9qIgENAEEBDwsgACsDACECIABBCGohACACRAAAAAAAABBAY0UNAAsLQQALcQEBfAJAIAAgACgCACgCDBGBgICAAICAgIAADQBBAA8LAkAgACAAKAIAKAIIEYCAgIAAgICAgAAiAUQAAAAAAAAeQGZFDQBBBA8LAkAgAUQAAAAAAAAaQGZFDQBBAw8LQQJBASABRAAAAAAAABRAZhsLiAECAX8BfCAAKALoAyIBQQAgAUEAShshASAAQQhqIQBEAAAAAAAAAAAhAgN8AkAgAQ0AIAJEAAAAAAAAWUCiRAAAAAAAAOA/RAAAAAAAAOC/IAJEAAAAAAAAAABmG6D8BrlEAAAAAAAAWUCjDwsgAUF/aiEBIAIgACsDAKAhAiAAQQhqIQAMAAsLiQECAX8BfCAAKALoAyIBQQAgAUEAShshASAAQagBaiEARAAAAAAAAAAAIQIDfAJAIAENACACRAAAAAAAAFlAokQAAAAAAADgP0QAAAAAAADgvyACRAAAAAAAAAAAZhug/Aa5RAAAAAAAAFlAow8LIAFBf2ohASACIAArAwCgIQIgAEEIaiEADAALC5QBAQJ8RAAAAAAAAAAAIQECQCAAIAAoAgAoAgQRgICAgACAgICAACICRAAAAAAAAAAAZQ0AIAAgACgCACgCABGAgICAAICAgIAAIAKjRAAAAAAAAFlAoiIBRAAAAAAAAFlAokQAAAAAAADgP0QAAAAAAADgvyABRAAAAAAAAAAAZhug/Aa5RAAAAAAAAFlAoyEBCyABC1oCAn8BfAJAIAAoAugDIgFBAUgNACABQQFqIQEgAEHIAmohAANAAkAgAUF/aiIBDQBBAQ8LIABBwH1qIQIgACsDACEDIABBCGohACACKwMAIANjRQ0ACwtBAAtxAQF8AkAgACAAKAIAKAIMEYGAgIAAgICAgAANAEEADwsCQCAAIAAoAgAoAggRgICAgACAgICAACIBRAAAAAAAwFJAZkUNAEEEDwsCQCABRAAAAAAAAE5AZkUNAEEDDwtBAkEBIAFEAAAAAACARkBmGwsLQAEAQYCABAs4AAAAAAAAAAABAAAAAgAAAAMAAAAEAAAABQAAAAAAAAAAAAAABgAAAAcAAAAIAAAACQAAAAoAAAA=';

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
          typeof wasmExports.addSubjectEntry === 'function' &&
          typeof wasmExports.evaluateMarksheet === 'function'
      );
    }
  } catch (err) {
    console.warn('[CDGI C++ WASM] Falling back to JS engine:', err);
    ready = false;
  }

  /**
   * Mode 0: Mid-Semester Marks-Based Evaluation (C++ MarksEvaluator)
   */
  function evaluateMarks(subjects) {
    if (!ready || !wasmExports || !Array.isArray(subjects) || subjects.length === 0) return null;
    wasmExports.resetSubjects();
    for (const s of subjects) {
      wasmExports.addSubjectEntry(Number(s.obtained), Number(s.maxMarks), Number(s.passMarks));
    }
    wasmExports.evaluateMarksheet(0);
    return {
      total: wasmExports.getPrimarySum(),
      maxTotal: wasmExports.getMaxSum(),
      percentage: wasmExports.getPrimaryScore(),
      passed: wasmExports.getIsPassed() === 1,
      division: DIVISION_MAP[wasmExports.getDivisionCode()] || DIVISION_MAP[0],
      evaluationCount: wasmExports.getEvaluationCount(),
      engine: 'C++17 (WebAssembly • MarksEvaluator)',
    };
  }

  /**
   * Mode 1: RGPV Semester Credit & Grade Evaluation (C++ CreditCGPAEvaluator)
   */
  function evaluateCGPA(subjects) {
    if (!ready || !wasmExports || !Array.isArray(subjects) || subjects.length === 0) return null;
    wasmExports.resetSubjects();
    for (const s of subjects) {
      wasmExports.addSubjectEntry(Number(s.gradePoint), Number(s.credits), 4);
    }
    wasmExports.evaluateMarksheet(1);
    return {
      earnedCredits: wasmExports.getPrimarySum(),
      totalCredits: wasmExports.getMaxSum(),
      sgpa: wasmExports.getPrimaryScore(),
      passed: wasmExports.getIsPassed() === 1,
      division: DIVISION_MAP[wasmExports.getDivisionCode()] || DIVISION_MAP[0],
      evaluationCount: wasmExports.getEvaluationCount(),
      engine: 'C++17 (WebAssembly • CreditCGPAEvaluator)',
    };
  }

  window.CppGradeEngine = {
    isReady: () => ready,
    evaluateMarks,
    evaluateCGPA,
    getEvaluationCount: () => (ready && wasmExports ? wasmExports.getEvaluationCount() : 0),
    wasmSizeBytes: 2564,
  };
})();
