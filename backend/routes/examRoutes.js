const express = require("express");
const router = express.Router();

// Import exam controller
const { createExam } = require("../controllers/examController");

// Import authentication and authorization middleware
const { protect, authorize } = require("../middleware/authMiddleware");

// Only Admins and Teachers can create exams
router.post("/", protect, authorize("admin", "teacher"), createExam);

module.exports = router;