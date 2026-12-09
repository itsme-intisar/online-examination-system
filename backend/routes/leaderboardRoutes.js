
const express = require("express");
const router = express.Router();

const {
    getLeaderboard,
} = require("../controllers/leaderboardController");

const {
    protect,
    authorize,
} = require("../middleware/authMiddleware");

// Get leaderboard (accessible to students)
router.get(
    "/",
    protect,
    authorize("student"),
    getLeaderboard
);

module.exports = router;
