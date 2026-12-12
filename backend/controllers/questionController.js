
const Question = require("../models/Question");
const Exam = require("../models/Exam");

// --------------------------------------------------
// OWNERSHIP PERMISSIONS
// --------------------------------------------------

function canManageExam(exam, user) {
    if (user.role === "admin") {
        return true;
    }

    if (user.role === "teacher") {
        return (
            exam.createdBy &&
            exam.createdBy.toString() === user.id.toString()
        );
    }

    return false;
}

function canManageQuestion(question, user) {
    if (user.role === "admin") {
        return true;
    }

    if (user.role === "teacher") {
        const creatorId = question.createdBy
            ? question.createdBy.toString()
            : "";

        return creatorId !== "" && creatorId === user.id.toString();
    }

    return false;
}

// --------------------------------------------------
// CREATE A NEW QUESTION (MCQ OR CQ)
// --------------------------------------------------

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

        // Teachers can add questions only to their own examinations.
        if (!canManageExam(existingExam, req.user)) {
            return res.status(403).json({
                success: false,
                message: "You can add questions only to examinations you created.",
            });
        }

        const questionData = {
            exam: existingExam._id,
            createdBy: req.user.id,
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

        return res.status(201).json({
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

        return res.status(500).json({
            success: false,
            message: "Failed to create question.",
            error: error.message,
        });
    }
};

// --------------------------------------------------
// GET ALL QUESTIONS BELONGING TO AN EXAM
// --------------------------------------------------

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

        if (
            req.user.role === "student" &&
            exam.status !== "published"
        ) {
            return res.status(404).json({
                success: false,
                message: "Exam not found.",
            });
        }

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

        let questionQuery = Question.find({ exam: examId });

        if (req.user.role === "student") {
            questionQuery = questionQuery.select("-correctAnswer");
        } else if (req.user.role === "admin") {
            questionQuery = questionQuery.populate(
                "createdBy",
                "name role"
            );
        } else if (req.user.role === "teacher") {
            questionQuery = questionQuery.populate(
                "createdBy",
                "name role"
            );
        }

        const questions = await questionQuery.sort({ createdAt: 1 });

        return res.status(200).json({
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

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve questions.",
            error: error.message,
        });
    }
};

// --------------------------------------------------
// UPDATE AN EXISTING QUESTION
// --------------------------------------------------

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

        if (!canManageQuestion(question, req.user)) {
            return res.status(403).json({
                success: false,
                message: "You can edit only questions you created. Admin can edit all questions.",
            });
        }

        const exam = await Exam.findById(question.exam);

        if (!exam) {
            return res.status(404).json({
                success: false,
                message: "Associated exam not found.",
            });
        }

        // Even the question creator cannot manage questions
        // if they are not the owner of the examination.
        if (!canManageExam(exam, req.user)) {
            return res.status(403).json({
                success: false,
                message: "You cannot edit questions in another teacher's examination.",
            });
        }

        const commonFields = ["questionText", "marks"];

        commonFields.forEach(field => {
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

            mcqFields.forEach(field => {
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

        return res.status(200).json({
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

        return res.status(500).json({
            success: false,
            message: "Failed to update question.",
            error: error.message,
        });
    }
};

// --------------------------------------------------
// DELETE AN EXISTING QUESTION
// --------------------------------------------------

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

        if (!canManageQuestion(question, req.user)) {
            return res.status(403).json({
                success: false,
                message: "You can delete only questions you created. Admin can delete all questions.",
            });
        }

        const exam = await Exam.findById(question.exam);

        if (!exam) {
            return res.status(404).json({
                success: false,
                message: "Associated exam not found.",
            });
        }

        if (!canManageExam(exam, req.user)) {
            return res.status(403).json({
                success: false,
                message: "You cannot delete questions in another teacher's examination.",
            });
        }

        await question.deleteOne();

        return res.status(200).json({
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

        return res.status(500).json({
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
