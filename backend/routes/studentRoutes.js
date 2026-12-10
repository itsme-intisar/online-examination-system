
const express = require("express");
const router = express.Router();

const {
    getAllStudents,
} = require("../controllers/studentController");

const {
    protect,
    authorize,
} = require("../middleware/authMiddleware");

// Only teachers and admins can view all students
router.get(
    "/",
    protect,
    authorize("teacher", "admin"),
    getAllStudents
);

module.exports = router;
