
const mongoose = require("mongoose");

const questionSchema = new mongoose.Schema(
    {
        exam: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Exam",
            required: true,
        },

        // The teacher or admin who created this examination question.
        // Optional to preserve older questions without ownership records.
        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null,
        },

        questionType: {
            type: String,
            enum: ["mcq", "cq"],
            default: "mcq",
            required: true,
        },

        questionText: {
            type: String,
            required: true,
            trim: true,
        },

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

                    return (
                        Array.isArray(options) &&
                        options.length === 4 &&
                        options.every(
                            option =>
                                typeof option === "string" &&
                                option.trim().length > 0
                        )
                    );
                },
                message: "An MCQ must have exactly four non-empty options.",
            },
        },

        correctAnswer: {
            type: String,
            required: function () {
                return this.questionType === "mcq";
            },
            trim: true,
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
    },
    {
        timestamps: true,
    }
);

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

const Question =
    mongoose.models.Question ||
    mongoose.model("Question", questionSchema);

module.exports = Question;
