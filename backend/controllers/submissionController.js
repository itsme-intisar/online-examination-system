
const fs = require("fs");
const path = require("path");

const Exam = require("../models/Exam");
const Question = require("../models/Question");
const Submission = require("../models/Submission");

// Delete an uploaded file when submission fails
const deleteUploadedFile = async (filePath) => {
    if (filePath) {
        try {
            await fs.promises.unlink(filePath);
        } catch (error) {
            if (error.code !== "ENOENT") {
                console.error("File cleanup failed:", error.message);
            }
        }
    }
};

// Student submits one PDF for the entire CQ exam
const submitCQAnswers = async (req, res) => {
    let uploadedFilePath = null;

    try {
        // A PDF file is required
        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: "Please upload your answer PDF.",
            });
        }

        uploadedFilePath = req.file.path;

        const { examId } = req.params;

        // Check whether the exam ID is valid and the exam exists
        const exam = await Exam.findById(examId);

        if (!exam) {
            await deleteUploadedFile(uploadedFilePath);

            return res.status(404).json({
                success: false,
                message: "Exam not found.",
            });
        }

        // Only published exams accept submissions
        if (exam.status !== "published") {
            await deleteUploadedFile(uploadedFilePath);

            return res.status(400).json({
                success: false,
                message: "This exam is not available for submission.",
            });
        }

        // Enforce the exam time on the backend
        const currentTime = new Date();

        if (
            currentTime < exam.startTime ||
            currentTime > exam.endTime
        ) {
            await deleteUploadedFile(uploadedFilePath);

            return res.status(400).json({
                success: false,
                message: "Submission is allowed only during the exam period.",
            });
        }

        // Ensure the exam contains at least one CQ question
        const cqQuestion = await Question.findOne({
            exam: examId,
            questionType: "cq",
        });

        if (!cqQuestion) {
            await deleteUploadedFile(uploadedFilePath);

            return res.status(400).json({
                success: false,
                message: "This exam does not contain any CQ questions.",
            });
        }

        // Reject students who have already submitted
        const existingSubmission = await Submission.findOne({
            exam: examId,
            student: req.user.id,
        });

        if (existingSubmission) {
            await deleteUploadedFile(uploadedFilePath);

            return res.status(409).json({
                success: false,
                message: "You have already submitted your answers. A second upload is not allowed.",
            });
        }

        // Verify the actual PDF file signature
        const fileHandle = await fs.promises.open(uploadedFilePath, "r");

        let fileSignature;

        try {
            const buffer = Buffer.alloc(5);
            const { bytesRead } = await fileHandle.read(
                buffer,
                0,
                5,
                0
            );

            fileSignature = buffer.subarray(0, bytesRead).toString();
        } finally {
            await fileHandle.close();
        }

        if (fileSignature !== "%PDF-") {
            await deleteUploadedFile(uploadedFilePath);

            return res.status(400).json({
                success: false,
                message: "The uploaded file is not a valid PDF.",
            });
        }

        // Create the submission record
        const submission = new Submission({
            exam: examId,
            student: req.user.id,
            originalFileName: path.basename(req.file.originalname),
            storedFileName: req.file.filename,
            filePath: uploadedFilePath,
            fileSize: req.file.size,
        });

        await submission.save();

        // Return submission details without exposing the internal file path
        res.status(201).json({
            success: true,
            message: "Your CQ answers have been submitted successfully!",
            submission: {
                id: submission._id,
                exam: submission.exam,
                student: submission.student,
                originalFileName: submission.originalFileName,
                fileSize: submission.fileSize,
                submittedAt: submission.submittedAt,
                status: submission.status,
            },
        });
    } catch (error) {
        // Remove the uploaded file if saving or validation fails
        await deleteUploadedFile(uploadedFilePath);

        if (error.name === "CastError") {
            return res.status(400).json({
                success: false,
                message: "Invalid exam ID.",
            });
        }

        // Handles simultaneous duplicate submissions
        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "You have already submitted your answers. A second upload is not allowed.",
            });
        }

        console.error("CQ submission error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to submit your answers.",
        });
    }
};

module.exports = {
    submitCQAnswers,
};
