
const mongoose = require("mongoose");
const BankQuestion = require("../models/BankQuestion");

// Get all shared Question Bank questions
const getBankQuestions = async (req, res) => {
    try {
        const questions = await BankQuestion.find()
            .populate("createdBy", "name email role")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            count: questions.length,
            questions,
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message,
        });
    }
};

// Create a Question Bank question
const createBankQuestion = async (req, res) => {
    try {
        const {
            questionType = "mcq",
            questionText,
            options = [],
            correctAnswer,
            marks,
            negativeMarks = 0,
        } = req.body;

        if (!questionText || !questionText.trim() || !marks) {
            return res.status(400).json({
                success: false,
                message: "Question text and marks are required.",
            });
        }

        const question = await BankQuestion.create({
            createdBy: req.user.id,
            questionType,
            questionText,
            options,
            correctAnswer,
            marks,
            negativeMarks,
        });

        return res.status(201).json({
            success: true,
            message: "Question saved to Question Bank successfully.",
            question,
        });
    } catch (error) {
        return res.status(400).json({
            success: false,
            message: error.message,
        });
    }
};

// Update a Question Bank question
const updateBankQuestion = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid question ID.",
            });
        }

        const question = await BankQuestion.findById(id);

        if (!question) {
            return res.status(404).json({
                success: false,
                message: "Question Bank question not found.",
            });
        }

        if (
            req.user.role !== "admin" &&
            question.createdBy.toString() !== req.user.id
        ) {
            return res.status(403).json({
                success: false,
                message: "You can only edit questions you created.",
            });
        }

        const allowedFields = [
            "questionText",
            "options",
            "correctAnswer",
            "marks",
            "negativeMarks",
        ];

        for (const field of allowedFields) {
            if (req.body[field] !== undefined) {
                question[field] = req.body[field];
            }
        }

        await question.save();

        return res.status(200).json({
            success: true,
            message: "Question Bank question updated successfully.",
            question,
        });
    } catch (error) {
        return res.status(400).json({
            success: false,
            message: error.message,
        });
    }
};

// Delete a Question Bank question
const deleteBankQuestion = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid question ID.",
            });
        }

        const question = await BankQuestion.findById(id);

        if (!question) {
            return res.status(404).json({
                success: false,
                message: "Question Bank question not found.",
            });
        }

        if (
            req.user.role !== "admin" &&
            question.createdBy.toString() !== req.user.id
        ) {
            return res.status(403).json({
                success: false,
                message: "You can only delete questions you created.",
            });
        }

        await question.deleteOne();

        return res.status(200).json({
            success: true,
            message: "Question deleted from Question Bank successfully.",
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message,
        });
    }
};

module.exports = {
    getBankQuestions,
    createBankQuestion,
    updateBankQuestion,
    deleteBankQuestion,
};
