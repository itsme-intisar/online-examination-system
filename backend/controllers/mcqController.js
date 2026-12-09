
const mongoose = require("mongoose");

const Exam = require("../models/Exam");
const Question = require("../models/Question");
const MCQAttempt = require("../models/MCQAttempt");
const Submission = require("../models/Submission");

// Evaluate an attempt using its saved question snapshots
const finalizeMCQAttempt = async (attempt, forceAutoSubmit = false) => {
    if (attempt.status !== "in-progress") {
        return attempt;
    }

    let correctAnswers = 0;
    let incorrectAnswers = 0;
    let unansweredQuestions = 0;
    let marksObtained = 0;

    for (const answer of attempt.answers) {
        const question = answer.questionSnapshot;

        if (!question) {
            throw new Error(
                "Question snapshot is missing. Cannot safely evaluate this attempt."
            );
        }

        if (!answer.selectedAnswer) {
            unansweredQuestions++;
            continue;
        }

        if (answer.selectedAnswer === question.correctAnswer) {
            correctAnswers++;
            marksObtained += question.marks;
        } else {
            incorrectAnswers++;
            marksObtained -= question.negativeMarks;
        }
    }

    const isExpired = new Date() >= attempt.expiresAt;

    attempt.correctAnswers = correctAnswers;
    attempt.incorrectAnswers = incorrectAnswers;
    attempt.unansweredQuestions = unansweredQuestions;
    attempt.marksObtained = Number(marksObtained.toFixed(2));
    attempt.submittedAt = new Date();

    attempt.status =
        forceAutoSubmit || isExpired
            ? "auto-submitted"
            : "submitted";

    await attempt.save();

    return attempt;
};

// Automatically finalize all expired MCQ attempts
const autoSubmitExpiredAttempts = async () => {
    const expiredAttempts = await MCQAttempt.find({
        status: "in-progress",
        expiresAt: { $lte: new Date() },
    });

    for (const attempt of expiredAttempts) {
        try {
            await finalizeMCQAttempt(attempt, true);

            console.log(
                `Automatically submitted MCQ attempt: ${attempt._id}`
            );
        } catch (error) {
            console.error(
                `Failed to auto-submit attempt ${attempt._id}:`,
                error.message
            );
        }
    }
};

// Start an MCQ examination
const startMCQExam = async (req, res) => {
    try {
        const { examId } = req.params;
        const studentId = req.user.id;

        if (!mongoose.Types.ObjectId.isValid(examId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid exam ID.",
            });
        }

        const exam = await Exam.findById(examId);

        if (!exam || exam.status !== "published") {
            return res.status(404).json({
                success: false,
                message: "Published exam not found.",
            });
        }

        const now = new Date();

        if (now < exam.startTime || now > exam.endTime) {
            return res.status(403).json({
                success: false,
                message: "This exam is not currently available.",
            });
        }

        const existingAttempt = await MCQAttempt.findOne({
            exam: examId,
            student: studentId,
        });

        if (existingAttempt) {
            return res.status(409).json({
                success: false,
                message: "You have already started this exam.",
            });
        }

        const questions = await Question.find({
            exam: examId,
            questionType: "mcq",
        }).select("questionText options marks negativeMarks correctAnswer");

        if (questions.length === 0) {
            return res.status(400).json({
                success: false,
                message: "This exam has no MCQ questions.",
            });
        }

        const startedAt = new Date();

        const durationExpiry = new Date(
            startedAt.getTime() + exam.duration * 60 * 1000
        );

        const expiresAt = new Date(
            Math.min(durationExpiry.getTime(), exam.endTime.getTime())
        );

        const attempt = await MCQAttempt.create({
            exam: examId,
            student: studentId,
            startedAt,
            expiresAt,
            totalQuestions: questions.length,
            answers: questions.map((question) => ({
                question: question._id,
                questionSnapshot: {
                    questionText: question.questionText,
                    options: question.options,
                    marks: question.marks,
                    negativeMarks: question.negativeMarks,
                    correctAnswer: question.correctAnswer,
                },
                selectedAnswer: null,
            })),
        });

        return res.status(201).json({
            success: true,
            message: "MCQ examination started successfully.",
            attempt: {
                id: attempt._id,
                exam: exam.title,
                startedAt: attempt.startedAt,
                expiresAt: attempt.expiresAt,
                totalQuestions: attempt.totalQuestions,
                questions: attempt.answers.map((answer) => ({
                    id: answer.question,
                    questionText: answer.questionSnapshot.questionText,
                    options: answer.questionSnapshot.options,
                    marks: answer.questionSnapshot.marks,
                    negativeMarks: answer.questionSnapshot.negativeMarks,
                })),
            },
        });
    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "You have already started this exam.",
            });
        }

        console.error("Start MCQ exam error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to start MCQ examination.",
        });
    }
};

// Save or update selected answers
const saveMCQAnswers = async (req, res) => {
    try {
        const { attemptId } = req.params;
        const { answers } = req.body;
        const studentId = req.user.id;

        if (!mongoose.Types.ObjectId.isValid(attemptId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid attempt ID.",
            });
        }

        if (!Array.isArray(answers)) {
            return res.status(400).json({
                success: false,
                message: "Answers must be provided as an array.",
            });
        }

        const attempt = await MCQAttempt.findOne({
            _id: attemptId,
            student: studentId,
        });

        if (!attempt) {
            return res.status(404).json({
                success: false,
                message: "Examination attempt not found.",
            });
        }

        if (attempt.status !== "in-progress") {
            return res.status(400).json({
                success: false,
                message: "This examination has already ended.",
            });
        }

        if (new Date() >= attempt.expiresAt) {
            await finalizeMCQAttempt(attempt, true);

            return res.status(403).json({
                success: false,
                message: "Examination time expired. Your exam was automatically submitted.",
            });
        }

        for (const answer of answers) {
            if (
                !answer ||
                !mongoose.Types.ObjectId.isValid(answer.question) ||
                typeof answer.selectedAnswer !== "string"
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid answer information.",
                });
            }

            const savedAnswer = attempt.answers.find(
                (item) => item.question.toString() === answer.question
            );

            if (!savedAnswer) {
                return res.status(400).json({
                    success: false,
                    message: "One or more questions do not belong to this attempt.",
                });
            }

            if (
                !savedAnswer.questionSnapshot.options.includes(
                    answer.selectedAnswer
                )
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Selected option is not valid.",
                });
            }

            savedAnswer.selectedAnswer = answer.selectedAnswer;
        }

        await attempt.save();

        return res.status(200).json({
            success: true,
            message: "Answers saved successfully.",
        });
    } catch (error) {
        console.error("Save MCQ answers error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to save MCQ answers.",
        });
    }
};

// Submit and automatically evaluate an MCQ examination
const submitMCQExam = async (req, res) => {
    try {
        const { attemptId } = req.params;
        const studentId = req.user.id;

        if (!mongoose.Types.ObjectId.isValid(attemptId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid attempt ID.",
            });
        }

        const attempt = await MCQAttempt.findOne({
            _id: attemptId,
            student: studentId,
        });

        if (!attempt) {
            return res.status(404).json({
                success: false,
                message: "Examination attempt not found.",
            });
        }

        if (attempt.status !== "in-progress") {
            return res.status(400).json({
                success: false,
                message: "This examination has already been submitted.",
            });
        }

        await finalizeMCQAttempt(attempt);

        return res.status(200).json({
            success: true,
            message:
                attempt.status === "auto-submitted"
                    ? "Examination automatically submitted."
                    : "Examination submitted successfully.",
            result: {
                attemptId: attempt._id,
                totalQuestions: attempt.totalQuestions,
                correctAnswers: attempt.correctAnswers,
                incorrectAnswers: attempt.incorrectAnswers,
                unansweredQuestions: attempt.unansweredQuestions,
                marksObtained: attempt.marksObtained,
                status: attempt.status,
                submittedAt: attempt.submittedAt,
            },
        });
    } catch (error) {
        console.error("Submit MCQ exam error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to submit MCQ examination.",
        });
    }
};

// View a student's MCQ examination result
const getMCQResult = async (req, res) => {
    try {
        const { attemptId } = req.params;
        const studentId = req.user.id;

        if (!mongoose.Types.ObjectId.isValid(attemptId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid attempt ID.",
            });
        }

        const attempt = await MCQAttempt.findOne({
            _id: attemptId,
            student: studentId,
        }).populate("exam", "title");

        if (!attempt) {
            return res.status(404).json({
                success: false,
                message: "Examination attempt not found.",
            });
        }

        if (
            attempt.status === "in-progress" &&
            new Date() >= attempt.expiresAt
        ) {
            await finalizeMCQAttempt(attempt, true);
        }

        if (attempt.status === "in-progress") {
            return res.status(403).json({
                success: false,
                message: "Your examination has not been submitted yet.",
            });
        }

        return res.status(200).json({
            success: true,
            result: {
                exam: attempt.exam?.title || "Exam",
                totalQuestions: attempt.totalQuestions,
                correctAnswers: attempt.correctAnswers,
                incorrectAnswers: attempt.incorrectAnswers,
                unansweredQuestions: attempt.unansweredQuestions,
                marksObtained: attempt.marksObtained,
                status: attempt.status,
                startedAt: attempt.startedAt,
                submittedAt: attempt.submittedAt,
            },
        });
    } catch (error) {
        console.error("Get MCQ result error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve MCQ result.",
        });
    }
};

// Get combined MCQ and CQ history for the logged-in student
const getStudentMCQHistory = async (req, res) => {
    try {
        const studentId = req.user.id;

        // Retrieve this student's MCQ attempts and CQ submissions
        const attempts = await MCQAttempt.find({
            student: studentId,
        })
            .populate("exam", "title totalMarks passingMarks")
            .sort({ submittedAt: -1, startedAt: -1 });

        const submissions = await Submission.find({
            student: studentId,
        })
            .populate("exam", "title totalMarks passingMarks")
            .sort({ submittedAt: -1 });

        // Combine records by examination
        const recordsByExam = new Map();

        const getRecord = (exam) => {
            if (!exam) {
                return null;
            }

            const examId = exam._id.toString();

            if (!recordsByExam.has(examId)) {
                recordsByExam.set(examId, {
                    examId,
                    exam,
                    attempt: null,
                    submission: null,
                });
            }

            return recordsByExam.get(examId);
        };

        attempts.forEach((attempt) => {
            const record = getRecord(attempt.exam);

            if (record) {
                record.attempt = attempt;
            }
        });

        submissions.forEach((submission) => {
            const record = getRecord(submission.exam);

            if (record) {
                record.submission = submission;
            }
        });

        if (recordsByExam.size === 0) {
            return res.status(200).json({
                success: true,
                count: 0,
                history: [],
            });
        }

        // Retrieve question mark totals for all relevant examinations
        const examIds = Array.from(recordsByExam.keys());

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

        const history = Array.from(recordsByExam.values()).map((record) => {
            const { exam, attempt, submission, examId } = record;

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
                    ["submitted", "auto-submitted"].includes(attempt.status)
                );

            const cqCompleted =
                !cqRequired ||
                (submission && submission.status === "graded");

            const mcqMarksObtained =
                attempt &&
                    ["submitted", "auto-submitted"].includes(attempt.status)
                    ? attempt.marksObtained
                    : null;

            const cqMarksObtained =
                submission && submission.status === "graded"
                    ? submission.marksAwarded
                    : null;

            const allComponentsCompleted =
                mcqCompleted && cqCompleted;

            const totalMarksObtained = allComponentsCompleted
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
                .map((date) => new Date(date));

            const lastActivityAt =
                activityDates.length > 0
                    ? new Date(
                        Math.max(...activityDates.map((date) => date.getTime()))
                    )
                    : null;

            return {
                examId: exam._id,
                exam: exam.title,
                totalPossibleMarks: exam.totalMarks,
                passingMarks: exam.passingMarks,

                mcqMarksObtained,
                mcqTotalPossibleMarks:
                    attempt
                        ? attempt.answers.reduce(
                            (total, answer) =>
                                total + (answer.questionSnapshot?.marks || 0),
                            0
                        )
                        : totals.mcqMarks,

                cqMarksObtained,
                cqTotalPossibleMarks: totals.cqMarks,

                totalMarksObtained,
                percentage:
                    allComponentsCompleted && exam.totalMarks > 0
                        ? Number(
                            (
                                (totalMarksObtained / exam.totalMarks) * 100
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
        });

        history.sort((a, b) => {
            return (
                new Date(b.lastActivityAt || 0) -
                new Date(a.lastActivityAt || 0)
            );
        });

        return res.status(200).json({
            success: true,
            count: history.length,
            history,
        });
    } catch (error) {
        console.error("Get combined student history error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve examination history.",
        });
    }
};

// Export controller functions
module.exports = {
    startMCQExam,
    saveMCQAnswers,
    submitMCQExam,
    getMCQResult,
    getStudentMCQHistory,
    autoSubmitExpiredAttempts,
};
