
const User = require("../models/User");

// Get all registered students
const getAllStudents = async (req, res) => {
    try {
        const students = await User.find({ role: "student" })
            .select("name studentId email createdAt")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            count: students.length,
            students,
        });
    } catch (error) {
        console.error("Get all students error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve students.",
        });
    }
};

module.exports = {
    getAllStudents,
};
