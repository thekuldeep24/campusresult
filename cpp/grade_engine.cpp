/**
 * ============================================================================
 * CDGI Result Portal - Live C++ WebAssembly Grading Engine (cpp/grade_engine.cpp)
 * ============================================================================
 * This C++17 file is compiled directly into WebAssembly (js/grade_engine.wasm)
 * and runs LIVE inside the browser to compute every student's marksheet:
 *   - Total Marks, Max Total, Percentage, Pass/Fail, Letter Grade, Division
 *
 * Compile command (Clang + LLD -> WebAssembly):
 *   clang++ --target=wasm32 -std=c++17 -O2 -nostdlib -fno-exceptions -fno-rtti ^
 *     "-Wl,--no-entry" "-Wl,--export=resetSubjects" "-Wl,--export=addSubjectMark" ^
 *     "-Wl,--export=evaluateMarksheet" "-Wl,--export=getTotal" "-Wl,--export=getMaxTotal" ^
 *     "-Wl,--export=getPercentage" "-Wl,--export=getIsPassed" "-Wl,--export=getGradeCode" ^
 *     "-Wl,--export=getDivisionCode" "-Wl,--export=getEvaluationCount" ^
 *     cpp/grade_engine.cpp -o js/grade_engine.wasm
 *
 * OOPM Concepts Demonstrated Live in Browser Execution:
 *   1. Abstraction   -> Abstract base class `Evaluator` with pure virtual methods
 *   2. Encapsulation -> Private subject arrays & count accessed via validated methods
 *   3. Constructor   -> Initializes MarksheetEvaluator cleanly for every marksheet
 *   4. Inheritance   -> `MarksheetEvaluator` publicly inherits from `Evaluator`
 *   5. Polymorphism  -> Virtual dispatch via base class pointer (`const Evaluator*`)
 *   6. Static Member -> `MarksheetEvaluator::evaluationCount` tracks live evaluations
 * ============================================================================
 */

// Required stub for pure virtual calls in freestanding (-nostdlib) WebAssembly builds
extern "C" void __cxa_pure_virtual() {}

namespace {

constexpr int MAX_SUBJECTS = 20;

struct SubjectInput {
    double obtained;
    double maxMarks;
    double passMarks;
};

double roundTwo(double value) {
    if (value >= 0.0) {
        return static_cast<double>(static_cast<long long>(value * 100.0 + 0.5)) / 100.0;
    }
    return static_cast<double>(static_cast<long long>(value * 100.0 - 0.5)) / 100.0;
}

/* ============================================================================
 * 1. ABSTRACT BASE CLASS: Evaluator (Abstraction)
 * ============================================================================ */
class Evaluator {
public:
    virtual double calculateTotal() const = 0;
    virtual double calculateMaxTotal() const = 0;
    virtual double calculatePercentage() const = 0;
    virtual int isPassed() const = 0;
    virtual int getGradeCode() const = 0;
    virtual int getDivisionCode() const = 0;
};

/* ============================================================================
 * 2. DERIVED CLASS: MarksheetEvaluator (Inheritance, Encapsulation, Polymorphism, Static)
 * ============================================================================ */
class MarksheetEvaluator : public Evaluator {
private:
    // Encapsulated private data
    double obtainedMarks[MAX_SUBJECTS];
    double maxMarks[MAX_SUBJECTS];
    double passMarks[MAX_SUBJECTS];
    int subjectCount;

    // Static member shared across all evaluations in the C++ WASM module
    static int evaluationCount;

public:
    // Constructor initializes object state and vtable cleanly
    MarksheetEvaluator(const SubjectInput* inputs, int count) : subjectCount(0) {
        int limit = count > MAX_SUBJECTS ? MAX_SUBJECTS : count;
        for (int i = 0; i < limit; i++) {
            addSubject(inputs[i].obtained, inputs[i].maxMarks, inputs[i].passMarks);
        }
        evaluationCount++;
    }

    // Encapsulated validated setter
    int addSubject(double obtained, double maxVal, double passVal) {
        if (subjectCount >= MAX_SUBJECTS) return 0;
        if (obtained < 0.0 || maxVal <= 0.0 || obtained > maxVal) return 0;
        obtainedMarks[subjectCount] = obtained;
        maxMarks[subjectCount] = maxVal;
        passMarks[subjectCount] = passVal;
        subjectCount++;
        return 1;
    }

    // Overridden polymorphic calculation methods
    double calculateTotal() const override {
        double sum = 0.0;
        for (int i = 0; i < subjectCount; i++) {
            sum += obtainedMarks[i];
        }
        return roundTwo(sum);
    }

    double calculateMaxTotal() const override {
        double sum = 0.0;
        for (int i = 0; i < subjectCount; i++) {
            sum += maxMarks[i];
        }
        return roundTwo(sum);
    }

    double calculatePercentage() const override {
        double maxTotal = calculateMaxTotal();
        if (maxTotal <= 0.0) return 0.0;
        return roundTwo((calculateTotal() / maxTotal) * 100.0);
    }

    // Student passes only when every subject meets its configured passMarks
    int isPassed() const override {
        if (subjectCount <= 0) return 0;
        for (int i = 0; i < subjectCount; i++) {
            if (obtainedMarks[i] < passMarks[i]) {
                return 0;
            }
        }
        return 1;
    }

    // Grade codes: 6=A+, 5=A, 4=B+, 3=B, 2=C, 1=D, 0=F
    int getGradeCode() const override {
        if (!isPassed()) return 0;
        double pct = calculatePercentage();
        if (pct >= 90.0) return 6;
        if (pct >= 80.0) return 5;
        if (pct >= 70.0) return 4;
        if (pct >= 60.0) return 3;
        if (pct >= 50.0) return 2;
        return 1;
    }

    // Division codes: 4=Distinction, 3=First Div, 2=Second Div, 1=Pass, 0=Fail
    int getDivisionCode() const override {
        if (!isPassed()) return 0;
        double pct = calculatePercentage();
        if (pct >= 75.0) return 4;
        if (pct >= 60.0) return 3;
        if (pct >= 45.0) return 2;
        return 1;
    }

    static int getEvaluationCount() {
        return evaluationCount;
    }
};

int MarksheetEvaluator::evaluationCount = 0;

// Plain POD buffer for passing subject marks from JS into C++ WASM
SubjectInput gInputs[MAX_SUBJECTS];
int gInputCount = 0;

double gLastTotal = 0.0;
double gLastMaxTotal = 0.0;
double gLastPercentage = 0.0;
int gLastPassed = 0;
int gLastGradeCode = 0;
int gLastDivisionCode = 0;

} // namespace

/* ============================================================================
 * Exported C ABI Functions Called Directly by JavaScript via WebAssembly
 * ============================================================================ */
extern "C" {

void resetSubjects() {
    gInputCount = 0;
}

int addSubjectMark(double obtained, double maxMarks, double passMarks) {
    if (gInputCount >= MAX_SUBJECTS) return 0;
    gInputs[gInputCount].obtained = obtained;
    gInputs[gInputCount].maxMarks = maxMarks;
    gInputs[gInputCount].passMarks = passMarks;
    gInputCount++;
    return 1;
}

void evaluateMarksheet() {
    // Instantiate C++ derived class on stack & dispatch via base class pointer (Polymorphism)
    MarksheetEvaluator sheet(gInputs, gInputCount);
    const Evaluator* eval = &sheet;

    gLastTotal = eval->calculateTotal();
    gLastMaxTotal = eval->calculateMaxTotal();
    gLastPercentage = eval->calculatePercentage();
    gLastPassed = eval->isPassed();
    gLastGradeCode = eval->getGradeCode();
    gLastDivisionCode = eval->getDivisionCode();
}

double getTotal() { return gLastTotal; }
double getMaxTotal() { return gLastMaxTotal; }
double getPercentage() { return gLastPercentage; }
int getIsPassed() { return gLastPassed; }
int getGradeCode() { return gLastGradeCode; }
int getDivisionCode() { return gLastDivisionCode; }
int getEvaluationCount() { return MarksheetEvaluator::getEvaluationCount(); }

}
