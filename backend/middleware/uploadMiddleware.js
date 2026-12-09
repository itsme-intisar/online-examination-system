
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");

// Folder where submitted PDFs will be stored
const uploadDirectory = path.join(
    __dirname,
    "..",
    "uploads",
    "submissions"
);

// Create the folder automatically if it doesn't exist
fs.mkdirSync(uploadDirectory, { recursive: true });

// Configure where and how uploaded files are stored
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, uploadDirectory);
    },

    filename: (req, file, cb) => {
        const uniqueName = `${Date.now()}-${crypto.randomUUID()}.pdf`;
        cb(null, uniqueName);
    },
});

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

// Configure Multer
const uploadSubmission = multer({
    storage,
    fileFilter,
    limits: {
        fileSize: 10 * 1024 * 1024, // 10 MB
        files: 1,
    },
});

module.exports = uploadSubmission;
