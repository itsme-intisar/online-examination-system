
const multer = require("multer");
const path = require("path");

// Accept PDF files only
const fileFilter = (req, file, cb) => {
    const extension = path.extname(file.originalname).toLowerCase();

    if (
        file.mimetype === "application/pdf" &&
        extension === ".pdf"
    ) {
        return cb(null, true);
    }

    cb(new Error("Only PDF files are allowed."));
};

// Store uploaded files temporarily in memory.
// The controller will upload them to Supabase.
const uploadSubmission = multer({
    storage: multer.memoryStorage(),
    fileFilter,
    limits: {
        fileSize: 10 * 1024 * 1024, // 10 MB
        files: 1,
    },
});

module.exports = uploadSubmission;
