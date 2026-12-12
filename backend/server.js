
require("dotenv").config();

const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");

// Import routes
const authRoutes = require("./routes/authRoutes");
const examRoutes = require("./routes/examRoutes");
const questionRoutes = require("./routes/questionRoutes");
const bankQuestionRoutes = require("./routes/bankQuestionRoutes");
const submissionRoutes = require("./routes/submissionRoutes");
const teacherSubmissionRoutes = require("./routes/teacherSubmissionRoutes");
const mcqRoutes = require("./routes/mcqRoutes");
const leaderboardRoutes = require("./routes/leaderboardRoutes");
const studentRoutes = require("./routes/studentRoutes");
const adminRoutes = require("./routes/adminRoutes");

// Import automatic MCQ expiry function
const {
    autoSubmitExpiredAttempts,
} = require("./controllers/mcqController");

const app = express();

const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// Register API routes
app.use("/api/auth", authRoutes);
app.use("/api/exams", examRoutes);
app.use("/api/questions", questionRoutes);
app.use("/api/question-bank", bankQuestionRoutes);
app.use("/api/submissions", submissionRoutes);
app.use("/api/teacher-submissions", teacherSubmissionRoutes);
app.use("/api/mcq", mcqRoutes);
app.use("/api/leaderboard", leaderboardRoutes);
app.use("/api/students", studentRoutes);
app.use("/api/admin", adminRoutes);

// Test route
app.get("/", (req, res) => {
    res.send("Online Examination System API is running successfully!");
});

// Connect to MongoDB Atlas
mongoose
    .connect(process.env.MONGODB_URI)
    .then(() => {
        console.log("MongoDB connected successfully!");

        // Check for expired MCQ attempts every 10 seconds
        setInterval(async () => {
            try {
                await autoSubmitExpiredAttempts();
            } catch (error) {
                console.error(
                    "Automatic MCQ submission error:",
                    error.message
                );
            }
        }, 10000);

        console.log("MCQ automatic expiry checker started.");

        app.listen(PORT, () => {
            console.log(`Server is running on http://localhost:${PORT}`);
        });
    })
    .catch((error) => {
        console.error("MongoDB connection failed:");

        if (error.reason?.servers) {
            for (const [address, server] of error.reason.servers) {
                console.log(`\nServer: ${address}`);
                console.log("Server type:", server.type);
                console.log(
                    "Server error:",
                    server.error?.message || "No detailed error available"
                );
            }
        }

        console.error("\nFull error:", error.message);
    });
