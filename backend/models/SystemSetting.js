
const mongoose = require("mongoose");

const systemSettingSchema = new mongoose.Schema(
    {
        key: {
            type: String,
            default: "main",
            unique: true,
        },

        maxStudents: {
            type: Number,
            required: true,
            default: 500,
            min: 0,
        },

        studentRegistrationOpen: {
            type: Boolean,
            default: true,
        },

        maxTeachers: {
            type: Number,
            required: true,
            default: 50,
            min: 0,
        },

        teacherRegistrationOpen: {
            type: Boolean,
            default: true,
        },
    },
    {
        timestamps: true,
    }
);

const SystemSetting =
    mongoose.models.SystemSetting ||
    mongoose.model("SystemSetting", systemSettingSchema);

module.exports = SystemSetting;
