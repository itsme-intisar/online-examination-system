
const mongoose = require("mongoose");

// Define the Question Schema
const questionSchema = new mongoose.Schema(
    {
        // Exam to which this question belongs
        exam: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Exam",
            required: true,
        },

        // Type of question: MCQ or CQ
        questionType: {
            type: String,
            enum: ["mcq", "cq"],
            default: "mcq",
            required: true,
        },

        // Question text
        questionText: {
            type: String,
            required: true,
            trim: true,
        },

        // Four options are required only for MCQ
        options: {
            type: [
                {
                    type: String,
                    trim: true,
                },
            ],
            required: function () {
                return this.questionType === "mcq";
            },
            validate: {
                validator: function (options) {
                    if (this.questionType === "cq") {
                        return true;
                    }

                    return Array.isArray(options) &&
                        options.length === 4 &&
                        options.every(
                            (option) =>
                                typeof option === "string" &&
                                option.trim().length > 0
                        );
                },
                message: "An MCQ must have exactly four non-empty options.",
            },
        },

        // Correct answer is required only for MCQ
        correctAnswer: {
            type: String,
            required: function () {
                return this.questionType === "mcq";
            },
            trim: true,
        },

        // Marks awarded for this question
        marks: {
            type: Number,
            required: true,
            min: 1,
        },

        // Negative marking applies to MCQ
        negativeMarks: {
            type: Number,
            default: 0,
            min: 0,
        },
    },
    {
        timestamps: true,
    }
);

// Validate that the MCQ correct answer matches one of its options
questionSchema.pre("validate", function () {
    if (
        this.questionType === "mcq" &&
        this.options &&
        this.correctAnswer &&
        !this.options.includes(this.correctAnswer)
    ) {
        this.invalidate(
            "correctAnswer",
            "Correct answer must match one of the four options."
        );
    }

    // CQ questions do not use negative marking
    if (
        this.questionType === "cq" &&
        this.negativeMarks > 0
    ) {
        this.invalidate(
            "negativeMarks",
            "Negative marking is not applicable to CQ questions."
        );
    }
});

// Create the Question Model
const Question = mongoose.model("Question", questionSchema);

module.exports = Question;
