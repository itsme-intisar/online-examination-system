
// Load environment variables
require("dotenv").config();

// Import Express and Mongoose
const express = require("express");
const mongoose = require("mongoose");

// Import authentication and exam routes
const authRoutes = require("./routes/authRoutes");
const examRoutes = require("./routes/examRoutes");

// Create Express application
const app = express();

// Define server port
const PORT = process.env.PORT || 5000;

// Middleware to parse incoming JSON requests
app.use(express.json());

// Register API routes
app.use("/api/auth", authRoutes);
app.use("/api/exams", examRoutes);

// Test route
app.get("/", (req, res) => {
    res.send("Online Examination System API is running successfully!");
});

// Connect to MongoDB Atlas
mongoose
    .connect(process.env.MONGODB_URI)
    .then(() => {
        console.log("MongoDB connected successfully!");

        // Start server after database connection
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
