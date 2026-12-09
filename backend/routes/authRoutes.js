
const express = require("express");
const router = express.Router();

// Import authentication controllers
const {
    registerUser,
    loginUser,
} = require("../controllers/authController");

// Import authentication and authorization middleware
const {
    protect,
    authorize,
} = require("../middleware/authMiddleware");

// Public routes
router.post("/register", registerUser);
router.post("/login", loginUser);

// Protected route: any authenticated user
router.get("/profile", protect, (req, res) => {
    res.status(200).json({
        success: true,
        message: "You are authenticated!",
        user: req.user,
    });
});

// Admin-only test route
router.get("/admin-dashboard", protect, authorize("admin"), (req, res) => {
    res.status(200).json({
        success: true,
        message: "Welcome to the Admin Dashboard!",
        user: req.user,
    });
});

// Teacher and Admin test route
router.get(
    "/teacher-dashboard",
    protect,
    authorize("teacher", "admin"),
    (req, res) => {
        res.status(200).json({
            success: true,
            message: "Welcome to the Teacher Dashboard!",
            user: req.user,
        });
    }
);

// Student-only test route
router.get(
    "/student-dashboard",
    protect,
    authorize("student"),
    (req, res) => {
        res.status(200).json({
            success: true,
            message: "Welcome to the Student Dashboard!",
            user: req.user,
        });
    }
);

module.exports = router;
