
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
    protect,
    authorize,
} = require("../middleware/authMiddleware");

// Get the logged-in student's MCQ examination history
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
