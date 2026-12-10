const API_URL = "https://online-examination-backend-819n.onrender.com/api/mcq/teacher/results";

document.addEventListener("DOMContentLoaded", function () {
    const resultsMessage = document.getElementById("resultsMessage");
    const resultsBody = document.getElementById("teacherResultsBody");

    const totalRecordsElement = document.getElementById("totalRecords");
    const completedRecordsElement = document.getElementById("completedRecords");
    const passedRecordsElement = document.getElementById("passedRecords");

    const searchInput = document.getElementById("searchResults");
    const refreshButton = document.getElementById("refreshResultsButton");
    const logoutButton = document.getElementById("logoutButton");

    let allResults = [];

    // Get authentication information from localStorage or sessionStorage
    function getStoredValue(key) {
        return (
            localStorage.getItem(key) ||
            sessionStorage.getItem(key)
        );
    }

    const token = getStoredValue("token");
    const userData = getStoredValue("user");

    let currentUser = null;

    try {
        currentUser = userData ? JSON.parse(userData) : null;
    } catch (error) {
        currentUser = null;
    }

    // Check login and teacher/admin permissions
    if (!token || !currentUser) {
        window.location.href = "login.html";
        return;
    }

    if (!["teacher", "admin"].includes(currentUser.role)) {
        alert("Access denied. This page is only available to teachers.");
        window.location.href = "student-dashboard.html";
        return;
    }

    // Logout
    logoutButton.addEventListener("click", function () {
        localStorage.removeItem("token");
        localStorage.removeItem("user");

        sessionStorage.removeItem("token");
        sessionStorage.removeItem("user");
    });

    // Safely display text
    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, function (character) {
            const characters = {
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#039;",
            };

            return characters[character];
        });
    }

    // Format marks
    function formatMarks(obtained, possible, status) {
        if (status === "not-required") {
            return "N/A";
        }

        if (obtained === null || obtained === undefined) {
            return "Pending";
        }

        return `${obtained} / ${possible}`;
    }

    // Format percentage
    function formatPercentage(percentage) {
        if (percentage === null || percentage === undefined) {
            return "Pending";
        }

        return `${percentage}%`;
    }

    // Status labels
    function getStatusLabel(result) {
        if (result.status === "passed") {
            return '<span class="badge bg-success">Passed</span>';
        }

        if (result.status === "failed") {
            return '<span class="badge bg-danger">Failed</span>';
        }

        if (result.cqStatus === "awaiting-grading") {
            return '<span class="badge bg-warning text-dark">Awaiting CQ Grading</span>';
        }

        if (result.cqStatus === "not-submitted") {
            return '<span class="badge bg-secondary">CQ Not Submitted</span>';
        }

        if (result.mcqStatus === "in-progress") {
            return '<span class="badge bg-info text-dark">MCQ In Progress</span>';
        }

        if (result.mcqStatus === "not-started") {
            return '<span class="badge bg-secondary">MCQ Not Started</span>';
        }

        return '<span class="badge bg-warning text-dark">Pending</span>';
    }

    // Display results in the table
    function displayResults(results) {
        resultsBody.innerHTML = "";

        if (!results || results.length === 0) {
            resultsBody.innerHTML = `
                <tr>
                    <td colspan="9" class="text-center">
                        No student examination records found.
                    </td>
                </tr>
            `;
            return;
        }

        results.forEach(function (result) {
            const student = result.student || {};
            const exam = result.exam || {};

            const row = document.createElement("tr");

            row.innerHTML = `
                <td>${escapeHTML(student.name || "Unknown")}</td>

                <td>${escapeHTML(student.studentId || "N/A")}</td>

                <td>${escapeHTML(student.email || "N/A")}</td>

                <td>${escapeHTML(exam.title || "Unknown Exam")}</td>

                <td>
                    ${escapeHTML(
                formatMarks(
                    result.mcqMarksObtained,
                    result.mcqTotalPossibleMarks,
                    result.mcqStatus
                )
            )}
                </td>

                <td>
                    ${escapeHTML(
                formatMarks(
                    result.cqMarksObtained,
                    result.cqTotalPossibleMarks,
                    result.cqStatus
                )
            )}
                </td>

                <td>
                    ${escapeHTML(
                formatMarks(
                    result.totalMarksObtained,
                    exam.totalMarks,
                    null
                )
            )}
                </td>

                <td>
                    ${escapeHTML(formatPercentage(result.percentage))}
                </td>

                <td>${getStatusLabel(result)}</td>
            `;

            resultsBody.appendChild(row);
        });
    }

    // Update summary cards
    function updateSummary(results) {
        const completed = results.filter(function (result) {
            return ["passed", "failed"].includes(result.status);
        });

        const passed = results.filter(function (result) {
            return result.status === "passed";
        });

        totalRecordsElement.textContent = results.length;
        completedRecordsElement.textContent = completed.length;
        passedRecordsElement.textContent = passed.length;
    }

    // Search results
    function filterResults() {
        const searchTerm = searchInput.value.trim().toLowerCase();

        if (!searchTerm) {
            displayResults(allResults);
            return;
        }

        const filteredResults = allResults.filter(function (result) {
            const student = result.student || {};
            const exam = result.exam || {};

            return (
                String(student.name || "").toLowerCase().includes(searchTerm) ||
                String(student.studentId || "").toLowerCase().includes(searchTerm) ||
                String(student.email || "").toLowerCase().includes(searchTerm) ||
                String(exam.title || "").toLowerCase().includes(searchTerm)
            );
        });

        displayResults(filteredResults);
    }

    // Load all student results from backend
    async function loadResults() {
        resultsMessage.className = "alert alert-info";
        resultsMessage.textContent = "Loading all student results...";

        refreshButton.disabled = true;

        try {
            const response = await fetch(API_URL, {
                method: "GET",
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });

            const data = await response.json();

            if (response.status === 401) {
                resultsMessage.className = "alert alert-danger";
                resultsMessage.textContent =
                    "Your login session has expired. Please log in again.";

                localStorage.removeItem("token");
                localStorage.removeItem("user");
                sessionStorage.removeItem("token");
                sessionStorage.removeItem("user");

                setTimeout(function () {
                    window.location.href = "login.html";
                }, 1500);

                return;
            }

            if (!response.ok || !data.success) {
                throw new Error(
                    data.message || "Unable to load student results."
                );
            }

            allResults = Array.isArray(data.results)
                ? data.results
                : [];

            updateSummary(allResults);
            filterResults();

            resultsMessage.className = "alert alert-success";
            resultsMessage.textContent =
                `Successfully loaded ${allResults.length} student examination record(s).`;

            if (allResults.length === 0) {
                resultsMessage.className = "alert alert-info";
                resultsMessage.textContent =
                    "No examination attempts or CQ submissions have been recorded yet.";
            }
        } catch (error) {
            console.error("Load teacher results error:", error);

            resultsMessage.className = "alert alert-danger";
            resultsMessage.textContent =
                error.message || "Failed to load student results.";

            resultsBody.innerHTML = `
                <tr>
                    <td colspan="9" class="text-center text-danger">
                        Could not load results. Please refresh the page.
                    </td>
                </tr>
            `;
        } finally {
            refreshButton.disabled = false;
        }
    }

    searchInput.addEventListener("input", filterResults);

    refreshButton.addEventListener("click", loadResults);

    loadResults();
});