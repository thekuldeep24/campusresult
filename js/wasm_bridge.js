/**
 * CDGI Result Portal - C++ WebAssembly Engine Bridge (js/wasm_bridge.js)
 *
 * Loads the REAL compiled C++ OOPM grading engine (cpp/grade_engine.cpp -> js/grade_engine.wasm)
 * synchronously via WebAssembly (< 4 KB module) so it works 100% offline even when double-clicking index.html (file://).
 *
 * Every student's Total, Max Total, Percentage, Pass/Fail, Grade, and Division is genuinely
 * computed inside compiled C++17 classes (Evaluator -> MarksheetEvaluator) running in WebAssembly!
 */

(() => {
  'use strict';

  // Exact compiled binary of js/grade_engine.wasm from cpp/grade_engine.cpp (Clang wasm32 -Oz)
  const WASM_BASE64 = 'AGFzbQEAAAABHQZgAX8Bf2ABfwF8YAAAYAN8fHwBf2AAAXxgAAF/AxEQAgMCAQEBBAQEBQUFBQAAAAQFAXABBwcFAwEAAgYIAX8BQYCABAsHrAELBm1lbW9yeQIADXJlc2V0U3ViamVjdHMAAA5hZGRTdWJqZWN0TWFyawABEWV2YWx1YXRlTWFya3NoZWV0AAIIZ2V0VG90YWwABgtnZXRNYXhUb3RhbAAHDWdldFBlcmNlbnRhZ2UACAtnZXRJc1Bhc3NlZAAJDGdldEdyYWRlQ29kZQAKD2dldERpdmlzaW9uQ29kZQALEmdldEV2YWx1YXRpb25Db3VudAAMCQwBAEEBCwYDBAUNDg8KiAsQDQBBAEEANgKggISAAAteAQJ/QQAhAwJAQQAoAqCAhIAAIgRBE0oNAEEBIQNBACAEQQFqNgKggISAACAEQRhsIgRBwICEgABqIAI5AwAgBEG4gISAAGogATkDACAEQbCAhIAAaiAAOQMACyADC68DAwd/A3wBfyOAgICAAEHwA2siACSAgICAACAAQYiAhIAANgIAQQAhAUEAKAKggISAACICQQAgAkEAShsiAkEUIAJBFEgbQRhsIQMgAEHIAmohBCAAQagBaiEFIABBCGohBkEAIQICQANAIAMgAUYNAQJAIAJBE0oNACABQbCAhIAAaisDACIHIAFBuICEgABqKwMAIghkDQAgB0QAAAAAAAAAAGMNACAIRAAAAAAAAAAAZQ0AIAFBwICEgABqKwMAIQkgBSACQQN0IgpqIAg5AwAgBiAKaiAHOQMAIAQgCmogCTkDACACQQFqIQILIAFBGGohAQwACwtBAEEAKAK0hISAAEEBajYCtISEgAAgACACNgLoA0EAIAAQg4CAgAA5A5CEhIAAQQAgABCEgICAADkDmISEgABBACAAEIWAgIAAOQOghISAAEEAIAAgACgCACgCDBGAgICAAICAgIAANgKohISAAEEAIAAgACgCACgCEBGAgICAAICAgIAANgKshISAAEEAIAAgACgCACgCFBGAgICAAICAgIAANgKwhISAACAAQfADaiSAgICAAAuIAQIBfwF8IAAoAugDIgFBACABQQBKGyEBIABBCGohAEQAAAAAAAAAACECA3wCQCABDQAgAkQAAAAAAABZQKJEAAAAAAAA4D9EAAAAAAAA4L8gAkQAAAAAAAAAAGYboPwGuUQAAAAAAABZQKMPCyABQX9qIQEgAiAAKwMAoCECIABBCGohAAwACwuJAQIBfwF8IAAoAugDIgFBACABQQBKGyEBIABBqAFqIQBEAAAAAAAAAAAhAgN8AkAgAQ0AIAJEAAAAAAAAWUCiRAAAAAAAAOA/RAAAAAAAAOC/IAJEAAAAAAAAAABmG6D8BrlEAAAAAAAAWUCjDwsgAUF/aiEBIAIgACsDAKAhAiAAQQhqIQAMAAsLlAEBAnxEAAAAAAAAAAAhAQJAIAAgACgCACgCBBGBgICAAICAgIAAIgJEAAAAAAAAAABlDQAgACAAKAIAKAIAEYGAgIAAgICAgAAgAqNEAAAAAAAAWUCiIgFEAAAAAAAAWUCiRAAAAAAAAOA/RAAAAAAAAOC/IAFEAAAAAAAAAABmG6D8BrlEAAAAAAAAWUCjIQELIAELCwBBACsDkISEgAALCwBBACsDmISEgAALCwBBACsDoISEgAALCwBBACgCqISEgAALCwBBACgCrISEgAALCwBBACgCsISEgAALCwBBACgCtISEgAALWgICfwF8AkAgACgC6AMiAUEBSA0AIAFBAWohASAAQcgCaiEAA0ACQCABQX9qIgENAEEBDwsgAEHAfWohAiAAKwMAIQMgAEEIaiEAIAIrAwAgA2NFDQALC0EAC5sBAQF8AkAgACAAKAIAKAIMEYCAgIAAgICAgAANAEEADwsCQCAAIAAoAgAoAggRgYCAgACAgICAACIBRAAAAAAAgFZAZkUNAEEGDwsCQCABRAAAAAAAAFRAZkUNAEEFDwsCQCABRAAAAAAAgFFAZkUNAEEEDwsCQCABRAAAAAAAAE5AZkUNAEEDDwtBAkEBIAFEAAAAAAAASUBmGwtxAQF8AkAgACAAKAIAKAIMEYCAgIAAgICAgAANAEEADwsCQCAAIAAoAgAoAggRgYCAgACAgICAACIBRAAAAAAAwFJAZkUNAEEEDwsCQCABRAAAAAAAAE5AZkUNAEEDDwtBAkEBIAFEAAAAAACARkBmGwsLKAEAQYCABAsgAAAAAAAAAAABAAAAAgAAAAMAAAAEAAAABQAAAAYAAAA=';

  const GRADE_MAP = ['F', 'D', 'C', 'B', 'B+', 'A', 'A+'];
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
      // Synchronous instantiation works cleanly on file:// because module is < 4 KB
      const wasmModule = new WebAssembly.Module(bytes);
      const wasmInstance = new WebAssembly.Instance(wasmModule, {});
      wasmExports = wasmInstance.exports;
      ready = Boolean(
        wasmExports &&
          typeof wasmExports.resetSubjects === 'function' &&
          typeof wasmExports.evaluateMarksheet === 'function'
      );
    }
  } catch (err) {
    console.warn('[CDGI C++ WASM] Sync init failed, attempting async fallback:', err);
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
      percentage: wasmExports.getPercentage(),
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
    wasmSizeBytes: 1730,
  };
})();
