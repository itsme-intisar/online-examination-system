
document.addEventListener("DOMContentLoaded", () => {

    const API_BASE = "https://online-examination-backend-819n.onrender.com/api";

    const STUDENT_RESULTS_URL = `${API_BASE}/mcq/attempts/history`;
    const STAFF_RESULTS_URL = `${API_BASE}/mcq/teacher/results`;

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

        if (!user || !["student", "teacher", "admin"].includes(user.role)) {
            window.location.href = "login.html";
            return;
        }

    } catch (error) {
        window.location.href = "login.html";
        return;
    }

    // Common HTML elements
    const resultsMessage = document.getElementById("resultsMessage");
    const logoutButton = document.getElementById("logoutButton");

    const dashboardLink = document.getElementById("dashboardLink");
    const navbarBrand = document.getElementById("navbarBrand");
    const backDashboardLink = document.getElementById("backDashboardLink");

    const examHistoryLink = document.getElementById("examHistoryLink");
    const viewHistoryButton = document.getElementById("viewHistoryButton");

    const portalLabel = document.getElementById("portalLabel");
    const resultsDescription = document.getElementById("resultsDescription");

    const studentResultsSection = document.getElementById("studentResultsSection");
    const staffResultsSection = document.getElementById("staffResultsSection");

    // Student elements
    const resultsTableBody = document.getElementById("resultsTableBody");

    const completedCount = document.getElementById("completedCount");
    const averageScore = document.getElementById("averageScore");
    const passedCount = document.getElementById("passedCount");

    const downloadPDFButton = document.getElementById("downloadPDFButton");

    // Admin/Teacher elements
    const examFilter = document.getElementById("examFilter");
    const studentSearch = document.getElementById("studentSearch");

    const staffResultsTableBody = document.getElementById("staffResultsTableBody");

    const staffTotalCount = document.getElementById("staffTotalCount");
    const staffPassedCount = document.getElementById("staffPassedCount");
    const staffFailedCount = document.getElementById("staffFailedCount");

    // Store results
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

    // Configure navigation and page based on role
    function configurePage() {

        if (user.role === "admin" || user.role === "teacher") {

            const isAdmin = user.role === "admin";

            const dashboardPage = isAdmin
                ? "admin-dashboard.html"
                : "teacher-dashboard.html";

            if (dashboardLink) {
                dashboardLink.href = dashboardPage;
            }

            if (navbarBrand) {
                navbarBrand.href = dashboardPage;
            }

            if (backDashboardLink) {
                backDashboardLink.href = dashboardPage;
            }

            if (portalLabel) {
                portalLabel.textContent = isAdmin
                    ? "ADMIN PORTAL"
                    : "TEACHER PORTAL";

                portalLabel.className = isAdmin
                    ? "badge bg-danger"
                    : "badge bg-primary";
            }

            if (resultsDescription) {
                resultsDescription.textContent =
                    "View and monitor examination results for all students.";
            }

            // Staff do not need the student's personal exam history page.
            if (examHistoryLink) {
                examHistoryLink.style.display = "none";
            }

            if (viewHistoryButton) {
                viewHistoryButton.style.display = "none";
            }

            if (studentResultsSection) {
                studentResultsSection.style.display = "none";
            }

            if (staffResultsSection) {
                staffResultsSection.style.display = "block";
            }

            if (staffResultsTableBody) {
                staffResultsTableBody.colSpan = 8;
            }

        } else {

            if (dashboardLink) {
                dashboardLink.href = "student-dashboard.html";
            }

            if (navbarBrand) {
                navbarBrand.href = "student-dashboard.html";
            }

            if (backDashboardLink) {
                backDashboardLink.href = "student-dashboard.html";
            }

            if (portalLabel) {
                portalLabel.textContent = "STUDENT PORTAL";
                portalLabel.className = "badge bg-primary";
            }

            if (resultsDescription) {
                resultsDescription.textContent =
                    "View your MCQ and CQ examination performance.";
            }

            if (studentResultsSection) {
                studentResultsSection.style.display = "block";
            }

            if (staffResultsSection) {
                staffResultsSection.style.display = "none";
            }
        }
    }

    configurePage();

    // Display messages
    function showMessage(message, type = "info") {

        if (!resultsMessage) return;

        resultsMessage.textContent = message;
        resultsMessage.className = `alert alert-${type}`;
    }

    // Clear authentication and redirect
    function handleUnauthorized() {

        localStorage.removeItem("token");
        localStorage.removeItem("user");

        sessionStorage.removeItem("token");
        sessionStorage.removeItem("user");

        window.location.href = "login.html";
    }

    // Common API request
    async function apiRequest(url) {

        const response = await fetch(url, {

            method: "GET",

            headers: {
                Authorization: `Bearer ${token}`
            }
        });

        const data = await response.json().catch(() => ({}));

        if (response.status === 401) {
            handleUnauthorized();
            throw new Error("Your session has expired. Please log in again.");
        }

        if (!response.ok || !data.success) {

            throw new Error(
                data.message || "Unable to load examination results."
            );
        }

        return data;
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

    // Create table cell safely
    function createCell(value) {

        const cell = document.createElement("td");

        cell.textContent =
            value === null || value === undefined
                ? "N/A"
                : String(value);

        return cell;
    }

    // Get readable result status
    function getStatusLabel(result) {

        if (result.status === "passed") {
            return "Passed";
        }

        if (result.status === "failed") {
            return "Failed";
        }

        if (result.cqStatus === "awaiting-grading") {
            return "Awaiting CQ Grading";
        }

        if (result.cqStatus === "not-submitted") {
            return "CQ Not Submitted";
        }

        if (result.mcqStatus === "in-progress") {
            return "MCQ In Progress";
        }

        if (result.mcqStatus === "not-started") {
            return "MCQ Not Started";
        }

        return "Pending";
    }

    // Create result status badge
    function createStatusBadge(result) {

        const badge = document.createElement("span");

        badge.className = "badge";

        if (result.status === "passed") {

            badge.classList.add("bg-success");

        } else if (result.status === "failed") {

            badge.classList.add("bg-danger");

        } else {

            badge.classList.add("bg-warning", "text-dark");
        }

        badge.textContent = getStatusLabel(result);

        return badge;
    }

    // Display empty table message
    function displayEmptyRow(tableBody, columnCount, message) {

        tableBody.replaceChildren();

        const row = document.createElement("tr");
        const cell = document.createElement("td");

        cell.colSpan = columnCount;
        cell.className = "text-center text-muted py-4";
        cell.textContent = message;

        row.appendChild(cell);
        tableBody.appendChild(row);
    }

    // ==========================================
    // STUDENT RESULTS
    // ==========================================

    function displayStudentResults(results) {

        if (!resultsTableBody) return;

        resultsTableBody.replaceChildren();

        if (!Array.isArray(results) || results.length === 0) {

            displayEmptyRow(
                resultsTableBody,
                6,
                "No examination results available yet."
            );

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

            statusCell.appendChild(createStatusBadge(exam));

            row.appendChild(statusCell);

            resultsTableBody.appendChild(row);
        });
    }

    // Update student summary
    function updateStudentSummary(results) {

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

        if (completedCount) {
            completedCount.textContent = completedResults.length;
        }

        if (averageScore) {
            averageScore.textContent = `${average.toFixed(2)}%`;
        }

        if (passedCount) {
            passedCount.textContent = passedResults.length;
        }
    }

    // Load student results
    async function loadStudentResults() {

        showMessage("Loading your examination results...", "info");

        try {

            const data = await apiRequest(STUDENT_RESULTS_URL);

            allResults = Array.isArray(data.history)
                ? data.history
                : [];

            displayStudentResults(allResults);

            updateStudentSummary(allResults);

            if (downloadPDFButton) {
                downloadPDFButton.disabled = allResults.length === 0;
            }

            showMessage(
                "Your examination results have been loaded successfully.",
                "success"
            );

        } catch (error) {

            console.error("Student results loading error:", error);

            if (error.message.includes("session has expired")) {
                return;
            }

            showMessage(error.message, "danger");

            displayEmptyRow(
                resultsTableBody,
                6,
                "Failed to load examination results."
            );

            if (downloadPDFButton) {
                downloadPDFButton.disabled = true;
            }
        }
    }

    // ==========================================
    // ADMIN AND TEACHER RESULTS
    // ==========================================

    // Load examination filter options
    function populateExamFilter(results) {

        if (!examFilter) return;

        const selectedValue = examFilter.value || "all";

        const exams = new Map();

        results.forEach((result) => {

            if (result.exam && result.exam.id) {

                exams.set(
                    String(result.exam.id),
                    result.exam.title || "Untitled Examination"
                );
            }
        });

        examFilter.replaceChildren();

        const allOption = document.createElement("option");

        allOption.value = "all";
        allOption.textContent = "All Examinations";

        examFilter.appendChild(allOption);

        const sortedExams = Array.from(exams.entries()).sort((a, b) => {
            return a[1].localeCompare(b[1]);
        });

        sortedExams.forEach(([id, title]) => {

            const option = document.createElement("option");

            option.value = id;
            option.textContent = title;

            examFilter.appendChild(option);
        });

        if (exams.has(selectedValue)) {
            examFilter.value = selectedValue;
        } else {
            examFilter.value = "all";
        }
    }

    // Filter results
    function getFilteredStaffResults() {

        const selectedExam = examFilter
            ? examFilter.value
            : "all";

        const searchTerm = studentSearch
            ? studentSearch.value.trim().toLowerCase()
            : "";

        return allResults.filter((result) => {

            const examMatches =
                selectedExam === "all" ||
                String(result.exam?.id) === selectedExam;

            const student = result.student || {};

            const studentMatches =
                !searchTerm ||
                String(student.name || "").toLowerCase().includes(searchTerm) ||
                String(student.studentId || "").toLowerCase().includes(searchTerm) ||
                String(student.email || "").toLowerCase().includes(searchTerm);

            return examMatches && studentMatches;
        });
    }

    // Display staff results
    function displayStaffResults(results) {

        if (!staffResultsTableBody) return;

        staffResultsTableBody.replaceChildren();

        if (!Array.isArray(results) || results.length === 0) {

            displayEmptyRow(
                staffResultsTableBody,
                8,
                "No student results match your selection."
            );

            return;
        }

        results.forEach((result) => {

            const row = document.createElement("tr");

            const student = result.student || {};
            const exam = result.exam || {};

            row.appendChild(
                createCell(student.name || "Unknown Student")
            );

            row.appendChild(
                createCell(student.studentId || "N/A")
            );

            row.appendChild(
                createCell(exam.title || "Untitled Examination")
            );

            row.appendChild(
                createCell(
                    formatMarks(
                        result.mcqMarksObtained,
                        result.mcqTotalPossibleMarks,
                        result.mcqStatus
                    )
                )
            );

            row.appendChild(
                createCell(
                    formatMarks(
                        result.cqMarksObtained,
                        result.cqTotalPossibleMarks,
                        result.cqStatus
                    )
                )
            );

            row.appendChild(
                createCell(
                    formatMarks(
                        result.totalMarksObtained,
                        exam.totalMarks,
                        result.status === "pending" ? "pending" : null
                    )
                )
            );

            row.appendChild(
                createCell(formatPercentage(result.percentage))
            );

            const statusCell = document.createElement("td");

            statusCell.appendChild(createStatusBadge(result));

            row.appendChild(statusCell);

            staffResultsTableBody.appendChild(row);
        });
    }

    // Update staff summary cards
    function updateStaffSummary(results) {

        const passed = results.filter((result) => {
            return result.status === "passed";
        });

        const failed = results.filter((result) => {
            return result.status === "failed";
        });

        if (staffTotalCount) {
            staffTotalCount.textContent = results.length;
        }

        if (staffPassedCount) {
            staffPassedCount.textContent = passed.length;
        }

        if (staffFailedCount) {
            staffFailedCount.textContent = failed.length;
        }
    }

    // Apply filters and refresh the staff table
    function applyStaffFilters() {

        const filteredResults = getFilteredStaffResults();

        displayStaffResults(filteredResults);

        updateStaffSummary(filteredResults);
    }

    // Load all student results for Admin/Teacher
    async function loadStaffResults() {

        showMessage("Loading all student examination results...", "info");

        try {

            const data = await apiRequest(STAFF_RESULTS_URL);

            allResults = Array.isArray(data.results)
                ? data.results
                : [];

            populateExamFilter(allResults);

            applyStaffFilters();

            showMessage(
                "All student examination results have been loaded successfully.",
                "success"
            );

        } catch (error) {

            console.error("Staff results loading error:", error);

            if (error.message.includes("session has expired")) {
                return;
            }

            showMessage(error.message, "danger");

            displayEmptyRow(
                staffResultsTableBody,
                8,
                "Failed to load student examination results."
            );

            updateStaffSummary([]);
        }
    }

    // Staff filter events
    if (examFilter) {
        examFilter.addEventListener("change", applyStaffFilters);
    }

    if (studentSearch) {
        studentSearch.addEventListener("input", applyStaffFilters);
    }

    // ==========================================
    // STUDENT PDF DOWNLOAD
    // ==========================================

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

            doc.setFontSize(20);
            doc.text("ExamPortal", 14, 20);

            doc.setFontSize(15);
            doc.text("Student Examination Results", 14, 30);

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

            const safeStudentName = String(user.name || "student")
                .replace(/[^a-z0-9_-]/gi, "_");

            doc.save(`${safeStudentName}_Examination_Results.pdf`);

        } catch (error) {

            console.error("PDF generation error:", error);

            alert("Unable to generate the PDF. Please try again.");
        }
    }

    if (downloadPDFButton) {

        downloadPDFButton.addEventListener(
            "click",
            downloadResultsPDF
        );
    }

    // ==========================================
    // INITIAL PAGE LOAD
    // ==========================================

    if (user.role === "student") {

        loadStudentResults();

    } else {

        loadStaffResults();
    }

});
