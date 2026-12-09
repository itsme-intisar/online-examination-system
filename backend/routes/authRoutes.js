
const express = require("express");
const router = express.Router();

// Import authentication controllers
const {
    registerUser,
    loginUser,
} = require("../controllers/authController");

// Import authentication middleware
const { protect } = require("../middleware/authMiddleware");

// User registration route
router.post("/register", registerUser);

// User login route
router.post("/login", loginUser);

// Protected route to get logged-in user information
router.get("/profile", protect, (req, res) => {
    res.status(200).json({
        success: true,
        message: "You are authenticated!",
        user: req.user,
    });
});

// Export router
module.exports = router;
