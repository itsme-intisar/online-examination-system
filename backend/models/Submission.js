
const mongoose = require("mongoose");

// Define the Submission Schema
const submissionSchema = new mongoose.Schema(
    {
        // Exam for which the student is submitting answers
        exam: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Exam",
            required: true,
        },

        // Student who submitted the PDF
        student: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },

        // Original name of the uploaded PDF
        originalFileName: {
            type: String,
            required: true,
        },

        // Unique name used to store the PDF on the server
        storedFileName: {
            type: String,
            required: true,
        },

        // Internal server path of the uploaded PDF
        filePath: {
            type: String,
            required: true,
        },

        // Size of the uploaded file in bytes
        fileSize: {
            type: Number,
            required: true,
            min: 1,
            max: 10 * 1024 * 1024,
        },

        // Submission time
        submittedAt: {
            type: Date,
            default: Date.now,
        },

        // Grading information
        status: {
            type: String,
            enum: ["submitted", "graded"],
            default: "submitted",
        },

        marksAwarded: {
            type: Number,
            min: 0,
            default: null,
        },

        feedback: {
            type: String,
            trim: true,
            default: "",
        },

        // Teacher or admin who graded the submission
        gradedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null,
        },

        gradedAt: {
            type: Date,
            default: null,
        },
    },
    {
        timestamps: true,
    }
);

// A student can have only one submission record per exam
submissionSchema.index(
    { exam: 1, student: 1 },
    { unique: true }
);

// Create the Submission Model
const Submission = mongoose.model("Submission", submissionSchema);

module.exports = Submission;
