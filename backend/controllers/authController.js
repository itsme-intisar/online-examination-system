
const User = require("../models/User");
const jwt = require("jsonwebtoken");

// Register a new student
const registerUser = async (req, res) => {
    try {
        const { name, studentId, email, password } = req.body;

        // Check required fields
        if (!name || !studentId || !email || !password) {
            return res.status(400).json({
                success: false,
                message: "Please provide name, student ID, email, and password.",
            });
        }

        // Clean and normalize input
        const cleanName = name.trim();
        const cleanStudentId = studentId.trim().toUpperCase();
        const cleanEmail = email.trim().toLowerCase();

        // Validate input
        if (!cleanName || !cleanStudentId || !cleanEmail) {
            return res.status(400).json({
                success: false,
                message: "All fields are required.",
            });
        }

        if (password.length < 6) {
            return res.status(400).json({
                success: false,
                message: "Password must be at least 6 characters long.",
            });
        }

        // Check whether the email already exists
        const existingEmail = await User.findOne({
            email: cleanEmail,
        });

        if (existingEmail) {
            return res.status(409).json({
                success: false,
                message: "An account with this email already exists.",
            });
        }

        // Check whether the student ID already exists
        const existingStudentId = await User.findOne({
            studentId: cleanStudentId,
        });

        if (existingStudentId) {
            return res.status(409).json({
                success: false,
                message: "This student ID is already registered.",
            });
        }

        // Create a new student account
        const user = new User({
            name: cleanName,
            studentId: cleanStudentId,
            email: cleanEmail,
            password,
            role: "student",
        });

        // Save user (password is hashed by the User model)
        await user.save();

        return res.status(201).json({
            success: true,
            message: "Student account registered successfully!",
            user: {
                id: user._id,
                name: user.name,
                studentId: user.studentId,
                email: user.email,
                role: user.role,
            },
        });
    } catch (error) {
        // Handle duplicate email or student ID errors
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

        // Check required fields
        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: "Please provide email and password.",
            });
        }

        // Find user by email
        const user = await User.findOne({
            email: email.trim().toLowerCase(),
        });

        if (!user) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password.",
            });
        }

        // Compare entered password with stored hashed password
        const isPasswordValid = await user.comparePassword(password);

        if (!isPasswordValid) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password.",
            });
        }

        // Check JWT secret configuration
        if (!process.env.JWT_SECRET) {
            console.error("JWT_SECRET is not configured.");

            return res.status(500).json({
                success: false,
                message: "Authentication configuration error.",
            });
        }

        // Generate JWT token
        const token = jwt.sign(
            {
                id: user._id,
                role: user.role,
            },
            process.env.JWT_SECRET,
            { expiresIn: "1d" }
        );

        // Send successful login response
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

// Export authentication functions
module.exports = {
    registerUser,
    loginUser,
};
