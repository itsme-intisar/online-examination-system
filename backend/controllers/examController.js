
const Exam = require("../models/Exam");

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

        // Check required fields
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

        // Create exam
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

        // Students can only view published exams
        if (
            req.user.role === "student" &&
            exam.status !== "published"
        ) {
            return res.status(404).json({
                success: false,
                message: "Exam not found.",
            });
        }

        // Teachers can only view their own exams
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

// Publish an exam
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

        // Only Admin or the exam creator can publish
        if (
            req.user.role !== "admin" &&
            exam.createdBy.toString() !== req.user.id
        ) {
            return res.status(403).json({
                success: false,
                message: "You are not allowed to publish this exam.",
            });
        }

        exam.status = "published";
        await exam.save();

        res.status(200).json({
            success: true,
            message: "Exam published successfully!",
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
    publishExam,
};
