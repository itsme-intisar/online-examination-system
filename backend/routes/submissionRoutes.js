
const express = require("express");
const router = express.Router();

const {
    submitCQAnswers,
} = require("../controllers/submissionController");

const uploadSubmission = require("../middleware/uploadMiddleware");

const {
    protect,
    authorize,
} = require("../middleware/authMiddleware");

// Student submits one PDF for an exam
router.post(
    "/:examId",
    protect,
    authorize("student"),
    uploadSubmission.single("answerPDF"),
    submitCQAnswers
);

module.exports = router;
