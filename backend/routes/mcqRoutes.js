const express = require("express");
const router = express.Router();

const {
    startMCQExam,
    saveMCQAnswers,
    submitMCQExam,
    getMCQResult,
    getStudentMCQHistory,
} = require("../controllers/mcqController");

const {
    getAllStudentResults,
} = require("../controllers/teacherResultController");

const {
    protect,
    authorize,
} = require("../middleware/authMiddleware");

// Teacher/admin: view combined results for all students
router.get(
    "/teacher/results",
    protect,
    authorize("teacher", "admin"),
    getAllStudentResults
);

// Student: view their own examination history
router.get(
    "/attempts/history",
    protect,
    authorize("student"),
    getStudentMCQHistory
);

// Start an MCQ examination
router.post(
    "/exams/:examId/start",
    protect,
    authorize("student"),
    startMCQExam
);

// Save selected answers
router.patch(
    "/attempts/:attemptId/answers",
    protect,
    authorize("student"),
    saveMCQAnswers
);

// Submit an MCQ examination
router.post(
    "/attempts/:attemptId/submit",
    protect,
    authorize("student"),
    submitMCQExam
);

// Get examination result
router.get(
    "/attempts/:attemptId/result",
    protect,
    authorize("student"),
    getMCQResult
);

module.exports = router;