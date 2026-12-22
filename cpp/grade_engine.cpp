/**
 * ============================================================================
 * CDGI Result Portal - Dual-Mode C++17 WebAssembly Engine (cpp/grade_engine.cpp)
 * ============================================================================
 * Supports BOTH CDGI / RGPV Examination Modes via TRUE Runtime Polymorphism:
 *   Mode 0: Marks-Based (Mid-Semester Test, e.g. out of 20)  -> MarksEvaluator
 *   Mode 1: Credit & Grade-Based (RGPV Semester SGPA / CGPA) -> CreditCGPAEvaluator
 *
 * Official RGPV Grade Point Scale (verified against RGPV Statement of Marks):
 *   A+ = 10 | A = 9 | B+ = 8 | B = 7 | C+ = 6 | C = 5 | D = 4 | F = 0
 *   SGPA = Sum(Credit_i * GradePoint_i) / Sum(TotalCredit_i)
 *
 * OOPM Concepts Demonstrated Live in Browser Execution:
 *   1. Abstraction   -> Abstract base class `Evaluator` with pure virtual methods (= 0)
 *   2. Encapsulation -> Private arrays & counters accessed via validated methods
 *   3. Constructor   -> Initializes MarksEvaluator / CreditCGPAEvaluator objects
 *   4. Inheritance   -> TWO derived classes inherit from `Evaluator`
 *   5. Polymorphism  -> Base pointer `const Evaluator*` dispatches to either derived class at runtime!
 *   6. Static Member -> `Evaluator::evaluationCount` tracks total evaluations across both modes
 * ============================================================================
 */

extern "C" void __cxa_pure_virtual() {}

namespace {

constexpr int MAX_SUBJECTS = 20;

struct SubjectEntry {
    double value;      // Mode 0: obtained marks | Mode 1: RGPV grade point (0, 4..10)
    double weight;     // Mode 0: max marks      | Mode 1: total credit
    double threshold;  // Mode 0: pass marks     | Mode 1: minimum passing grade point (4)
};

double roundTwo(double val) {
    if (val >= 0.0) {
        return static_cast<double>(static_cast<long long>(val * 100.0 + 0.5)) / 100.0;
    }
    return static_cast<double>(static_cast<long long>(val * 100.0 - 0.5)) / 100.0;
}

/* ============================================================================
 * 1. ABSTRACT BASE CLASS: Evaluator (Abstraction + Static Counter)
 * ============================================================================ */
class Evaluator {
protected:
    static int evaluationCount;

public:
    virtual double getPrimarySum() const = 0;     // Mode 0: Total Marks | Mode 1: Earned Credits
    virtual double getMaxSum() const = 0;         // Mode 0: Max Total   | Mode 1: Total Credits
    virtual double getPrimaryScore() const = 0;   // Mode 0: Percentage  | Mode 1: SGPA (0.00-10.00)
    virtual int isPassed() const = 0;             // 1 = PASS, 0 = FAIL
    virtual int getDivisionCode() const = 0;      // 4=Distinction, 3=First, 2=Second, 1=Pass, 0=Fail

    static int getEvaluationCount() {
        return evaluationCount;
    }
};

int Evaluator::evaluationCount = 0;

/* ============================================================================
 * 2A. DERIVED CLASS 1: MarksEvaluator (Mid-Semester Marks-Based Exams)
 * ============================================================================ */
class MarksEvaluator : public Evaluator {
private:
    double obtained[MAX_SUBJECTS];
    double maxMarks[MAX_SUBJECTS];
    double passMarks[MAX_SUBJECTS];
    int count;

public:
    MarksEvaluator(const SubjectEntry* entries, int n) : count(0) {
        int limit = n > MAX_SUBJECTS ? MAX_SUBJECTS : n;
        for (int i = 0; i < limit; i++) {
            addSubject(entries[i].value, entries[i].weight, entries[i].threshold);
        }
        evaluationCount++;
    }

    int addSubject(double obt, double maxVal, double passVal) {
        if (count >= MAX_SUBJECTS) return 0;
        if (obt < 0.0 || maxVal <= 0.0 || obt > maxVal) return 0;
        obtained[count] = obt;
        maxMarks[count] = maxVal;
        passMarks[count] = passVal;
        count++;
        return 1;
    }

    double getPrimarySum() const override {
        double sum = 0.0;
        for (int i = 0; i < count; i++) sum += obtained[i];
        return roundTwo(sum);
    }

    double getMaxSum() const override {
        double sum = 0.0;
        for (int i = 0; i < count; i++) sum += maxMarks[i];
        return roundTwo(sum);
    }

    // Percentage for Marks-Based Mid-Semester Tests
    double getPrimaryScore() const override {
        double maxTotal = getMaxSum();
        if (maxTotal <= 0.0) return 0.0;
        return roundTwo((getPrimarySum() / maxTotal) * 100.0);
    }

    int isPassed() const override {
        if (count <= 0) return 0;
        for (int i = 0; i < count; i++) {
            if (obtained[i] < passMarks[i]) return 0;
        }
        return 1;
    }

    int getDivisionCode() const override {
        if (!isPassed()) return 0;
        double pct = getPrimaryScore();
        if (pct >= 75.0) return 4;
        if (pct >= 60.0) return 3;
        if (pct >= 45.0) return 2;
        return 1;
    }
};

/* ============================================================================
 * 2B. DERIVED CLASS 2: CreditCGPAEvaluator (RGPV Semester Credit & Grade System)
 * ============================================================================ */
class CreditCGPAEvaluator : public Evaluator {
private:
    double gradePoints[MAX_SUBJECTS]; // 10=A+, 9=A, 8=B+, 7=B, 6=C+, 5=C, 4=D, 0=F
    double credits[MAX_SUBJECTS];
    int count;

public:
    CreditCGPAEvaluator(const SubjectEntry* entries, int n) : count(0) {
        int limit = n > MAX_SUBJECTS ? MAX_SUBJECTS : n;
        for (int i = 0; i < limit; i++) {
            addSubject(entries[i].value, entries[i].weight);
        }
        evaluationCount++;
    }

    int addSubject(double gp, double credit) {
        if (count >= MAX_SUBJECTS) return 0;
        if (gp < 0.0 || gp > 10.0 || credit <= 0.0) return 0;
        gradePoints[count] = gp;
        credits[count] = credit;
        count++;
        return 1;
    }

    // Earned Credits (0 for failed subjects with GP == 0)
    double getPrimarySum() const override {
        double earned = 0.0;
        for (int i = 0; i < count; i++) {
            if (gradePoints[i] >= 4.0) earned += credits[i];
        }
        return roundTwo(earned);
    }

    // Total Credits
    double getMaxSum() const override {
        double total = 0.0;
        for (int i = 0; i < count; i++) total += credits[i];
        return roundTwo(total);
    }

    // RGPV Credit-Weighted SGPA = Sum(Credit_i * GradePoint_i) / Sum(TotalCredit_i)
    double getPrimaryScore() const override {
        double totalCredits = getMaxSum();
        if (totalCredits <= 0.0) return 0.0;
        double weightedSum = 0.0;
        for (int i = 0; i < count; i++) {
            weightedSum += credits[i] * gradePoints[i];
        }
        return roundTwo(weightedSum / totalCredits);
    }

    // Passes when every subject has a passing grade (GP >= 4, i.e., not 'F')
    int isPassed() const override {
        if (count <= 0) return 0;
        for (int i = 0; i < count; i++) {
            if (gradePoints[i] < 4.0) return 0;
        }
        return 1;
    }

    int getDivisionCode() const override {
        if (!isPassed()) return 0;
        double sgpa = getPrimaryScore();
        if (sgpa >= 7.5) return 4;
        if (sgpa >= 6.5) return 3;
        if (sgpa >= 5.0) return 2;
        return 1;
    }
};

// Module buffer & cached output
SubjectEntry gInputs[MAX_SUBJECTS];
int gInputCount = 0;

double gLastPrimarySum = 0.0;
double gLastMaxSum = 0.0;
double gLastPrimaryScore = 0.0;
int gLastPassed = 0;
int gLastDivisionCode = 0;

void runPolymorphicEvaluation(const Evaluator* eval) {
    // TRUE Runtime Polymorphism: single base pointer dispatches to MarksEvaluator OR CreditCGPAEvaluator
    gLastPrimarySum = eval->getPrimarySum();
    gLastMaxSum = eval->getMaxSum();
    gLastPrimaryScore = eval->getPrimaryScore();
    gLastPassed = eval->isPassed();
    gLastDivisionCode = eval->getDivisionCode();
}

} // namespace

/* ============================================================================
 * Exported C ABI Functions Called Directly by JavaScript via WebAssembly
 * ============================================================================ */
extern "C" {

void resetSubjects() {
    gInputCount = 0;
}

int addSubjectEntry(double value, double weight, double threshold) {
    if (gInputCount >= MAX_SUBJECTS) return 0;
    gInputs[gInputCount].value = value;
    gInputs[gInputCount].weight = weight;
    gInputs[gInputCount].threshold = threshold;
    gInputCount++;
    return 1;
}

// mode = 0 -> MarksEvaluator (Mid-Sem Marks-Based)
// mode = 1 -> CreditCGPAEvaluator (RGPV Semester Credit/SGPA/CGPA)
void evaluateMarksheet(int mode) {
    if (mode == 1) {
        CreditCGPAEvaluator cgpaSheet(gInputs, gInputCount);
        runPolymorphicEvaluation(&cgpaSheet);
    } else {
        MarksEvaluator marksSheet(gInputs, gInputCount);
        runPolymorphicEvaluation(&marksSheet);
    }
}

double getPrimarySum() { return gLastPrimarySum; }
double getMaxSum() { return gLastMaxSum; }
double getPrimaryScore() { return gLastPrimaryScore; }
int getIsPassed() { return gLastPassed; }
int getDivisionCode() { return gLastDivisionCode; }
int getEvaluationCount() { return Evaluator::getEvaluationCount(); }

}
