# CDGI Result Portal — Chameli Devi Group of Institutions, Indore

**Live Website:** [https://thekuldeep24.github.io/campusresult/index.html](https://thekuldeep24.github.io/campusresult/index.html)

A **100% frontend-only** Student Result Management System built for **Chameli Devi Group of Institutions (CDGI), Indore** as an OOPM (Object-Oriented Programming & Methodology) project. Powered by a live **C++17 WebAssembly grading engine**, no Node.js, no `npm install`, no database, and no build step — works completely offline by double-clicking **`index.html`** or live on GitHub Pages.

---

## How to Run (Zero Setup)

1. Open the **`Campus Result`** folder.
2. Double-click **`index.html`** to launch the **CDGI Result Portal**.
3. Open the Faculty / Admin Panel by clicking the subtle **`Admin`** link at the bottom-right of `index.html` (or opening **`faculty-login.html`** directly):
   - **Default Admin Password:** `admin123` *(configurable at the top of `js/faculty.js`)*

---

## Excel Upload Workflow

1. Sign in at `faculty-login.html` with `admin123`.
2. In **Exams**, create an exam with subjects, **Max Marks**, and **Pass Marks** (or click **"✨ Fill Sample Exam"**).
3. Switch to **Upload Results**, select your exam, and click either:
   - **↓ Download Excel Template (.xlsx)** — exact headers `Enrollment | Name | <Subject 1> | ...` + 1 example row (`0832CS251137 — KESHAV SHARMA`).
   - **↓ Sample Excel (17 Students)** — dynamically generates a 17-student `.xlsx` (`0832CS251137` to `0832CS251156`) matching **whichever exam is selected**.
4. Upload the `.xlsx`, `.xls`, or `.csv` file:
   - Offline **SheetJS** (`js/xlsx.full.min.js`) parses and validates every row with row-numbered error messages.
   - Review all rows in the full-width compact **Preview Table** (`NEW` / `UPD` badges, totals, %, grades, status) and click **✓ Confirm Upload**.
   - Existing enrollments update in place without duplicates and report exact **added vs updated** counts.
5. Open **`index.html`** (even in a second tab — syncs live automatically via `localStorage` + `storage` events), select the exam, enter an enrollment number (e.g. `0832CS251137` or `0832CS251156`), view the official **CDGI Statement of Marks**, and click **Print / Save PDF** for a clean A4 marksheet.

---

## Features

- **CDGI Student Portal (`index.html`)**
  - CDGI branding, campus showcase (`images/CDGi College Building Photo.jpg`), NAAC A+, NBA, and Agarwal Group accreditation badges.
  - Case & extra-space insensitive enrollment lookup with live cross-tab updates.
  - Official A4-printable Statement of Marks featuring **Chameli Devi Group of Institutions, Indore**, CDGI Emblem, NAAC A+ seal, subject-wise marks/pass/max/percentage/status, Division/Remark bar, grading legend, and dual signature blocks.
- **Faculty Dashboard (`faculty.html`)**
  - Clean full-width top navigation bar (no left sidebar — zero horizontal overflow on upload previews & results tables).
  - Exam CRUD, offline Excel/CSV bulk upload with preview, manual add/edit/delete, **Top Scorer** stat card, **↓ Export Results (.xlsx)** report download, and **Export / Import JSON** backup.
- **Real C++17 Running Live in the Website (WebAssembly)**
  - `cpp/grade_engine.cpp` implements real C++ OOPM classes (`Evaluator` abstract base class → `MarksheetEvaluator` derived class with encapsulation, constructor, virtual polymorphism, and `static int evaluationCount`), compiled via Clang `wasm32` into `js/grade_engine.wasm` (1.7 KB) and loaded offline by `js/wasm_bridge.js`.
  - Every student's **Total, Max Total, Percentage, Pass/Fail, Grade, and Division** on both `index.html` and `faculty.html` is genuinely computed by the compiled C++ WebAssembly engine!
  - `js/models.js`: ES6 classes (`Person`, `Student extends Person`, `Exam`, `Result`, `ResultStore`).
  - `cpp/main.cpp`: Standalone C++17 console version of Campus Result.

### Recompiling the C++ WebAssembly Engine (Optional)
```bash
clang++ --target=wasm32 -std=c++17 -Oz -nostdlib -fno-exceptions -fno-rtti ^
  "-Wl,--no-entry" "-Wl,--strip-all" ^
  "-Wl,--export=resetSubjects" "-Wl,--export=addSubjectMark" ^
  "-Wl,--export=evaluateMarksheet" "-Wl,--export=getTotal" "-Wl,--export=getMaxTotal" ^
  "-Wl,--export=getPercentage" "-Wl,--export=getIsPassed" "-Wl,--export=getGradeCode" ^
  "-Wl,--export=getDivisionCode" "-Wl,--export=getEvaluationCount" ^
  cpp/grade_engine.cpp -o js/grade_engine.wasm
```

---

## Optional: Free Deploy on GitHub Pages or Vercel

### GitHub Pages (C++ WebAssembly Works Automatically!)
1. Push this entire folder to a GitHub repository (including `js/grade_engine.wasm` and `js/wasm_bridge.js`).
2. Go to **Repository → Settings → Pages** → choose **Branch: `main` / `/ (root)`** → click **Save**.
3. Live deployment: **[https://thekuldeep24.github.io/campusresult/index.html](https://thekuldeep24.github.io/campusresult/index.html)** — the compiled C++17 WebAssembly grading engine runs automatically in every visitor's browser with zero server setup!

### Vercel (Drag & Drop)
1. Sign in at [vercel.com](https://vercel.com/) and open [vercel.com/new](https://vercel.com/new).
2. Drag and drop the **`Campus Result`** folder (or import from GitHub).
3. Keep **Framework Preset** as **Other** with no build command, then click **Deploy**.

---

## Running the C++ Console Program

```bash
g++ -std=c++17 cpp/main.cpp -o main
./main
```
