
const Exam = require("../models/Exam");
const Question = require("../models/Question");
const MCQAttempt = require("../models/MCQAttempt");
const Submission = require("../models/Submission");

// Create a new exam
const createExam = async (req, res) => {
    try {
        const {
            title,
            description,
            instructions,
            duration,
            totalMarks,
            passingMarks,
            startTime,
            endTime,
        } = req.body;

        if (
            !title ||
            !duration ||
            !totalMarks ||
            passingMarks === undefined ||
            !startTime ||
            !endTime
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide all required exam fields.",
            });
        }

        const exam = new Exam({
            title,
            description,
            instructions,
            duration,
            totalMarks,
            passingMarks,
            startTime,
            endTime,
            createdBy: req.user.id,
        });

        await exam.save();

        res.status(201).json({
            success: true,
            message: "Exam created successfully!",
            exam,
        });
    } catch (error) {
        if (error.name === "ValidationError" || error.name === "CastError") {
            return res.status(400).json({
                success: false,
                message: error.message,
            });
        }

        res.status(500).json({
            success: false,
            message: "Failed to create exam.",
            error: error.message,
        });
    }
};

// Get all exams based on user role
const getAllExams = async (req, res) => {
    try {
        let filter = {};

        if (req.user.role === "student") {
            filter.status = "published";
        } else if (req.user.role === "teacher") {
            filter.createdBy = req.user.id;
        }

        const exams = await Exam.find(filter)
            .populate("createdBy", "name email")
            .sort({ createdAt: -1 });

        res.status(200).json({
            success: true,
            count: exams.length,
            exams,
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to retrieve exams.",
            error: error.message,
        });
    }
};

// Get a single exam by ID
const getExamById = async (req, res) => {
    try {
        const { id } = req.params;

        const exam = await Exam.findById(id).populate(
            "createdBy",
            "name email"
        );

        if (!exam) {
            return res.status(404).json({
                success: false,
                message: "Exam not found.",
            });
        }

        if (
            req.user.role === "student" &&
            exam.status !== "published"
        ) {
            return res.status(404).json({
                success: false,
                message: "Exam not found.",
            });
        }

        if (
            req.user.role === "teacher" &&
            exam.createdBy._id.toString() !== req.user.id
        ) {
            return res.status(403).json({
                success: false,
                message: "You are not allowed to view this exam.",
            });
        }

        res.status(200).json({
            success: true,
            exam,
        });
    } catch (error) {
        if (error.name === "CastError") {
            return res.status(400).json({
                success: false,
                message: "Invalid exam ID.",
            });
        }

        res.status(500).json({
            success: false,
            message: "Failed to retrieve exam.",
            error: error.message,
        });
    }
};

// Update an existing draft exam
const updateExam = async (req, res) => {
    try {
        const { id } = req.params;

        const exam = await Exam.findById(id);

        if (!exam) {
            return res.status(404).json({
                success: false,
                message: "Exam not found.",
            });
        }

        if (
            req.user.role !== "admin" &&
            exam.createdBy.toString() !== req.user.id
        ) {
            return res.status(403).json({
                success: false,
                message: "You are not allowed to edit this exam.",
            });
        }

        if (exam.status !== "draft") {
            return res.status(400).json({
                success: false,
                message: "Only draft examinations can be edited.",
            });
        }

        const allowedFields = [
            "title",
            "description",
            "instructions",
            "duration",
            "totalMarks",
            "passingMarks",
            "startTime",
            "endTime",
        ];

        for (const field of allowedFields) {
            if (req.body[field] !== undefined) {
                exam[field] = req.body[field];
            }
        }

        await exam.save();

        res.status(200).json({
            success: true,
            message: "Exam updated successfully!",
            exam,
        });
    } catch (error) {
        if (
            error.name === "ValidationError" ||
            error.name === "CastError"
        ) {
            return res.status(400).json({
                success: false,
                message: error.message,
            });
        }

        res.status(500).json({
            success: false,
            message: "Failed to update exam.",
            error: error.message,
        });
    }
};

// Delete a draft exam that has no student activity
const deleteExam = async (req, res) => {
    try {
        const { id } = req.params;

        const exam = await Exam.findById(id);

        if (!exam) {
            return res.status(404).json({
                success: false,
                message: "Exam not found.",
            });
        }

        if (
            req.user.role !== "admin" &&
            exam.createdBy.toString() !== req.user.id
        ) {
            return res.status(403).json({
                success: false,
                message: "You are not allowed to delete this exam.",
            });
        }

        if (exam.status !== "draft") {
            return res.status(400).json({
                success: false,
                message: "Only draft examinations can be deleted.",
            });
        }

        const existingAttempt = await MCQAttempt.exists({
            exam: exam._id,
        });

        if (existingAttempt) {
            return res.status(400).json({
                success: false,
                message: "This exam cannot be deleted because students have already attempted it.",
            });
        }

        const existingSubmission = await Submission.exists({
            exam: exam._id,
        });

        if (existingSubmission) {
            return res.status(400).json({
                success: false,
                message: "This exam cannot be deleted because students have already submitted answers.",
            });
        }

        await Question.deleteMany({ exam: exam._id });
        await Exam.deleteOne({ _id: exam._id });

        return res.status(200).json({
            success: true,
            message: "Draft examination and its questions deleted successfully.",
        });
    } catch (error) {
        if (error.name === "CastError") {
            return res.status(400).json({
                success: false,
                message: "Invalid exam ID.",
            });
        }

        return res.status(500).json({
            success: false,
            message: "Failed to delete exam.",
            error: error.message,
        });
    }
};

// Publish an exam after validating its questions
const publishExam = async (req, res) => {
    try {
        const { id } = req.params;

        const exam = await Exam.findById(id);

        if (!exam) {
            return res.status(404).json({
                success: false,
                message: "Exam not found.",
            });
        }

        if (
            req.user.role !== "admin" &&
            exam.createdBy.toString() !== req.user.id
        ) {
            return res.status(403).json({
                success: false,
                message: "You are not allowed to publish this exam.",
            });
        }

        if (exam.status !== "draft") {
            return res.status(400).json({
                success: false,
                message: "Only draft examinations can be published.",
            });
        }

        // Get all questions belonging to this examination
        const questions = await Question.find({
            exam: exam._id,
        }).select(
            "questionType questionText options correctAnswer marks negativeMarks"
        );

        // An examination must contain at least one question
        if (questions.length === 0) {
            return res.status(400).json({
                success: false,
                message: "Cannot publish an examination without questions. Please add questions first.",
            });
        }

        let calculatedTotalMarks = 0;

        // Validate every question
        for (const question of questions) {
            if (
                !question.questionText ||
                !Number.isFinite(question.marks) ||
                question.marks < 1
            ) {
                return res.status(400).json({
                    success: false,
                    message: "One or more questions have invalid question text or marks.",
                });
            }

            if (question.questionType === "mcq") {
                const validOptions =
                    Array.isArray(question.options) &&
                    question.options.length === 4 &&
                    question.options.every(
                        (option) =>
                            typeof option === "string" &&
                            option.trim().length > 0
                    );

                if (!validOptions) {
                    return res.status(400).json({
                        success: false,
                        message: "An MCQ must have exactly four non-empty options.",
                    });
                }

                if (
                    !question.correctAnswer ||
                    !question.options.includes(question.correctAnswer)
                ) {
                    return res.status(400).json({
                        success: false,
                        message: "Every MCQ must have a correct answer matching one of its options.",
                    });
                }
            }

            if (question.questionType === "cq") {
                if (question.negativeMarks > 0) {
                    return res.status(400).json({
                        success: false,
                        message: "CQ questions cannot have negative marking.",
                    });
                }
            }

            calculatedTotalMarks += question.marks;
        }

        // Question marks must match the examination's total marks
        if (calculatedTotalMarks !== exam.totalMarks) {
            return res.status(400).json({
                success: false,
                message:
                    `Question marks total ${calculatedTotalMarks}, ` +
                    `but this examination requires ${exam.totalMarks} marks. ` +
                    "Please correct the question marks before publishing.",
                calculatedTotalMarks,
                requiredTotalMarks: exam.totalMarks,
            });
        }

        // All validations passed. Publish the examination.
        exam.status = "published";

        await exam.save();

        return res.status(200).json({
            success: true,
            message: "Exam published successfully!",
            exam,
            questionCount: questions.length,
            totalQuestionMarks: calculatedTotalMarks,
        });
    } catch (error) {
        if (error.name === "CastError") {
            return res.status(400).json({
                success: false,
                message: "Invalid exam ID.",
            });
        }

        return res.status(500).json({
            success: false,
            message: "Failed to publish exam.",
            error: error.message,
        });
    }
};

// Export controller functions
module.exports = {
    createExam,
    getAllExams,
    getExamById,
    updateExam,
    deleteExam,
    publishExam,
};
