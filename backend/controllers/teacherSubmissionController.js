
const fs = require("fs");

const Exam = require("../models/Exam");
const Question = require("../models/Question");
const Submission = require("../models/Submission");

// Check whether a teacher owns the exam or the user is an admin
const checkExamAccess = (exam, user) => {
    return (
        user.role === "admin" ||
        exam.createdBy.toString() === user.id
    );
};

// Get all student submissions for an exam
const getExamSubmissions = async (req, res) => {
    try {
        const { examId } = req.params;

        const exam = await Exam.findById(examId);

        if (!exam) {
            return res.status(404).json({
                success: false,
                message: "Exam not found.",
            });
        }

        if (!checkExamAccess(exam, req.user)) {
            return res.status(403).json({
                success: false,
                message: "You are not allowed to view these submissions.",
            });
        }

        const submissions = await Submission.find({
            exam: examId,
        })
            .populate("student", "name email")
            .select("-filePath")
            .sort({ submittedAt: 1 });

        res.status(200).json({
            success: true,
            exam: {
                id: exam._id,
                title: exam.title,
            },
            count: submissions.length,
            submissions,
        });
    } catch (error) {
        if (error.name === "CastError") {
            return res.status(400).json({
                success: false,
                message: "Invalid exam ID.",
            });
        }

        console.error("Get submissions error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to retrieve submissions.",
        });
    }
};

// Download a student's submitted PDF
const downloadSubmission = async (req, res) => {
    try {
        const { submissionId } = req.params;

        const submission = await Submission.findById(submissionId);

        if (!submission) {
            return res.status(404).json({
                success: false,
                message: "Submission not found.",
            });
        }

        const exam = await Exam.findById(submission.exam);

        if (!exam) {
            return res.status(404).json({
                success: false,
                message: "Associated exam not found.",
            });
        }

        if (!checkExamAccess(exam, req.user)) {
            return res.status(403).json({
                success: false,
                message: "You are not allowed to download this submission.",
            });
        }

        await fs.promises.access(submission.filePath);

        res.download(
            submission.filePath,
            submission.originalFileName
        );
    } catch (error) {
        if (error.name === "CastError") {
            return res.status(400).json({
                success: false,
                message: "Invalid submission ID.",
            });
        }

        if (error.code === "ENOENT") {
            return res.status(404).json({
                success: false,
                message: "The submitted PDF file could not be found.",
            });
        }

        console.error("Download submission error:", error);

        if (!res.headersSent) {
            res.status(500).json({
                success: false,
                message: "Failed to download submission.",
            });
        }
    }
};

// Manually grade a student's CQ submission
const gradeSubmission = async (req, res) => {
    try {
        const { submissionId } = req.params;
        const { marksAwarded, feedback = "" } = req.body;

        // Validate marks
        if (
            marksAwarded === undefined ||
            marksAwarded === null ||
            marksAwarded === "" ||
            !Number.isFinite(Number(marksAwarded))
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide valid marks.",
            });
        }

        // Validate feedback
        if (typeof feedback !== "string") {
            return res.status(400).json({
                success: false,
                message: "Feedback must be text.",
            });
        }

        const numericMarks = Number(marksAwarded);

        if (numericMarks < 0) {
            return res.status(400).json({
                success: false,
                message: "Marks cannot be negative.",
            });
        }

        // Find submission
        const submission = await Submission.findById(submissionId);

        if (!submission) {
            return res.status(404).json({
                success: false,
                message: "Submission not found.",
            });
        }

        // Find associated exam
        const exam = await Exam.findById(submission.exam);

        if (!exam) {
            return res.status(404).json({
                success: false,
                message: "Associated exam not found.",
            });
        }

        // Only the exam creator or an admin can grade
        if (!checkExamAccess(exam, req.user)) {
            return res.status(403).json({
                success: false,
                message: "You are not allowed to grade this submission.",
            });
        }

        // Calculate the maximum marks for all CQ questions
        const cqQuestions = await Question.find({
            exam: exam._id,
            questionType: "cq",
        }).select("marks");

        const maximumCQMarks = cqQuestions.reduce(
            (total, question) => total + question.marks,
            0
        );

        if (maximumCQMarks <= 0) {
            return res.status(400).json({
                success: false,
                message: "No CQ questions with valid marks were found for this exam.",
            });
        }

        // Marks cannot exceed the total CQ marks
        if (numericMarks > maximumCQMarks) {
            return res.status(400).json({
                success: false,
                message: `Marks cannot exceed the total CQ marks of ${maximumCQMarks}.`,
            });
        }

        // Save grading information
        submission.marksAwarded = numericMarks;
        submission.feedback = feedback.trim();
        submission.status = "graded";
        submission.gradedBy = req.user.id;
        submission.gradedAt = new Date();

        await submission.save();

        res.status(200).json({
            success: true,
            message: "Submission graded successfully!",
            submission: {
                id: submission._id,
                exam: submission.exam,
                student: submission.student,
                marksAwarded: submission.marksAwarded,
                feedback: submission.feedback,
                status: submission.status,
                gradedBy: submission.gradedBy,
                gradedAt: submission.gradedAt,
            },
        });
    } catch (error) {
        if (error.name === "CastError") {
            return res.status(400).json({
                success: false,
                message: "Invalid submission ID.",
            });
        }

        console.error("Grade submission error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to grade submission.",
        });
    }
};

module.exports = {
    getExamSubmissions,
    downloadSubmission,
    gradeSubmission,
};
