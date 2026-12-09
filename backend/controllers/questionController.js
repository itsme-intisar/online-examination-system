
const Question = require("../models/Question");
const Exam = require("../models/Exam");

// Create a new question (MCQ or CQ)
const createQuestion = async (req, res) => {
    try {
        const {
            exam,
            questionType = "mcq",
            questionText,
            options,
            correctAnswer,
            marks,
            negativeMarks = 0,
        } = req.body;

        // Check required common fields
        if (
            !exam ||
            !questionText ||
            marks === undefined
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide exam, question text, and marks.",
            });
        }

        // Validate question type
        if (!["mcq", "cq"].includes(questionType)) {
            return res.status(400).json({
                success: false,
                message: "Question type must be either mcq or cq.",
            });
        }

        // Validate MCQ-specific fields
        if (questionType === "mcq") {
            if (
                !Array.isArray(options) ||
                options.length !== 4 ||
                !correctAnswer
            ) {
                return res.status(400).json({
                    success: false,
                    message: "MCQ requires exactly four options and a correct answer.",
                });
            }
        }

        // CQ does not support negative marking
        if (questionType === "cq" && Number(negativeMarks) !== 0) {
            return res.status(400).json({
                success: false,
                message: "Negative marking is not applicable to CQ questions.",
            });
        }

        // Check whether the exam exists
        const existingExam = await Exam.findById(exam);

        if (!existingExam) {
            return res.status(404).json({
                success: false,
                message: "Exam not found.",
            });
        }

        // Only Admin or the exam creator can add questions
        if (
            req.user.role !== "admin" &&
            existingExam.createdBy.toString() !== req.user.id
        ) {
            return res.status(403).json({
                success: false,
                message: "You are not allowed to add questions to this exam.",
            });
        }

        // Prepare question data
        const questionData = {
            exam,
            questionType,
            questionText,
            marks,
            negativeMarks: questionType === "mcq" ? negativeMarks : 0,
        };

        // Add MCQ-specific data
        if (questionType === "mcq") {
            questionData.options = options;
            questionData.correctAnswer = correctAnswer;
        }

        // Create and save question
        const question = new Question(questionData);

        await question.save();

        res.status(201).json({
            success: true,
            message: `${questionType.toUpperCase()} question created successfully!`,
            question,
        });
    } catch (error) {
        if (
            error.name === "ValidationError" ||
            error.name === "CastError"
        ) {
            return res.status(400).json({
                success: false,
                message: error.message,
            });
        }

        res.status(500).json({
            success: false,
            message: "Failed to create question.",
            error: error.message,
        });
    }
};

// Get all questions belonging to a particular exam
const getQuestionsByExam = async (req, res) => {
    try {
        const { examId } = req.params;

        const exam = await Exam.findById(examId);

        if (!exam) {
            return res.status(404).json({
                success: false,
                message: "Exam not found.",
            });
        }

        // Students can only view questions from published exams
        if (
            req.user.role === "student" &&
            exam.status !== "published"
        ) {
            return res.status(404).json({
                success: false,
                message: "Exam not found.",
            });
        }

        // Teachers can only view their own exams
        if (
            req.user.role === "teacher" &&
            exam.createdBy.toString() !== req.user.id
        ) {
            return res.status(403).json({
                success: false,
                message: "You are not allowed to view questions from this exam.",
            });
        }

        let questionQuery = Question.find({ exam: examId });

        // Hide correct answers from students
        if (req.user.role === "student") {
            questionQuery = questionQuery.select("-correctAnswer");
        }

        const questions = await questionQuery.sort({ createdAt: 1 });

        res.status(200).json({
            success: true,
            count: questions.length,
            questions,
        });
    } catch (error) {
        if (error.name === "CastError") {
            return res.status(400).json({
                success: false,
                message: "Invalid exam ID.",
            });
        }

        res.status(500).json({
            success: false,
            message: "Failed to retrieve questions.",
            error: error.message,
        });
    }
};

// Update an existing question
const updateQuestion = async (req, res) => {
    try {
        const { id } = req.params;

        const question = await Question.findById(id);

        if (!question) {
            return res.status(404).json({
                success: false,
                message: "Question not found.",
            });
        }

        const exam = await Exam.findById(question.exam);

        if (!exam) {
            return res.status(404).json({
                success: false,
                message: "Associated exam not found.",
            });
        }

        // Only Admin or the exam creator can update questions
        if (
            req.user.role !== "admin" &&
            exam.createdBy.toString() !== req.user.id
        ) {
            return res.status(403).json({
                success: false,
                message: "You are not allowed to update this question.",
            });
        }

        // Update common fields
        const commonFields = ["questionText", "marks"];

        commonFields.forEach((field) => {
            if (Object.prototype.hasOwnProperty.call(req.body, field)) {
                question[field] = req.body[field];
            }
        });

        // Update MCQ-specific fields
        if (question.questionType === "mcq") {
            const mcqFields = [
                "options",
                "correctAnswer",
                "negativeMarks",
            ];

            mcqFields.forEach((field) => {
                if (Object.prototype.hasOwnProperty.call(req.body, field)) {
                    question[field] = req.body[field];
                }
            });
        } else if (
            Object.prototype.hasOwnProperty.call(req.body, "negativeMarks") &&
            Number(req.body.negativeMarks) !== 0
        ) {
            return res.status(400).json({
                success: false,
                message: "Negative marking is not applicable to CQ questions.",
            });
        }

        await question.save();

        res.status(200).json({
            success: true,
            message: "Question updated successfully!",
            question,
        });
    } catch (error) {
        if (
            error.name === "ValidationError" ||
            error.name === "CastError"
        ) {
            return res.status(400).json({
                success: false,
                message: error.message,
            });
        }

        res.status(500).json({
            success: false,
            message: "Failed to update question.",
            error: error.message,
        });
    }
};

// Delete an existing question
const deleteQuestion = async (req, res) => {
    try {
        const { id } = req.params;

        const question = await Question.findById(id);

        if (!question) {
            return res.status(404).json({
                success: false,
                message: "Question not found.",
            });
        }

        const exam = await Exam.findById(question.exam);

        if (!exam) {
            return res.status(404).json({
                success: false,
                message: "Associated exam not found.",
            });
        }

        // Only Admin or the exam creator can delete questions
        if (
            req.user.role !== "admin" &&
            exam.createdBy.toString() !== req.user.id
        ) {
            return res.status(403).json({
                success: false,
                message: "You are not allowed to delete this question.",
            });
        }

        await question.deleteOne();

        res.status(200).json({
            success: true,
            message: "Question deleted successfully!",
        });
    } catch (error) {
        if (error.name === "CastError") {
            return res.status(400).json({
                success: false,
                message: "Invalid question ID.",
            });
        }

        res.status(500).json({
            success: false,
            message: "Failed to delete question.",
            error: error.message,
        });
    }
};

// Export controller functions
module.exports = {
    createQuestion,
    getQuestionsByExam,
    updateQuestion,
    deleteQuestion,
};
