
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

        if (!exam || !questionText || marks === undefined) {
            return res.status(400).json({
                success: false,
                message: "Please provide exam, question text, and marks.",
            });
        }

        if (!["mcq", "cq"].includes(questionType)) {
            return res.status(400).json({
                success: false,
                message: "Question type must be either mcq or cq.",
            });
        }

        if (
            questionType === "mcq" &&
            (
                !Array.isArray(options) ||
                options.length !== 4 ||
                !correctAnswer
            )
        ) {
            return res.status(400).json({
                success: false,
                message: "MCQ requires exactly four options and a correct answer.",
            });
        }

        if (questionType === "cq" && Number(negativeMarks) !== 0) {
            return res.status(400).json({
                success: false,
                message: "Negative marking is not applicable to CQ questions.",
            });
        }

        const existingExam = await Exam.findById(exam);

        if (!existingExam) {
            return res.status(404).json({
                success: false,
                message: "Exam not found.",
            });
        }

        if (
            req.user.role !== "admin" &&
            existingExam.createdBy.toString() !== req.user.id
        ) {
            return res.status(403).json({
                success: false,
                message: "You are not allowed to add questions to this exam.",
            });
        }

        const questionData = {
            exam,
            questionType,
            questionText,
            marks,
            negativeMarks: questionType === "mcq" ? negativeMarks : 0,
        };

        if (questionType === "mcq") {
            questionData.options = options;
            questionData.correctAnswer = correctAnswer;
        }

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

        // Students can only access published examinations
        if (
            req.user.role === "student" &&
            exam.status !== "published"
        ) {
            return res.status(404).json({
                success: false,
                message: "Exam not found.",
            });
        }

        // Students can only access questions during the scheduled exam
        if (req.user.role === "student") {
            const now = new Date();

            if (now < exam.startTime) {
                return res.status(403).json({
                    success: false,
                    message: "This examination has not started yet.",
                });
            }

            if (now > exam.endTime) {
                return res.status(403).json({
                    success: false,
                    message: "This examination has already ended.",
                });
            }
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

        // Never expose correct answers to students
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

        if (
            req.user.role !== "admin" &&
            exam.createdBy.toString() !== req.user.id
        ) {
            return res.status(403).json({
                success: false,
                message: "You are not allowed to update this question.",
            });
        }

        const commonFields = ["questionText", "marks"];

        commonFields.forEach((field) => {
            if (Object.prototype.hasOwnProperty.call(req.body, field)) {
                question[field] = req.body[field];
            }
        });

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

module.exports = {
    createQuestion,
    getQuestionsByExam,
    updateQuestion,
    deleteQuestion,
};
