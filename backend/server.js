
// Load environment variables
require("dotenv").config();

// Import Express and Mongoose
const express = require("express");
const mongoose = require("mongoose");

// Import authentication routes
const authRoutes = require("./routes/authRoutes");

// Create Express application
const app = express();

// Define server port
const PORT = process.env.PORT || 5000;

// Middleware to parse incoming JSON requests
app.use(express.json());

// Register authentication routes
app.use("/api/auth", authRoutes);

// Test route
app.get("/", (req, res) => {
    res.send("Online Examination System API is running successfully!");
});

// Connect to MongoDB Atlas
mongoose
    .connect(process.env.MONGODB_URI)
    .then(() => {
        console.log("MongoDB connected successfully!");

        // Start the server after database connection
        app.listen(PORT, () => {
            console.log(`Server is running on http://localhost:${PORT}`);
        });
    })
    .catch((error) => {
        console.error("MongoDB connection failed:");

        // Display the error reported by each Atlas server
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
