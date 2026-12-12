
const mongoose = require("mongoose");

const bankQuestionSchema = new mongoose.Schema(
    {
        // The teacher who originally saved this question
        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },

        // MCQ or CQ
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

        // Four options are required for MCQ
        options: {
            type: [
                {
                    type: String,
                    trim: true,
                },
            ],
            default: [],
            validate: {
                validator: function (options) {
                    if (this.questionType === "cq") {
                        return options.length === 0;
                    }

                    return (
                        Array.isArray(options) &&
                        options.length === 4 &&
                        options.every(
                            (option) =>
                                typeof option === "string" &&
                                option.trim().length > 0
                        )
                    );
                },
                message:
                    "MCQ questions require exactly four non-empty options. CQ questions cannot have options.",
            },
        },

        // Correct answer is required for MCQ
        correctAnswer: {
            type: String,
            trim: true,
            default: undefined,
        },

        // Marks awarded for the question
        marks: {
            type: Number,
            required: true,
            min: 1,
        },

        // Negative marking applies only to MCQ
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

// Additional question validation
bankQuestionSchema.pre("validate", function () {
    if (this.questionType === "mcq") {
        if (!this.correctAnswer) {
            this.invalidate(
                "correctAnswer",
                "Correct answer is required for MCQ questions."
            );
        } else if (
            !this.options.includes(this.correctAnswer)
        ) {
            this.invalidate(
                "correctAnswer",
                "Correct answer must match one of the four options."
            );
        }
    }

    if (this.questionType === "cq") {
        if (this.correctAnswer) {
            this.invalidate(
                "correctAnswer",
                "CQ questions cannot have a correct answer."
            );
        }

        if (this.negativeMarks > 0) {
            this.invalidate(
                "negativeMarks",
                "Negative marking is not applicable to CQ questions."
            );
        }
    }
});

const BankQuestion =
    mongoose.models.BankQuestion ||
    mongoose.model("BankQuestion", bankQuestionSchema);

module.exports = BankQuestion;
