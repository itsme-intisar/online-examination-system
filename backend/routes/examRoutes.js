
const express = require("express");
const router = express.Router();

// Import exam controller functions
const {
    createExam,
    getAllExams,
    getExamById,
    publishExam,
} = require("../controllers/examController");

// Import authentication and authorization middleware
const {
    protect,
    authorize,
} = require("../middleware/authMiddleware");

// Create exam (Admin and Teacher only)
router.post(
    "/",
    protect,
    authorize("admin", "teacher"),
    createExam
);

// Get all exams (authenticated users)
router.get(
    "/",
    protect,
    getAllExams
);

// Get a single exam by ID (authenticated users)
router.get(
    "/:id",
    protect,
    getExamById
);

// Publish exam (Admin and Teacher only)
router.patch(
    "/:id/publish",
    protect,
    authorize("admin", "teacher"),
    publishExam
);

module.exports = router;
