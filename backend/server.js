// Import Express
const express = require("express");

// Create Express application
const app = express();

// Define server port
const PORT = 5000;

// Test route
app.get("/", (req, res) => {
    res.send("Online Examination System API is running successfully!");
});

// Start server
app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});