# CDGI Result Portal

**Live Website:** [https://thekuldeep24.github.io/campusresult/index.html](https://thekuldeep24.github.io/campusresult/index.html)

A frontend-only Student Result Management System built for **Chameli Devi Group of Institutions (CDGI), Indore** as an **OOPM (Object-Oriented Programming & Methodology)** project. Runs offline by opening `index.html` or live on GitHub Pages with a dual-mode compiled **C++17 WebAssembly** engine.

---

## Key Features

- **Two Official Examination Systems**:
  - **Marks-Based System (Mid-Semester Tests, e.g. Out of 20)**: Displays subject-wise obtained marks, max marks, total, percentage, and `PASS`/`FAIL` status (no CGPA or extra per-subject grade).
  - **Grading System (RGPV Semester Exams — Credits & SGPA/CGPA)**: Follows the official RGPV Statement of Marks format (`Subject | Total Credit | Earned Credit | Grade` + `Result Des. | SGPA | CGPA`).
- **Student Portal (`index.html`)**: Live exam dropdown, case/space-insensitive enrollment search, cross-tab `storage` updates, and official A4-printable CDGI marksheet (`Print / Save PDF`).
- **Faculty Panel (`faculty-login.html` → `faculty.html`)**: Password `admin123` (`sessionStorage`), exam creation with Evaluation System selector and duplicate-name check, offline Excel (`.xlsx`/`.xls`/`.csv`) template & dynamic 17-student sample generator, row-numbered validation & preview table, manual add/edit/delete, and Excel results export.
- **Live C++17 WebAssembly Engine (`cpp/grade_engine.cpp` → `js/grade_engine.wasm`)**: Compiled to WebAssembly (2.5 KB) with two derived classes (`MarksEvaluator` and `CreditCGPAEvaluator`) inheriting from abstract base class `Evaluator` — demonstrating true runtime polymorphism live inside the browser.

---

## OOPM Concepts Used

| Concept | C++ (`cpp/grade_engine.cpp`) | JavaScript (`js/models.js`) |
| :--- | :--- | :--- |
| **Abstraction** | Abstract base class `Evaluator` with pure virtual functions (`= 0`) | Abstract-style `Person` (`new.target` guard) + `Result` methods |
| **Encapsulation** | `private:` marks/credits arrays + validated `addSubject()` | Private `#name`, `#enrollment`, `#marks` with getters/setters |
| **Constructor** | `MarksEvaluator(...)` & `CreditCGPAEvaluator(...)` | `Person`, `Student`, `Exam`, `Result` constructors |
| **Inheritance** | Both `MarksEvaluator` & `CreditCGPAEvaluator` inherit from `Evaluator` | `class Student extends Person` |
| **Polymorphism** | Base pointer `const Evaluator*` dispatches to either derived class at runtime | Overridden `Student.prototype.describe()` |
| **Static Member** | `Evaluator::evaluationCount` (live counter across both modes) | `Student.count` & `ResultStore` static persistence |

---

## Project Structure

```text
Campus Result/
├── index.html                 # Student portal & dual-mode A4-printable marksheet
├── faculty-login.html         # Admin / faculty login (password: admin123)
├── faculty.html               # Faculty dashboard (Exams, Excel Upload, Results)
├── css/style.css              # Responsive UI & A4 @media print styles
├── js/
│   ├── wasm_bridge.js         # Loads dual-mode C++17 WebAssembly engine
│   ├── grade_engine.wasm      # Compiled C++17 WebAssembly binary (2.5 KB)
│   ├── models.js              # ES6 OOP classes & localStorage store
│   ├── student.js             # Public portal dual-mode marksheet renderer
│   ├── faculty.js             # Faculty dashboard & SheetJS Excel workflow
│   └── xlsx.full.min.js       # Offline SheetJS library
├── cpp/
│   ├── grade_engine.cpp       # Live C++17 dual-mode OOPM WebAssembly engine
│   └── main.cpp               # Optional standalone C++ console demo
├── images/                    # CDGI logos, accreditation badges & campus photo
├── sample/sample_results.xlsx # Sample Excel workbook
└── PPt/                       # Project presentation
```

---

## Quick Usage

1. Open `index.html` (or visit the [Live Website](https://thekuldeep24.github.io/campusresult/index.html)).
2. Click **Admin** in the bottom-right footer (password: `admin123`).
3. Create a **Marks-Based (Mid-Sem)** or **RGPV Grading (Semester)** exam, download its `.xlsx` template or 17-student sample, upload and **Confirm Upload**.
4. Return to `index.html`, search any enrollment (e.g. `0832CS251149` or `0832CS251156`), and click **Print / Save PDF**.

---

## Team Members *(in Enrollment Order)*

| Name | Role | GitHub |
| :--- | :--- | :--- |
| **KRISHNA DUBEY** | Frontend, Faculty Dashboard & UI/UX Styling (CSS) | [@krishnadubey91-dot](https://github.com/krishnadubey91-dot) |
| **KRISHNA KUMAWAT** | Core C++17 OOPM Concepts & Grading Logic | [@krishna3043](https://github.com/krishna3043) |
| **KULDEEP** | Architecture Design, Project Direction & GitHub Pages Deployment | [@thekuldeep24](https://github.com/thekuldeep24) |
| **KUNAL YADAV** | Presentation Design (PPT), Visual Assets & Demo Flow | [Add GitHub Profile](https://github.com/kunal-yadav) |
| **MOJAMMIL KHAN** | Testing, Sample Dataset & Documentation | [Add GitHub Profile](https://github.com/mojammil-khan) |
