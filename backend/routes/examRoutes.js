
const express = require("express");
const router = express.Router();

const {
    createExam,
    getAllExams,
    getExamById,
    updateExam,
    deleteExam,
    publishExam,
} = require("../controllers/examController");

const {
    protect,
    authorize,
} = require("../middleware/authMiddleware");

// Create exam
router.post(
    "/",
    protect,
    authorize("admin", "teacher"),
    createExam
);

// Get all exams
router.get(
    "/",
    protect,
    getAllExams
);

// Update an existing draft exam
router.put(
    "/:id",
    protect,
    authorize("admin", "teacher"),
    updateExam
);

// Delete a draft exam
router.delete(
    "/:id",
    protect,
    authorize("admin", "teacher"),
    deleteExam
);

// Get a single exam by ID
router.get(
    "/:id",
    protect,
    getExamById
);

// Publish exam
router.patch(
    "/:id/publish",
    protect,
    authorize("admin", "teacher"),
    publishExam
);

module.exports = router;
