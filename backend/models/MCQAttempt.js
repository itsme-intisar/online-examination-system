
const mongoose = require("mongoose");

// Store an original copy of each question for an examination attempt
const questionSnapshotSchema = new mongoose.Schema(
    {
        questionText: {
            type: String,
            required: true,
        },

        options: {
            type: [String],
            required: true,
        },

        marks: {
            type: Number,
            required: true,
            min: 1,
        },

        negativeMarks: {
            type: Number,
            default: 0,
            min: 0,
        },

        // Kept in the database for server-side evaluation only
        correctAnswer: {
            type: String,
            required: true,
        },
    },
    {
        _id: false,
    }
);

// Store each student's MCQ examination attempt
const mcqAttemptSchema = new mongoose.Schema(
    {
        // Exam being attempted
        exam: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Exam",
            required: true,
        },

        // Student taking the exam
        student: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },

        // Student's answers and original question snapshots
        answers: [
            {
                question: {
                    type: mongoose.Schema.Types.ObjectId,
                    ref: "Question",
                    required: true,
                },

                questionSnapshot: {
                    type: questionSnapshotSchema,
                    required: true,
                },

                selectedAnswer: {
                    type: String,
                    trim: true,
                    default: null,
                },
            },
        ],

        // Attempt timing
        startedAt: {
            type: Date,
            required: true,
            default: Date.now,
        },

        expiresAt: {
            type: Date,
            required: true,
        },

        submittedAt: {
            type: Date,
            default: null,
        },

        // Examination result
        totalQuestions: {
            type: Number,
            default: 0,
            min: 0,
        },

        correctAnswers: {
            type: Number,
            default: 0,
            min: 0,
        },

        incorrectAnswers: {
            type: Number,
            default: 0,
            min: 0,
        },

        unansweredQuestions: {
            type: Number,
            default: 0,
            min: 0,
        },

        marksObtained: {
            type: Number,
            default: null,
        },

        // Attempt status
        status: {
            type: String,
            enum: ["in-progress", "submitted", "auto-submitted"],
            default: "in-progress",
        },
    },
    {
        timestamps: true,
    }
);

// A student can attempt an exam only once
mcqAttemptSchema.index(
    { exam: 1, student: 1 },
    { unique: true }
);

// Create the MCQAttempt model
const MCQAttempt = mongoose.model("MCQAttempt", mcqAttemptSchema);

module.exports = MCQAttempt;
