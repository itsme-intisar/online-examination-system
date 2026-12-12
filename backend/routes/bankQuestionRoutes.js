
const express = require("express");
const router = express.Router();

const {
    getBankQuestions,
    createBankQuestion,
    updateBankQuestion,
    deleteBankQuestion,
} = require("../controllers/bankQuestionController");

const {
    protect,
    authorize,
} = require("../middleware/authMiddleware");

// Only Admin and Teachers can access the shared Question Bank
router.use(protect, authorize("admin", "teacher"));

// Get all shared questions
router.get("/", getBankQuestions);

// Save a new question
router.post("/", createBankQuestion);

// Edit a saved question
router.put("/:id", updateBankQuestion);

// Delete a saved question
router.delete("/:id", deleteBankQuestion);

module.exports = router;
