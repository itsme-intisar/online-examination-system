
const fs = require("fs");
const path = require("path");

const Exam = require("../models/Exam");
const Question = require("../models/Question");
const Submission = require("../models/Submission");
const supabase = require("../config/supabase");

const BUCKET_NAME = "cq-submissions";

// --------------------------------------------------
// CHECK TEACHER/ADMIN ACCESS
// --------------------------------------------------

const checkExamAccess = (exam, user) => {
    return (
        user.role === "teacher" ||
        user.role === "admin"
    );
};

// --------------------------------------------------
// GET ALL STUDENT SUBMISSIONS FOR AN EXAM
// --------------------------------------------------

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
            .populate("student", "name studentId email")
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

// --------------------------------------------------
// DOWNLOAD A STUDENT'S SUBMITTED PDF
// --------------------------------------------------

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

        // Support old submissions stored on the local filesystem
        const isLegacyLocalPath =
            path.isAbsolute(submission.filePath) ||
            /^[A-Za-z]:[\\/]/.test(submission.filePath);

        if (isLegacyLocalPath) {
            await fs.promises.access(submission.filePath);

            return res.download(
                submission.filePath,
                submission.originalFileName
            );
        }

        // Download new submissions from the private Supabase bucket
        const { data, error } = await supabase.storage
            .from(BUCKET_NAME)
            .download(submission.filePath);

        if (error || !data) {
            console.error(
                "Supabase download error:",
                error?.message || "File not found."
            );

            return res.status(404).json({
                success: false,
                message: "The submitted PDF file could not be found.",
            });
        }

        const arrayBuffer = await data.arrayBuffer();
        const fileBuffer = Buffer.from(arrayBuffer);

        res.setHeader("Content-Type", "application/pdf");
        res.setHeader(
            "Content-Disposition",
            `attachment; filename*=UTF-8''${encodeURIComponent(
                submission.originalFileName
            )}`
        );
        res.setHeader("Content-Length", fileBuffer.length);

        return res.send(fileBuffer);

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

// --------------------------------------------------
// MANUALLY GRADE A STUDENT'S CQ SUBMISSION
// --------------------------------------------------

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
                message: "You are not allowed to grade this submission.",
            });
        }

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

        if (numericMarks > maximumCQMarks) {
            return res.status(400).json({
                success: false,
                message: `Marks cannot exceed the total CQ marks of ${maximumCQMarks}.`,
            });
        }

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
