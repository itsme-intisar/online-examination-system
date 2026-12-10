
const express = require("express");
const router = express.Router();

const {
    getLeaderboard,
} = require("../controllers/leaderboardController");

const {
    protect,
    authorize,
} = require("../middleware/authMiddleware");

// Allow students, teachers, and admins to view the leaderboard
router.get(
    "/",
    protect,
    authorize("student", "teacher", "admin"),
    getLeaderboard
);

module.exports = router;
