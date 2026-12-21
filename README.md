# CDGI Result Portal

**Live Website:** [https://thekuldeep24.github.io/campusresult/index.html](https://thekuldeep24.github.io/campusresult/index.html)

A frontend-only Student Result Management System built for **Chameli Devi Group of Institutions (CDGI), Indore** as an **OOPM (Object-Oriented Programming & Methodology)** project. Runs offline by opening `index.html` or live on GitHub Pages with a compiled **C++17 WebAssembly** grading engine.

---

## Key Features

- **Student Portal (`index.html`)**: Exam dropdown, case/space-insensitive enrollment search, live cross-tab updates, and an official CDGI A4-printable marksheet (`Print / Save PDF`).
- **Faculty Panel (`faculty-login.html` → `faculty.html`)**: Protected with password `admin123` (`sessionStorage`), exam creation with max/pass marks and duplicate-name check, offline Excel (`.xlsx`/`.xls`/`.csv`) template download, row-numbered validation & preview table, manual add/edit/delete, Excel results export, and JSON backup import/export.
- **Live C++17 Engine (`cpp/grade_engine.cpp` → `js/grade_engine.wasm`)**: Compiled to WebAssembly (1.7 KB) and invoked by `js/wasm_bridge.js` to calculate every student's Total, Percentage, Pass/Fail, Grade (`A+`–`F`), and Division inside the browser.

---

## OOPM Concepts Used

| Concept | C++ (`cpp/grade_engine.cpp`) | JavaScript (`js/models.js`) |
| :--- | :--- | :--- |
| **Abstraction** | Abstract base class `Evaluator` with pure virtual functions (`= 0`) | Abstract-style `Person` (`new.target` guard) + `Result` methods |
| **Encapsulation** | `private:` marks arrays + validated `addSubject()` | Private `#name`, `#enrollment`, `#marks` with getters/setters |
| **Constructor** | `MarksheetEvaluator(inputs, count)` | `Person`, `Student`, `Exam`, `Result` constructors |
| **Inheritance** | `class MarksheetEvaluator : public Evaluator` | `class Student extends Person` |
| **Polymorphism** | Runtime virtual dispatch via `const Evaluator*` | Overridden `Student.prototype.describe()` |
| **Static Member** | `static int evaluationCount` (live evaluation counter) | `Student.count` & `ResultStore` static methods |

---

## Project Structure

```text
Campus Result/
├── index.html                 # Student portal & A4-printable CDGI marksheet
├── faculty-login.html         # Admin / faculty login (password: admin123)
├── faculty.html               # Faculty dashboard (Exams, Excel Upload, Results)
├── css/style.css              # Responsive UI & A4 @media print styles
├── js/
│   ├── wasm_bridge.js         # Loads compiled C++17 WebAssembly grading engine
│   ├── grade_engine.wasm      # Compiled C++17 WebAssembly binary (1.7 KB)
│   ├── models.js              # ES6 OOP classes & localStorage store
│   ├── student.js             # Public portal logic
│   ├── faculty.js             # Faculty dashboard & SheetJS Excel logic
│   └── xlsx.full.min.js       # Offline SheetJS library
├── cpp/
│   ├── grade_engine.cpp       # Live C++17 OOPM WebAssembly engine source
│   └── main.cpp               # Optional standalone C++ console demo
├── images/                    # CDGI logos, accreditation badges & campus photo
├── sample/sample_results.xlsx # 17-student sample Excel sheet
└── PPt/                       # Project presentation
```

---

## Quick Usage

1. Open `index.html` (or visit the [Live Website](https://thekuldeep24.github.io/campusresult/index.html)).
2. Click **Admin** in the bottom-right footer (password: `admin123`).
3. Create an exam (or click **Fill Sample Exam**), download the `.xlsx` template or 17-student sample, upload and **Confirm Upload**.
4. Return to `index.html`, search any enrollment (e.g. `0832CS251156`), and click **Print / Save PDF**.

---

## Team Members

| Name | Role | GitHub |
| :--- | :--- | :--- |
| **KULDEEP** | Architecture Design, Project Direction & GitHub Pages Deployment | [@thekuldeep24](https://github.com/thekuldeep24) |
| **KRISHNA KUMAWAT** | Core C++17 OOPM Concepts & Grading Logic | [Add GitHub Profile](https://github.com/krishna-kumawat) |
| **KRISHNA DUBEY** | Frontend, Faculty Dashboard & UI/UX Styling (CSS) | [Add GitHub Profile](https://github.com/krishna-dubey) |
| **KUNAL YADAV** | Presentation Design (PPT), Visual Assets & Demo Flow | [Add GitHub Profile](https://github.com/kunal-yadav) |
| **MOJAMMIL KHAN** | Testing, Sample Dataset & Documentation | [Add GitHub Profile](https://github.com/mojammil-khan) |
