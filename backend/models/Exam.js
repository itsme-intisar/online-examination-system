
const mongoose = require("mongoose");

// Define the Exam Schema
const examSchema = new mongoose.Schema(
    {
        title: {
            type: String,
            required: true,
            trim: true,
        },

        description: {
            type: String,
            trim: true,
            default: "",
        },

        instructions: {
            type: String,
            trim: true,
            default: "",
        },

        duration: {
            type: Number,
            required: true,
            min: 1,
        },

        totalMarks: {
            type: Number,
            required: true,
            min: 1,
        },

        passingMarks: {
            type: Number,
            required: true,
            min: 0,
        },

        startTime: {
            type: Date,
            required: true,
        },

        endTime: {
            type: Date,
            required: true,
        },

        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },

        status: {
            type: String,
            enum: ["draft", "published", "completed"],
            default: "draft",
        },
    },
    {
        timestamps: true,
    }
);

// Validate exam dates and marks
examSchema.pre("validate", function () {
    if (
        this.startTime &&
        this.endTime &&
        this.endTime <= this.startTime
    ) {
        this.invalidate(
            "endTime",
            "Exam end time must be after start time."
        );
    }

    if (
        this.passingMarks !== undefined &&
        this.totalMarks !== undefined &&
        this.passingMarks > this.totalMarks
    ) {
        this.invalidate(
            "passingMarks",
            "Passing marks cannot exceed total marks."
        );
    }
});

// Create the Exam Model
const Exam = mongoose.model("Exam", examSchema);

module.exports = Exam;
