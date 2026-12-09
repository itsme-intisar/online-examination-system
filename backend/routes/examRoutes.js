
const express = require("express");
const router = express.Router();

// Import exam controller functions
const {
    createExam,
    getAllExams,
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

module.exports = router;
