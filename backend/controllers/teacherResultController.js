const MCQAttempt = require("../models/MCQAttempt");
const Submission = require("../models/Submission");
const Question = require("../models/Question");

// Get combined results for all students and all examinations
const getAllStudentResults = async (req, res) => {
    try {
        // Retrieve all MCQ attempts and CQ submissions.
        const attempts = await MCQAttempt.find()
            .populate("student", "name studentId email")
            .populate("exam", "title totalMarks passingMarks")
            .sort({ submittedAt: -1, startedAt: -1 });

        const submissions = await Submission.find()
            .populate("student", "name studentId email")
            .populate("exam", "title totalMarks passingMarks")
            .sort({ submittedAt: -1 });

        // Combine MCQ attempts and CQ submissions by student and exam.
        const recordsByKey = new Map();

        const getRecord = (student, exam) => {
            if (!student || !exam) {
                return null;
            }

            const studentId = student._id.toString();
            const examId = exam._id.toString();
            const key = `${studentId}_${examId}`;

            if (!recordsByKey.has(key)) {
                recordsByKey.set(key, {
                    student,
                    exam,
                    attempt: null,
                    submission: null,
                    studentId,
                    examId,
                });
            }

            return recordsByKey.get(key);
        };

        attempts.forEach((attempt) => {
            const record = getRecord(attempt.student, attempt.exam);

            if (record) {
                record.attempt = attempt;
            }
        });

        submissions.forEach((submission) => {
            const record = getRecord(
                submission.student,
                submission.exam
            );

            if (record) {
                record.submission = submission;
            }
        });

        if (recordsByKey.size === 0) {
            return res.status(200).json({
                success: true,
                count: 0,
                results: [],
            });
        }

        // Get question totals for every examination represented.
        const examIds = [
            ...new Set(
                Array.from(recordsByKey.values()).map(
                    (record) => record.examId
                )
            ),
        ];

        const questions = await Question.find({
            exam: { $in: examIds },
        }).select("exam questionType marks");

        const questionTotals = new Map();

        questions.forEach((question) => {
            const examId = question.exam.toString();

            if (!questionTotals.has(examId)) {
                questionTotals.set(examId, {
                    mcqMarks: 0,
                    cqMarks: 0,
                    mcqCount: 0,
                    cqCount: 0,
                });
            }

            const totals = questionTotals.get(examId);

            if (question.questionType === "mcq") {
                totals.mcqMarks += question.marks;
                totals.mcqCount++;
            } else if (question.questionType === "cq") {
                totals.cqMarks += question.marks;
                totals.cqCount++;
            }
        });

        // Calculate each student's combined examination result.
        const results = Array.from(recordsByKey.values()).map(
            (record) => {
                const {
                    student,
                    exam,
                    attempt,
                    submission,
                    examId,
                } = record;

                const totals = questionTotals.get(examId) || {
                    mcqMarks: 0,
                    cqMarks: 0,
                    mcqCount: 0,
                    cqCount: 0,
                };

                const mcqRequired = totals.mcqCount > 0;
                const cqRequired = totals.cqCount > 0;

                const mcqCompleted =
                    !mcqRequired ||
                    (
                        attempt &&
                        ["submitted", "auto-submitted"].includes(
                            attempt.status
                        )
                    );

                const cqCompleted =
                    !cqRequired ||
                    (
                        submission &&
                        submission.status === "graded"
                    );

                const mcqMarksObtained =
                    attempt &&
                        ["submitted", "auto-submitted"].includes(
                            attempt.status
                        )
                        ? attempt.marksObtained
                        : null;

                const cqMarksObtained =
                    submission && submission.status === "graded"
                        ? submission.marksAwarded
                        : null;

                const allComponentsCompleted =
                    mcqCompleted && cqCompleted;

                const totalMarksObtained =
                    allComponentsCompleted
                        ? Number(
                            (
                                (mcqMarksObtained ?? 0) +
                                (cqMarksObtained ?? 0)
                            ).toFixed(2)
                        )
                        : null;

                let mcqStatus = "not-required";

                if (mcqRequired) {
                    if (!attempt) {
                        mcqStatus = "not-started";
                    } else if (attempt.status === "in-progress") {
                        mcqStatus = "in-progress";
                    } else {
                        mcqStatus = "completed";
                    }
                }

                let cqStatus = "not-required";

                if (cqRequired) {
                    if (!submission) {
                        cqStatus = "not-submitted";
                    } else if (submission.status === "submitted") {
                        cqStatus = "awaiting-grading";
                    } else {
                        cqStatus = "graded";
                    }
                }

                let resultStatus = "pending";

                if (allComponentsCompleted) {
                    resultStatus =
                        totalMarksObtained >= exam.passingMarks
                            ? "passed"
                            : "failed";
                }

                const activityDates = [
                    attempt?.startedAt,
                    attempt?.submittedAt,
                    submission?.submittedAt,
                    submission?.gradedAt,
                ]
                    .filter(Boolean)
                    .map((date) => new Date(date).getTime());

                const lastActivityAt =
                    activityDates.length > 0
                        ? new Date(Math.max(...activityDates))
                        : null;

                const mcqTotalPossibleMarks = attempt
                    ? attempt.answers.reduce(
                        (total, answer) =>
                            total +
                            (answer.questionSnapshot?.marks || 0),
                        0
                    )
                    : totals.mcqMarks;

                return {
                    student: {
                        id: student._id,
                        name: student.name,
                        studentId: student.studentId || "N/A",
                        email: student.email,
                    },

                    exam: {
                        id: exam._id,
                        title: exam.title,
                        totalMarks: exam.totalMarks,
                        passingMarks: exam.passingMarks,
                    },

                    mcqMarksObtained,
                    mcqTotalPossibleMarks,

                    cqMarksObtained,
                    cqTotalPossibleMarks: totals.cqMarks,

                    totalMarksObtained,

                    percentage:
                        allComponentsCompleted &&
                            exam.totalMarks > 0
                            ? Number(
                                (
                                    (totalMarksObtained /
                                        exam.totalMarks) *
                                    100
                                ).toFixed(2)
                            )
                            : null,

                    mcqStatus,
                    cqStatus,
                    status: resultStatus,

                    mcqSubmittedAt: attempt?.submittedAt || null,
                    cqSubmittedAt: submission?.submittedAt || null,
                    cqGradedAt: submission?.gradedAt || null,
                    lastActivityAt,
                };
            }
        );

        // Show the most recently active records first.
        results.sort((a, b) => {
            return (
                new Date(b.lastActivityAt || 0) -
                new Date(a.lastActivityAt || 0)
            );
        });

        return res.status(200).json({
            success: true,
            count: results.length,
            results,
        });
    } catch (error) {
        console.error("Get all student results error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve student results.",
        });
    }
};

module.exports = {
    getAllStudentResults,
};