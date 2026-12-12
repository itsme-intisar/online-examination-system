
const mongoose = require("mongoose");

const User = require("../models/User");
const SystemSetting = require("../models/SystemSetting");
const Exam = require("../models/Exam");
const Submission = require("../models/Submission");
const MCQAttempt = require("../models/MCQAttempt");

// Get all students and teachers
const getAllUsers = async (req, res) => {
    try {
        const users = await User.find({
            role: { $in: ["student", "teacher"] },
        })
            .select("name studentId email role isActive createdAt")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            count: users.length,
            users,
        });
    } catch (error) {
        console.error("Get users error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve users.",
        });
    }
};

// Admin creates a student or teacher account
const createUser = async (req, res) => {
    try {
        const {
            name,
            studentId,
            email,
            password,
            role,
        } = req.body;

        if (!name || !email || !password || !role) {
            return res.status(400).json({
                success: false,
                message: "Please provide all required information.",
            });
        }

        if (!["student", "teacher"].includes(role)) {
            return res.status(400).json({
                success: false,
                message: "Only student and teacher accounts can be created.",
            });
        }

        if (role === "teacher") {
            const teacherEmailPattern =
                /^[^\s@]+\.teacher@[^\s@]+\.[^\s@]+$/i;

            if (!teacherEmailPattern.test(email.trim())) {
                return res.status(400).json({
                    success: false,
                    message:
                        "Teacher email must contain .teacher immediately before @.",
                });
            }
        }

        if (role === "student" && !studentId) {
            return res.status(400).json({
                success: false,
                message: "Student ID is required.",
            });
        }

        const existingEmail = await User.findOne({
            email: email.trim().toLowerCase(),
        });

        if (existingEmail) {
            return res.status(409).json({
                success: false,
                message: "Email is already registered.",
            });
        }

        if (role === "student") {
            const existingStudentId = await User.findOne({
                studentId: studentId.trim(),
            });

            if (existingStudentId) {
                return res.status(409).json({
                    success: false,
                    message: "Student ID is already registered.",
                });
            }
        }

        const userData = {
            name: name.trim(),
            email: email.trim().toLowerCase(),
            password,
            role,
            isActive: true,
        };

        if (role === "student") {
            userData.studentId = studentId.trim();
        }

        const user = await User.create(userData);

        return res.status(201).json({
            success: true,
            message: "User account created successfully.",
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                studentId: user.studentId,
                role: user.role,
                isActive: user.isActive,
            },
        });
    } catch (error) {
        console.error("Create user error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to create user account.",
        });
    }
};

// Activate or deactivate a student or teacher
const updateUserStatus = async (req, res) => {
    try {
        const { userId } = req.params;
        const { isActive } = req.body;

        if (!mongoose.Types.ObjectId.isValid(userId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid user ID.",
            });
        }

        if (typeof isActive !== "boolean") {
            return res.status(400).json({
                success: false,
                message: "A valid account status is required.",
            });
        }

        const user = await User.findOne({
            _id: userId,
            role: { $in: ["student", "teacher"] },
        });

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "Student or teacher account not found.",
            });
        }

        user.isActive = isActive;
        await user.save();

        return res.status(200).json({
            success: true,
            message: isActive
                ? "User account activated successfully."
                : "User account deactivated successfully.",
            user: {
                id: user._id,
                name: user.name,
                role: user.role,
                isActive: user.isActive,
            },
        });
    } catch (error) {
        console.error("Update user status error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to update account status.",
        });
    }
};

// Permanently delete an account only if it has no academic records
const deleteUser = async (req, res) => {
    try {
        const { userId } = req.params;

        if (!mongoose.Types.ObjectId.isValid(userId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid user ID.",
            });
        }

        const user = await User.findOne({
            _id: userId,
            role: { $in: ["student", "teacher"] },
        });

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "Student or teacher account not found.",
            });
        }

        let hasAcademicRecords = false;

        if (user.role === "student") {
            const [submission, attempt] = await Promise.all([
                Submission.exists({ student: user._id }),
                MCQAttempt.exists({ student: user._id }),
            ]);

            hasAcademicRecords = Boolean(submission || attempt);
        }

        if (user.role === "teacher") {
            const [exam, gradedSubmission] = await Promise.all([
                Exam.exists({ createdBy: user._id }),
                Submission.exists({ gradedBy: user._id }),
            ]);

            hasAcademicRecords = Boolean(exam || gradedSubmission);
        }

        if (hasAcademicRecords) {
            return res.status(409).json({
                success: false,
                message:
                    "This account has academic records and cannot be permanently deleted. Deactivate the account instead.",
            });
        }

        await User.deleteOne({ _id: user._id });

        return res.status(200).json({
            success: true,
            message: "User account deleted successfully.",
        });
    } catch (error) {
        console.error("Delete user error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to delete user account.",
        });
    }
};

// Get student and teacher registration settings
const getRegistrationSettings = async (req, res) => {
    try {
        let settings = await SystemSetting.findOne({ key: "main" });

        if (!settings) {
            settings = await SystemSetting.create({
                key: "main",
                maxStudents: 500,
                studentRegistrationOpen: true,
                maxTeachers: 50,
                teacherRegistrationOpen: true,
            });
        }

        const [
            registeredStudents,
            registeredTeachers,
        ] = await Promise.all([
            User.countDocuments({ role: "student" }),
            User.countDocuments({ role: "teacher" }),
        ]);

        return res.status(200).json({
            success: true,
            settings: {
                maxStudents: settings.maxStudents,
                studentRegistrationOpen:
                    settings.studentRegistrationOpen,
                registeredStudents,
                availableSeats: Math.max(
                    0,
                    settings.maxStudents - registeredStudents
                ),

                maxTeachers: settings.maxTeachers,
                teacherRegistrationOpen:
                    settings.teacherRegistrationOpen,
                registeredTeachers,
                availableTeacherSeats: Math.max(
                    0,
                    settings.maxTeachers - registeredTeachers
                ),
            },
        });
    } catch (error) {
        console.error("Get registration settings error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve registration settings.",
        });
    }
};

// Update student and teacher registration settings
const updateRegistrationSettings = async (req, res) => {
    try {
        const {
            maxStudents,
            studentRegistrationOpen,
            maxTeachers,
            teacherRegistrationOpen,
        } = req.body;

        const updates = {};

        if (maxStudents !== undefined) {
            if (
                !Number.isSafeInteger(maxStudents) ||
                maxStudents < 0
            ) {
                return res.status(400).json({
                    success: false,
                    message:
                        "Maximum students must be a non-negative whole number.",
                });
            }

            updates.maxStudents = maxStudents;
        }

        if (studentRegistrationOpen !== undefined) {
            if (typeof studentRegistrationOpen !== "boolean") {
                return res.status(400).json({
                    success: false,
                    message: "Invalid student registration setting.",
                });
            }

            updates.studentRegistrationOpen =
                studentRegistrationOpen;
        }

        if (maxTeachers !== undefined) {
            if (
                !Number.isSafeInteger(maxTeachers) ||
                maxTeachers < 0
            ) {
                return res.status(400).json({
                    success: false,
                    message:
                        "Maximum teachers must be a non-negative whole number.",
                });
            }

            updates.maxTeachers = maxTeachers;
        }

        if (teacherRegistrationOpen !== undefined) {
            if (typeof teacherRegistrationOpen !== "boolean") {
                return res.status(400).json({
                    success: false,
                    message: "Invalid teacher registration setting.",
                });
            }

            updates.teacherRegistrationOpen =
                teacherRegistrationOpen;
        }

        if (Object.keys(updates).length === 0) {
            return res.status(400).json({
                success: false,
                message: "No valid settings were provided.",
            });
        }

        // Find the existing settings document.
        // Create it with defaults if it does not exist.
        let settings = await SystemSetting.findOne({ key: "main" });

        if (!settings) {
            settings = new SystemSetting({
                key: "main",
                maxStudents: 500,
                studentRegistrationOpen: true,
                maxTeachers: 50,
                teacherRegistrationOpen: true,
            });
        }

        // Apply only the fields supplied by Admin.
        Object.assign(settings, updates);

        // Save without conflicting MongoDB update operators.
        await settings.save();

        return getRegistrationSettings(req, res);
    } catch (error) {
        console.error("Update registration settings error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to update registration settings.",
        });
    }
};

module.exports = {
    getAllUsers,
    createUser,
    updateUserStatus,
    deleteUser,
    getRegistrationSettings,
    updateRegistrationSettings,
};
