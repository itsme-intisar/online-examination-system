
const express = require("express");
const router = express.Router();

const {
    getExamSubmissions,
    downloadSubmission,
    gradeSubmission,
} = require("../controllers/teacherSubmissionController");

const {
    protect,
    authorize,
} = require("../middleware/authMiddleware");

// View all submissions for a particular exam
router.get(
    "/exam/:examId",
    protect,
    authorize("teacher", "admin"),
    getExamSubmissions
);

// Download a student's submitted PDF
router.get(
    "/:submissionId/download",
    protect,
    authorize("teacher", "admin"),
    downloadSubmission
);

// Manually grade a student's submission
router.patch(
    "/:submissionId/grade",
    protect,
    authorize("teacher", "admin"),
    gradeSubmission
);

module.exports = router;
