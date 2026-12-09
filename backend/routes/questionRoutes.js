
const express = require("express");
const router = express.Router();

// Import question controller functions
const {
    createQuestion,
    getQuestionsByExam,
    updateQuestion,
    deleteQuestion,
} = require("../controllers/questionController");

// Import authentication and authorization middleware
const {
    protect,
    authorize,
} = require("../middleware/authMiddleware");

// Get all questions for a particular exam
router.get(
    "/exam/:examId",
    protect,
    getQuestionsByExam
);

// Create question (Admin and Teacher only)
router.post(
    "/",
    protect,
    authorize("admin", "teacher"),
    createQuestion
);

// Update question (Admin and Teacher only)
router.put(
    "/:id",
    protect,
    authorize("admin", "teacher"),
    updateQuestion
);

// Delete question (Admin and Teacher only)
router.delete(
    "/:id",
    protect,
    authorize("admin", "teacher"),
    deleteQuestion
);

module.exports = router;
