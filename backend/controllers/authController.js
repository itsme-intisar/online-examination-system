
const User = require("../models/User");
const SystemSetting = require("../models/SystemSetting");
const jwt = require("jsonwebtoken");

// Register a new student or teacher
const registerUser = async (req, res) => {
    try {
        const { name, studentId, email, password } = req.body;

        const requestedRole = req.body.role || "student";

        // Public registration must never create Admin accounts
        if (!["student", "teacher"].includes(requestedRole)) {
            return res.status(403).json({
                success: false,
                message: "Public registration is only available for students and teachers.",
            });
        }

        if (!name || !email || !password) {
            return res.status(400).json({
                success: false,
                message: "Please provide your name, email, and password.",
            });
        }

        if (requestedRole === "student" && !studentId) {
            return res.status(400).json({
                success: false,
                message: "Please provide your student ID.",
            });
        }

        // Validate input types
        if (
            typeof name !== "string" ||
            typeof email !== "string" ||
            typeof password !== "string" ||
            (studentId !== undefined && typeof studentId !== "string")
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid registration information.",
            });
        }

        const cleanName = name.trim();
        const cleanEmail = email.trim().toLowerCase();

        const cleanStudentId =
            requestedRole === "student"
                ? studentId.trim().toUpperCase()
                : undefined;

        if (!cleanName || !cleanEmail) {
            return res.status(400).json({
                success: false,
                message: "Name and email cannot be empty.",
            });
        }

        if (requestedRole === "student" && !cleanStudentId) {
            return res.status(400).json({
                success: false,
                message: "Student ID cannot be empty.",
            });
        }

        // Enforce teacher email format on the backend
        if (
            requestedRole === "teacher" &&
            !/^[^\s@]+\.teacher@[^\s@]+\.[^\s@]+$/i.test(cleanEmail)
        ) {
            return res.status(400).json({
                success: false,
                message: "Teacher email must contain .teacher immediately before @. Example: rahim.teacher@gmail.com",
            });
        }

        if (password.length < 6) {
            return res.status(400).json({
                success: false,
                message: "Password must be at least 6 characters long.",
            });
        }

        // Load or create main system settings
        const settings = await SystemSetting.findOneAndUpdate(
            { key: "main" },
            {
                $setOnInsert: {
                    maxStudents: 500,
                    studentRegistrationOpen: true,
                    maxTeachers: 50,
                    teacherRegistrationOpen: true,
                },
            },
            {
                new: true,
                upsert: true,
                setDefaultsOnInsert: true,
            }
        );

        // Student registration controls
        if (requestedRole === "student") {
            if (!settings.studentRegistrationOpen) {
                return res.status(403).json({
                    success: false,
                    message: "Student registration is currently closed by the Administrator.",
                });
            }

            const registeredStudents = await User.countDocuments({
                role: "student",
            });

            if (registeredStudents >= settings.maxStudents) {
                return res.status(403).json({
                    success: false,
                    message: "Student registration is full. Please contact the Administrator.",
                });
            }
        }

        // Teacher registration controls
        if (requestedRole === "teacher") {
            if (!settings.teacherRegistrationOpen) {
                return res.status(403).json({
                    success: false,
                    message: "Teacher registration is currently closed by the Administrator.",
                });
            }

            const registeredTeachers = await User.countDocuments({
                role: "teacher",
            });

            if (registeredTeachers >= settings.maxTeachers) {
                return res.status(403).json({
                    success: false,
                    message: "Teacher registration is full. Please contact the Administrator.",
                });
            }
        }

        // Check duplicate email
        const existingEmail = await User.findOne({
            email: cleanEmail,
        });

        if (existingEmail) {
            return res.status(409).json({
                success: false,
                message: "An account with this email already exists.",
            });
        }

        // Check duplicate Student ID
        if (requestedRole === "student") {
            const existingStudentId = await User.findOne({
                studentId: cleanStudentId,
            });

            if (existingStudentId) {
                return res.status(409).json({
                    success: false,
                    message: "This student ID is already registered.",
                });
            }
        }

        const userData = {
            name: cleanName,
            email: cleanEmail,
            password,
            role: requestedRole,
            isActive: true,
        };

        if (requestedRole === "student") {
            userData.studentId = cleanStudentId;
        }

        const user = new User(userData);

        await user.save();

        return res.status(201).json({
            success: true,
            message: `${requestedRole === "teacher" ? "Teacher" : "Student"} account registered successfully!`,
            user: {
                id: user._id,
                name: user.name,
                studentId: user.studentId,
                email: user.email,
                role: user.role,
                isActive: user.isActive,
            },
        });

    } catch (error) {
        if (error.code === 11000) {
            const duplicateField = Object.keys(error.keyPattern || {})[0];

            return res.status(409).json({
                success: false,
                message:
                    duplicateField === "studentId"
                        ? "This student ID is already registered."
                        : "An account with this email already exists.",
            });
        }

        console.error("Registration error:", error);

        return res.status(500).json({
            success: false,
            message: "Server error during registration.",
        });
    }
};


// Login an existing user
const loginUser = async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: "Please provide email and password.",
            });
        }

        const user = await User.findOne({
            email: email.trim().toLowerCase(),
        });

        if (!user) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password.",
            });
        }

        // Block deactivated accounts
        if (user.isActive === false) {
            return res.status(403).json({
                success: false,
                message: "Your account has been deactivated. Contact the Administrator.",
            });
        }

        const isPasswordValid = await user.comparePassword(password);

        if (!isPasswordValid) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password.",
            });
        }

        if (!process.env.JWT_SECRET) {
            console.error("JWT_SECRET is not configured.");

            return res.status(500).json({
                success: false,
                message: "Authentication configuration error.",
            });
        }

        const token = jwt.sign(
            {
                id: user._id,
                role: user.role,
            },
            process.env.JWT_SECRET,
            { expiresIn: "1d" }
        );

        return res.status(200).json({
            success: true,
            message: "Login successful!",
            token,
            user: {
                id: user._id,
                name: user.name,
                studentId: user.studentId,
                email: user.email,
                role: user.role,
                isActive: user.isActive,
            },
        });

    } catch (error) {
        console.error("Login error:", error);

        return res.status(500).json({
            success: false,
            message: "Server error during login.",
        });
    }
};


module.exports = {
    registerUser,
    loginUser,
};
