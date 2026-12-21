/**
 * ============================================================================
 * CDGI Result Portal - Live C++ WebAssembly CGPA Engine (cpp/grade_engine.cpp)
 * ============================================================================
 * Compiled directly into WebAssembly (js/grade_engine.wasm) and runs LIVE
 * inside the browser to compute every student's marksheet on a 10-point CGPA scale:
 *   - Total Marks, Max Total, CGPA (0.00 - 10.00), Pass/Fail, Grade, Division
 *
 * RGPV / AICTE 10-Point Subject Grade Point Scale:
 *   Obtained < Pass Marks -> 0 (F)
 *   >= 90% -> 10 (A+)  |  >= 80% -> 9 (A)   |  >= 70% -> 8 (B+)
 *   >= 60% ->  7 (B)   |  >= 50% -> 6 (C+)  |  >= 40% -> 5 (C)  |  Pass -> 4 (D)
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
    virtual double calculateCGPA() const = 0;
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

    // Encapsulated helper: converts a single subject score to 10-point Grade Point
    static int subjectGradePoint(double obtained, double maxVal, double passVal) {
        if (maxVal <= 0.0 || obtained < passVal) return 0;
        double pct = (obtained / maxVal) * 100.0;
        if (pct >= 90.0) return 10;
        if (pct >= 80.0) return 9;
        if (pct >= 70.0) return 8;
        if (pct >= 60.0) return 7;
        if (pct >= 50.0) return 6;
        if (pct >= 40.0) return 5;
        return 4;
    }

public:
    // Constructor initializes object state, vtable, and increments static counter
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

    // Computes 10-point CGPA as average of subject grade points (0.00 to 10.00)
    double calculateCGPA() const override {
        if (subjectCount <= 0) return 0.0;
        double gpSum = 0.0;
        for (int i = 0; i < subjectCount; i++) {
            gpSum += static_cast<double>(
                subjectGradePoint(obtainedMarks[i], maxMarks[i], passMarks[i])
            );
        }
        return roundTwo(gpSum / static_cast<double>(subjectCount));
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

    // Grade codes based on 10-point CGPA: 6=A+, 5=A, 4=B+, 3=B, 2=C+, 1=C, 0=F
    int getGradeCode() const override {
        if (!isPassed()) return 0;
        double cgpa = calculateCGPA();
        if (cgpa >= 9.0) return 6;
        if (cgpa >= 8.0) return 5;
        if (cgpa >= 7.0) return 4;
        if (cgpa >= 6.0) return 3;
        if (cgpa >= 5.0) return 2;
        return 1;
    }

    // Division codes based on CGPA: 4=Distinction, 3=First Div, 2=Second Div, 1=Pass, 0=Fail
    int getDivisionCode() const override {
        if (!isPassed()) return 0;
        double cgpa = calculateCGPA();
        if (cgpa >= 7.5) return 4;
        if (cgpa >= 6.5) return 3;
        if (cgpa >= 5.0) return 2;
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
double gLastCGPA = 0.0;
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
    gLastCGPA = eval->calculateCGPA();
    gLastPassed = eval->isPassed();
    gLastGradeCode = eval->getGradeCode();
    gLastDivisionCode = eval->getDivisionCode();
}

double getTotal() { return gLastTotal; }
double getMaxTotal() { return gLastMaxTotal; }
double getCGPA() { return gLastCGPA; }
int getIsPassed() { return gLastPassed; }
int getGradeCode() { return gLastGradeCode; }
int getDivisionCode() { return gLastDivisionCode; }
int getEvaluationCount() { return MarksheetEvaluator::getEvaluationCount(); }

}
