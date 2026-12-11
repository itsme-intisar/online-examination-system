
const jwt = require("jsonwebtoken");
const User = require("../models/User");

// Verify the token and retrieve the user's current account information
const protect = async (req, res, next) => {
    const authHeader = req.headers.authorization;

    // Check whether the token exists
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).json({
            success: false,
            message: "Access denied. No token provided.",
        });
    }

    const token = authHeader.split(" ")[1];

    // Check JWT configuration
    if (!process.env.JWT_SECRET) {
        console.error("JWT_SECRET is not configured.");

        return res.status(500).json({
            success: false,
            message: "Authentication configuration error.",
        });
    }

    let decoded;

    // Verify the JWT
    try {
        decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch (error) {
        return res.status(401).json({
            success: false,
            message: "Invalid or expired token.",
        });
    }

    // Check that the token contains a user ID
    if (!decoded.id) {
        return res.status(401).json({
            success: false,
            message: "Invalid authentication token.",
        });
    }

    // Verify that the account still exists and retrieve its current role
    try {
        const user = await User.findById(decoded.id).select("_id role");

        if (!user) {
            return res.status(401).json({
                success: false,
                message: "Your account no longer exists. Please log in again.",
            });
        }

        // Use current database information, not the potentially outdated JWT role
        req.user = {
            id: user._id.toString(),
            role: user.role,
        };

        next();
    } catch (error) {
        console.error("Authentication database error:", error);

        return res.status(503).json({
            success: false,
            message: "Unable to verify your account right now. Please try again.",
        });
    }
};

// Check whether the authenticated user has an allowed role
const authorize = (...allowedRoles) => {
    return (req, res, next) => {
        if (!req.user || !allowedRoles.includes(req.user.role)) {
            return res.status(403).json({
                success: false,
                message: "Access forbidden. You do not have permission.",
            });
        }

        next();
    };
};

// Export middleware functions
module.exports = {
    protect,
    authorize,
};
