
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
            duration === undefined ||
            totalMarks === undefined ||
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

        // Save exam to MongoDB
        await exam.save();

        return res.status(201).json({
            success: true,
            message: "Exam created successfully!",
            exam,
        });
    } catch (error) {
        console.error("Create exam error:", error);

        if (error.name === "ValidationError" || error.name === "CastError") {
            return res.status(400).json({
                success: false,
                message: error.message,
            });
        }

        return res.status(500).json({
            success: false,
            message: "Server error while creating exam.",
        });
    }
};

// Get all exams
const getAllExams = async (req, res) => {
    try {
        let filter = {};

        // Students can only see published exams
        if (req.user.role === "student") {
            filter.status = "published";
        }

        // Teachers can see exams they created
        else if (req.user.role === "teacher") {
            filter.createdBy = req.user.id;
        }

        // Admins can see all exams

        const exams = await Exam.find(filter)
            .populate("createdBy", "name email")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            count: exams.length,
            exams,
        });
    } catch (error) {
        console.error("Get exams error:", error);

        return res.status(500).json({
            success: false,
            message: "Server error while retrieving exams.",
        });
    }
};

// Export controller functions
module.exports = {
    createExam,
    getAllExams,
};
