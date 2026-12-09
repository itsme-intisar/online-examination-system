
document.addEventListener("DOMContentLoaded", () => {
    const historyMessage = document.getElementById("historyMessage");
    const examHistoryBody = document.getElementById("examHistoryBody");
    const logoutButton = document.getElementById("logoutButton");

    const API_URL = "http://localhost:5000/api/mcq/attempts/history";

    // Get the saved authentication information.
    const token =
        localStorage.getItem("token") ||
        sessionStorage.getItem("token");

    const savedUser =
        localStorage.getItem("user") ||
        sessionStorage.getItem("user");

    // Redirect users who are not logged in.
    if (!token) {
        window.location.href = "login.html";
        return;
    }

    // Check whether the logged-in user is a student.
    try {
        const user = JSON.parse(savedUser);

        if (!user || user.role !== "student") {
            window.location.href = "login.html";
            return;
        }
    } catch (error) {
        localStorage.removeItem("user");
        sessionStorage.removeItem("user");

        window.location.href = "login.html";
        return;
    }

    // Logout functionality.
    logoutButton.addEventListener("click", (event) => {
        event.preventDefault();

        localStorage.removeItem("token");
        localStorage.removeItem("user");

        sessionStorage.removeItem("token");
        sessionStorage.removeItem("user");

        window.location.href = "login.html";
    });

    // Display messages to the student.
    function showMessage(message, type = "info") {
        historyMessage.textContent = message;
        historyMessage.className = `alert alert-${type} mb-3`;
    }

    // Format dates for display.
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

    // Format marks.
    function formatMarks(obtained, possible) {
        if (obtained === null || obtained === undefined) {
            return "Pending";
        }

        return `${obtained} / ${possible}`;
    }

    // Create a table cell safely.
    function createCell(value) {
        const cell = document.createElement("td");
        cell.textContent = value;
        return cell;
    }

    // Display examination history.
    function displayHistory(history) {
        examHistoryBody.replaceChildren();

        if (!history || history.length === 0) {
            const row = document.createElement("tr");
            const cell = document.createElement("td");

            cell.colSpan = 4;
            cell.className = "text-center text-muted py-4";
            cell.textContent = "No examination attempts or submissions found yet.";

            row.appendChild(cell);
            examHistoryBody.appendChild(row);

            return;
        }

        history.forEach((exam) => {
            const row = document.createElement("tr");

            // Exam title.
            row.appendChild(
                createCell(exam.examTitle || "Untitled Examination")
            );

            // Examination date.
            const examDate =
                exam.lastActivityAt ||
                exam.mcqSubmittedAt ||
                exam.cqSubmittedAt;

            row.appendChild(createCell(formatDate(examDate)));

            // Score breakdown.
            const scoreCell = document.createElement("td");

            const mcqScore = formatMarks(
                exam.mcqMarksObtained,
                exam.mcqTotalPossibleMarks
            );

            const cqScore = formatMarks(
                exam.cqMarksObtained,
                exam.cqTotalPossibleMarks
            );

            const totalScore = formatMarks(
                exam.totalMarksObtained,
                exam.totalPossibleMarks
            );

            scoreCell.textContent =
                `MCQ: ${mcqScore} | CQ: ${cqScore} | Total: ${totalScore}`;

            row.appendChild(scoreCell);

            // Result status.
            const statusCell = document.createElement("td");
            const statusBadge = document.createElement("span");

            const status = (exam.resultStatus || "pending").toLowerCase();

            statusBadge.className = "badge";

            if (status === "passed") {
                statusBadge.classList.add("bg-success");
                statusBadge.textContent = "Passed";
            } else if (status === "failed") {
                statusBadge.classList.add("bg-danger");
                statusBadge.textContent = "Failed";
            } else {
                statusBadge.classList.add("bg-warning", "text-dark");

                if (exam.cqStatus === "awaiting-grading") {
                    statusBadge.textContent = "Awaiting CQ Grading";
                } else {
                    statusBadge.textContent = "Pending";
                }
            }

            statusCell.appendChild(statusBadge);
            row.appendChild(statusCell);

            examHistoryBody.appendChild(row);
        });
    }

    // Fetch examination history from the backend.
    async function loadExamHistory() {
        try {
            const response = await fetch(API_URL, {
                method: "GET",
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });

            const data = await response.json();

            if (!response.ok || !data.success) {
                if (response.status === 401) {
                    showMessage(
                        "Your session has expired. Please log in again.",
                        "warning"
                    );

                    localStorage.removeItem("token");
                    sessionStorage.removeItem("token");

                    return;
                }

                throw new Error(
                    data.message || "Unable to load examination history."
                );
            }

            displayHistory(data.history);

        } catch (error) {
            console.error("Exam history error:", error);

            showMessage(
                error.message || "Something went wrong while loading history.",
                "danger"
            );

            examHistoryBody.replaceChildren();

            const row = document.createElement("tr");
            const cell = document.createElement("td");

            cell.colSpan = 4;
            cell.className = "text-center text-danger py-4";
            cell.textContent = "Failed to load examination history.";

            row.appendChild(cell);
            examHistoryBody.appendChild(row);
        }
    }

    loadExamHistory();
});
