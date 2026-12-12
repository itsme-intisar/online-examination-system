
const path = require("path");
const crypto = require("crypto");

const Exam = require("../models/Exam");
const Question = require("../models/Question");
const Submission = require("../models/Submission");
const User = require("../models/User");
const supabase = require("../config/supabase");

const BUCKET_NAME = "cq-submissions";

// Make student information safe for Supabase folder and file names
const sanitizeStorageName = (value) => {
    return String(value || "")
        .normalize("NFKC")
        .trim()
        .replace(/[^\p{L}\p{N}_-]+/gu, "_")
        .replace(/^_+|_+$/g, "") || "UNKNOWN";
};

// Remove a file from Supabase if saving the submission fails
const deleteUploadedFile = async (storagePath) => {
    if (!storagePath) return;

    try {
        const { error } = await supabase.storage
            .from(BUCKET_NAME)
            .remove([storagePath]);

        if (error) {
            console.error("Supabase cleanup failed:", error.message);
        }
    } catch (error) {
        console.error("Supabase cleanup failed:", error.message);
    }
};

// Student submits one PDF for the entire CQ exam
const submitCQAnswers = async (req, res) => {
    let uploadedStoragePath = null;

    try {
        // A PDF file is required
        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: "Please upload your answer PDF.",
            });
        }

        const { examId } = req.params;

        // Check whether the exam exists
        const exam = await Exam.findById(examId);

        if (!exam) {
            return res.status(404).json({
                success: false,
                message: "Exam not found.",
            });
        }

        // Only published exams accept submissions
        if (exam.status !== "published") {
            return res.status(400).json({
                success: false,
                message: "This exam is not available for submission.",
            });
        }

        // Enforce the exam deadline on the backend
        const currentTime = new Date();

        if (
            currentTime < exam.startTime ||
            currentTime > exam.endTime
        ) {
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
            return res.status(409).json({
                success: false,
                message: "You have already submitted your answers. A second upload is not allowed.",
            });
        }

        // Verify the actual PDF signature
        const fileBuffer = req.file.buffer;

        if (
            !fileBuffer ||
            fileBuffer.length < 5 ||
            fileBuffer.subarray(0, 5).toString() !== "%PDF-"
        ) {
            return res.status(400).json({
                success: false,
                message: "The uploaded file is not a valid PDF.",
            });
        }

        // Get the student's real information from MongoDB
        const student = await User.findById(req.user.id)
            .select("name studentId");

        if (!student) {
            return res.status(404).json({
                success: false,
                message: "Student account not found.",
            });
        }

        const studentName = sanitizeStorageName(student.name);
        const studentId = sanitizeStorageName(
            student.studentId || "ID_NOT_SET"
        );

        // Keep MongoDB ID to prevent folder name conflicts
        const studentFolder =
            `${studentName}_${studentId}_${req.user.id}`;

        // Create a recognizable but unique PDF filename
        const uniqueSuffix =
            `${Date.now()}-${crypto.randomUUID()}`;

        const storedFileName =
            `CQ_Answer_${studentName}_${studentId}_${uniqueSuffix}.pdf`;

        // Organize uploads by exam and student
        const storagePath =
            `${examId}/${studentFolder}/${storedFileName}`;

        // Upload the PDF to the private Supabase bucket
        const { error: uploadError } = await supabase.storage
            .from(BUCKET_NAME)
            .upload(storagePath, fileBuffer, {
                contentType: "application/pdf",
                upsert: false,
            });

        if (uploadError) {
            throw uploadError;
        }

        uploadedStoragePath = storagePath;

        // Save submission metadata and Supabase storage path in MongoDB
        const submission = new Submission({
            exam: examId,
            student: req.user.id,
            originalFileName: path.basename(req.file.originalname),
            storedFileName,
            filePath: storagePath,
            fileSize: req.file.size,
        });

        await submission.save();

        // MongoDB save succeeded; do not remove the uploaded file
        uploadedStoragePath = null;

        return res.status(201).json({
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
        // Clean up the Supabase file if database saving fails
        await deleteUploadedFile(uploadedStoragePath);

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

        return res.status(500).json({
            success: false,
            message: "Failed to submit your answers.",
        });
    }
};

module.exports = {
    submitCQAnswers,
};
