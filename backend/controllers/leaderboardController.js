
const User = require("../models/User");
const Exam = require("../models/Exam");
const Question = require("../models/Question");
const MCQAttempt = require("../models/MCQAttempt");
const Submission = require("../models/Submission");

// Get leaderboard based on students' completed and fully graded exams
const getLeaderboard = async (req, res) => {
    try {
        // Get published and completed examinations
        const exams = await Exam.find({
            status: { $in: ["published", "completed"] },
        }).select("_id");

        if (exams.length === 0) {
            return res.status(200).json({
                success: true,
                leaderboard: [],
            });
        }

        const examIds = exams.map((exam) => exam._id);

        // Get questions to calculate the maximum marks for MCQ and CQ
        const questions = await Question.find({
            exam: { $in: examIds },
        }).select("exam questionType marks");

        const examMarks = {};

        questions.forEach((question) => {
            const examId = question.exam.toString();

            if (!examMarks[examId]) {
                examMarks[examId] = {
                    mcqTotal: 0,
                    cqTotal: 0,
                };
            }

            if (question.questionType === "mcq") {
                examMarks[examId].mcqTotal += question.marks;
            } else if (question.questionType === "cq") {
                examMarks[examId].cqTotal += question.marks;
            }
        });

        // Get submitted MCQ attempts
        const attempts = await MCQAttempt.find({
            exam: { $in: examIds },
            status: { $in: ["submitted", "auto-submitted"] },
        }).select("exam student marksObtained");

        // Get graded CQ submissions
        const submissions = await Submission.find({
            exam: { $in: examIds },
            status: "graded",
        }).select("exam student marksAwarded");

        // Create lookup maps for examination results
        const attemptMap = new Map();
        const submissionMap = new Map();

        attempts.forEach((attempt) => {
            const key = `${attempt.exam}_${attempt.student}`;
            attemptMap.set(key, attempt);
        });

        submissions.forEach((submission) => {
            const key = `${submission.exam}_${submission.student}`;
            submissionMap.set(key, submission);
        });

        // Get all registered students
        const students = await User.find({
            role: "student",
        }).select("_id name");

        const leaderboard = [];

        // Calculate each student's performance
        for (const student of students) {
            let totalPercentage = 0;
            let completedExams = 0;

            for (const exam of exams) {
                const examId = exam._id.toString();
                const marks = examMarks[examId];

                if (!marks) continue;

                const totalPossibleMarks =
                    marks.mcqTotal + marks.cqTotal;

                if (totalPossibleMarks <= 0) continue;

                const key = `${examId}_${student._id}`;

                const attempt = attemptMap.get(key);
                const submission = submissionMap.get(key);

                // An MCQ examination must have a submitted attempt
                if (marks.mcqTotal > 0 && !attempt) {
                    continue;
                }

                // A CQ examination must have a graded submission
                if (marks.cqTotal > 0 && !submission) {
                    continue;
                }

                const mcqMarks =
                    marks.mcqTotal > 0
                        ? Number(attempt.marksObtained || 0)
                        : 0;

                const cqMarks =
                    marks.cqTotal > 0
                        ? Number(submission.marksAwarded || 0)
                        : 0;

                const totalObtainedMarks = mcqMarks + cqMarks;

                const percentage =
                    (totalObtainedMarks / totalPossibleMarks) * 100;

                totalPercentage += percentage;
                completedExams++;
            }

            // Only include students who have completed at least one exam
            if (completedExams > 0) {
                leaderboard.push({
                    studentName: student.name,
                    examsCompleted: completedExams,
                    averageScore: Number(
                        (totalPercentage / completedExams).toFixed(2)
                    ),
                });
            }
        }

        // Sort by average score, then by completed examinations
        leaderboard.sort((a, b) => {
            if (b.averageScore !== a.averageScore) {
                return b.averageScore - a.averageScore;
            }

            return b.examsCompleted - a.examsCompleted;
        });

        // Assign rankings
        leaderboard.forEach((student, index) => {
            student.rank = index + 1;
        });

        return res.status(200).json({
            success: true,
            leaderboard,
        });
    } catch (error) {
        console.error("Leaderboard error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to load leaderboard.",
        });
    }
};

module.exports = {
    getLeaderboard,
};
