
const express = require("express");
const router = express.Router();

const {
    getAllUsers,
    createUser,
    updateUserStatus,
    deleteUser,
    getRegistrationSettings,
    updateRegistrationSettings,
} = require("../controllers/adminController");

const {
    protect,
    authorize,
} = require("../middleware/authMiddleware");

// Every route requires Admin access
router.use(protect, authorize("admin"));

// User management
router.get("/users", getAllUsers);
router.post("/users", createUser);

// Activate or deactivate a user
router.patch("/users/:userId/status", updateUserStatus);

// Permanently delete a user
router.delete("/users/:userId", deleteUser);

// Registration settings
router.get("/settings", getRegistrationSettings);
router.put("/settings", updateRegistrationSettings);

module.exports = router;
