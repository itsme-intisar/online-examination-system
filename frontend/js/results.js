
document.addEventListener("DOMContentLoaded", () => {

    const API_URL = "https://online-examination-backend-819n.onrender.com/api/mcq/attempts/history";

    // HTML elements
    const resultsMessage = document.getElementById("resultsMessage");
    const resultsTableBody = document.getElementById("resultsTableBody");

    const completedCount = document.getElementById("completedCount");
    const averageScore = document.getElementById("averageScore");
    const passedCount = document.getElementById("passedCount");

    const downloadPDFButton = document.getElementById("downloadPDFButton");
    const logoutButton = document.getElementById("logoutButton");

    // Authentication
    const token =
        localStorage.getItem("token") ||
        sessionStorage.getItem("token");

    const savedUser =
        localStorage.getItem("user") ||
        sessionStorage.getItem("user");

    if (!token || !savedUser) {
        window.location.href = "login.html";
        return;
    }

    let user;

    try {
        user = JSON.parse(savedUser);

        if (!user || user.role !== "student") {
            window.location.href = "login.html";
            return;
        }

    } catch (error) {
        window.location.href = "login.html";
        return;
    }

    // Store results for display and PDF generation
    let allResults = [];

    // Logout
    if (logoutButton) {
        logoutButton.addEventListener("click", () => {

            localStorage.removeItem("token");
            localStorage.removeItem("user");

            sessionStorage.removeItem("token");
            sessionStorage.removeItem("user");

            window.location.href = "login.html";
        });
    }

    // Display messages
    function showMessage(message, type = "info") {
        resultsMessage.textContent = message;
        resultsMessage.className = `alert alert-${type}`;
    }

    // Format marks
    function formatMarks(obtained, possible, status) {

        if (status === "not-required") {
            return "N/A";
        }

        if (obtained === null || obtained === undefined) {
            return "Pending";
        }

        return `${obtained} / ${possible ?? "N/A"}`;
    }

    // Format percentage
    function formatPercentage(percentage) {

        if (percentage === null || percentage === undefined) {
            return "Pending";
        }

        return `${percentage}%`;
    }

    // Format date
    function formatDate(dateValue) {

        if (!dateValue) {
            return "Not available";
        }

        const date = new Date(dateValue);

        if (Number.isNaN(date.getTime())) {
            return "Not available";
        }

        return date.toLocaleDateString("en-GB", {
            day: "2-digit",
            month: "short",
            year: "numeric"
        });
    }

    // Create table cell safely
    function createCell(value) {

        const cell = document.createElement("td");

        cell.textContent = value;

        return cell;
    }

    // Get readable status
    function getStatusLabel(exam) {

        if (exam.status === "passed") {
            return "Passed";
        }

        if (exam.status === "failed") {
            return "Failed";
        }

        if (exam.cqStatus === "awaiting-grading") {
            return "Awaiting CQ Grading";
        }

        if (exam.cqStatus === "not-submitted") {
            return "CQ Not Submitted";
        }

        if (exam.mcqStatus === "in-progress") {
            return "MCQ In Progress";
        }

        return "Pending";
    }

    // Display all examination results
    function displayResults(results) {

        resultsTableBody.replaceChildren();

        if (!Array.isArray(results) || results.length === 0) {

            const row = document.createElement("tr");
            const cell = document.createElement("td");

            cell.colSpan = 6;
            cell.className = "text-center text-muted py-4";
            cell.textContent = "No examination results available yet.";

            row.appendChild(cell);
            resultsTableBody.appendChild(row);

            return;
        }

        results.forEach((exam) => {

            const row = document.createElement("tr");

            row.appendChild(
                createCell(exam.exam || "Untitled Examination")
            );

            row.appendChild(
                createCell(
                    formatMarks(
                        exam.mcqMarksObtained,
                        exam.mcqTotalPossibleMarks,
                        exam.mcqStatus
                    )
                )
            );

            row.appendChild(
                createCell(
                    formatMarks(
                        exam.cqMarksObtained,
                        exam.cqTotalPossibleMarks,
                        exam.cqStatus
                    )
                )
            );

            row.appendChild(
                createCell(
                    formatMarks(
                        exam.totalMarksObtained,
                        exam.totalPossibleMarks,
                        exam.status === "pending" ? "pending" : null
                    )
                )
            );

            row.appendChild(
                createCell(formatPercentage(exam.percentage))
            );

            const statusCell = document.createElement("td");
            const badge = document.createElement("span");

            badge.className = "badge";

            if (exam.status === "passed") {

                badge.classList.add("bg-success");

            } else if (exam.status === "failed") {

                badge.classList.add("bg-danger");

            } else {

                badge.classList.add("bg-warning", "text-dark");
            }

            badge.textContent = getStatusLabel(exam);

            statusCell.appendChild(badge);
            row.appendChild(statusCell);

            resultsTableBody.appendChild(row);
        });
    }

    // Update summary cards
    function updateSummary(results) {

        const completedResults = results.filter((exam) => {

            return ["passed", "failed"].includes(exam.status);

        });

        const passedResults = results.filter((exam) => {

            return exam.status === "passed";

        });

        const average = completedResults.length > 0

            ? completedResults.reduce((total, exam) => {
                return total + Number(exam.percentage || 0);
            }, 0) / completedResults.length

            : 0;

        completedCount.textContent = completedResults.length;

        averageScore.textContent = `${average.toFixed(2)}%`;

        passedCount.textContent = passedResults.length;
    }

    // Load examination results
    async function loadResults() {

        showMessage("Loading your examination results...", "info");

        try {

            const response = await fetch(API_URL, {

                method: "GET",

                headers: {
                    Authorization: `Bearer ${token}`
                }
            });

            const data = await response.json().catch(() => ({}));

            if (!response.ok || !data.success) {

                if (response.status === 401) {

                    localStorage.removeItem("token");
                    localStorage.removeItem("user");

                    sessionStorage.removeItem("token");
                    sessionStorage.removeItem("user");

                    window.location.href = "login.html";

                    return;
                }

                throw new Error(
                    data.message || "Unable to load examination results."
                );
            }

            allResults = Array.isArray(data.history)
                ? data.history
                : [];

            displayResults(allResults);

            updateSummary(allResults);

            downloadPDFButton.disabled = allResults.length === 0;

            showMessage(
                "Your examination results have been loaded successfully.",
                "success"
            );

        } catch (error) {

            console.error("Results loading error:", error);

            showMessage(error.message, "danger");

            resultsTableBody.replaceChildren();

            const row = document.createElement("tr");
            const cell = document.createElement("td");

            cell.colSpan = 6;
            cell.className = "text-center text-danger";
            cell.textContent = "Failed to load examination results.";

            row.appendChild(cell);
            resultsTableBody.appendChild(row);

            downloadPDFButton.disabled = true;
        }
    }

    // Download examination results as PDF
    function downloadResultsPDF() {

        if (allResults.length === 0) {
            alert("There are no examination results to download.");
            return;
        }

        if (!window.jspdf || !window.jspdf.jsPDF) {
            alert("PDF library could not be loaded. Please check your internet connection.");
            return;
        }

        try {

            const { jsPDF } = window.jspdf;

            const doc = new jsPDF();

            // PDF heading
            doc.setFontSize(20);
            doc.text("ExamPortal", 14, 20);

            doc.setFontSize(15);
            doc.text("Student Examination Results", 14, 30);

            // Student information
            doc.setFontSize(10);

            doc.text(
                `Student Name: ${user.name || "Student"}`,
                14,
                40
            );

            doc.text(
                `Student ID: ${user.studentId || "Not available"}`,
                14,
                47
            );

            doc.text(
                `Email: ${user.email || "Not available"}`,
                14,
                54
            );

            doc.text(
                `Generated: ${new Date().toLocaleString()}`,
                14,
                61
            );

            // Summary information
            const completed = allResults.filter((exam) => {
                return ["passed", "failed"].includes(exam.status);
            });

            const passed = allResults.filter((exam) => {
                return exam.status === "passed";
            });

            const average = completed.length > 0
                ? completed.reduce((total, exam) => {
                    return total + Number(exam.percentage || 0);
                }, 0) / completed.length
                : 0;

            doc.setFontSize(11);

            doc.text(
                `Completed Examinations: ${completed.length}`,
                14,
                72
            );

            doc.text(
                `Average Score: ${average.toFixed(2)}%`,
                14,
                79
            );

            doc.text(
                `Examinations Passed: ${passed.length}`,
                14,
                86
            );

            // Examination results table
            const tableRows = allResults.map((exam) => {

                return [
                    exam.exam || "Untitled Examination",

                    formatMarks(
                        exam.mcqMarksObtained,
                        exam.mcqTotalPossibleMarks,
                        exam.mcqStatus
                    ),

                    formatMarks(
                        exam.cqMarksObtained,
                        exam.cqTotalPossibleMarks,
                        exam.cqStatus
                    ),

                    formatMarks(
                        exam.totalMarksObtained,
                        exam.totalPossibleMarks,
                        exam.status === "pending" ? "pending" : null
                    ),

                    formatPercentage(exam.percentage),

                    getStatusLabel(exam)
                ];
            });

            doc.autoTable({

                startY: 94,

                head: [[
                    "Examination",
                    "MCQ Marks",
                    "CQ Marks",
                    "Total Marks",
                    "Percentage",
                    "Status"
                ]],

                body: tableRows,

                theme: "grid",

                styles: {
                    fontSize: 8,
                    cellPadding: 3,
                    overflow: "linebreak"
                },

                headStyles: {
                    fillColor: [33, 37, 41]
                },

                columnStyles: {
                    0: { cellWidth: 43 },
                    1: { cellWidth: 25 },
                    2: { cellWidth: 25 },
                    3: { cellWidth: 25 },
                    4: { cellWidth: 23 },
                    5: { cellWidth: 30 }
                }
            });

            // Footer
            const pageCount = doc.internal.getNumberOfPages();

            for (let i = 1; i <= pageCount; i++) {

                doc.setPage(i);

                doc.setFontSize(8);

                doc.text(
                    `ExamPortal | Page ${i} of ${pageCount}`,
                    14,
                    doc.internal.pageSize.height - 10
                );
            }

            // Generate filename
            const safeStudentName = String(user.name || "student")
                .replace(/[^a-z0-9_-]/gi, "_");

            doc.save(`${safeStudentName}_Examination_Results.pdf`);

        } catch (error) {

            console.error("PDF generation error:", error);

            alert("Unable to generate the PDF. Please try again.");
        }
    }

    // PDF download event
    downloadPDFButton.addEventListener(
        "click",
        downloadResultsPDF
    );

    // Load results when page opens
    loadResults();

});
