
const jwt = require("jsonwebtoken");
const User = require("../models/User");

// Verify token and retrieve current account information
const protect = async (req, res, next) => {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).json({
            success: false,
            message: "Access denied. No token provided.",
        });
    }

    const token = authHeader.split(" ")[1];

    if (!process.env.JWT_SECRET) {
        console.error("JWT_SECRET is not configured.");

        return res.status(500).json({
            success: false,
            message: "Authentication configuration error.",
        });
    }

    let decoded;

    try {
        decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch (error) {
        return res.status(401).json({
            success: false,
            message: "Invalid or expired token.",
        });
    }

    if (!decoded.id) {
        return res.status(401).json({
            success: false,
            message: "Invalid authentication token.",
        });
    }

    try {
        const user = await User.findById(decoded.id)
            .select("_id role isActive");

        if (!user) {
            return res.status(401).json({
                success: false,
                message: "Your account no longer exists. Please log in again.",
            });
        }

        // Block deactivated accounts
        if (user.isActive === false) {
            return res.status(403).json({
                success: false,
                message: "Your account has been deactivated. Please contact the Administrator.",
            });
        }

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

// Check allowed roles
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

module.exports = {
    protect,
    authorize,
};
