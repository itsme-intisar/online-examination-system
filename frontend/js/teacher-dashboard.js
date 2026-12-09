
const API_URL = "http://localhost:5000/api";

document.addEventListener("DOMContentLoaded", function () {

    // HTML elements
    const teacherName = document.getElementById("teacherName");
    const welcomeName = document.getElementById("welcomeName");

    const totalExamsElement = document.getElementById("totalExams");
    const publishedExamsElement = document.getElementById("publishedExams");
    const draftExamsElement = document.getElementById("draftExams");

    const recentExamsBody = document.getElementById("recentExamsBody");
    const dashboardMessage = document.getElementById("dashboardMessage");
    const logoutButton = document.getElementById("logoutButton");

    // Get authentication information
    const token =
        localStorage.getItem("token") ||
        sessionStorage.getItem("token");

    const savedUser =
        localStorage.getItem("user") ||
        sessionStorage.getItem("user");

    // Check authentication
    if (!token || !savedUser) {
        window.location.href = "login.html";
        return;
    }

    let user;

    try {
        user = JSON.parse(savedUser);
    } catch (error) {
        logout();
        return;
    }

    // Only teachers and admins can access this dashboard
    if (!["teacher", "admin"].includes(user.role)) {
        window.location.href = "login.html";
        return;
    }

    // Display teacher's name
    const name = user.name || "Teacher";

    teacherName.textContent = name;
    welcomeName.textContent = name;

    // Logout function
    function logout() {
        localStorage.removeItem("token");
        localStorage.removeItem("user");

        sessionStorage.removeItem("token");
        sessionStorage.removeItem("user");

        window.location.href = "login.html";
    }

    logoutButton.addEventListener("click", function (event) {
        event.preventDefault();
        logout();
    });

    // Show dashboard messages
    function showMessage(message, type) {
        dashboardMessage.textContent = message;
        dashboardMessage.className = `alert alert-${type} mb-3`;
    }

    // Prevent HTML injection
    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, function (character) {
            const map = {
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#039;"
            };

            return map[character];
        });
    }

    // Send authenticated API requests
    async function apiRequest(url) {
        const response = await fetch(url, {
            method: "GET",
            headers: {
                Authorization: `Bearer ${token}`
            }
        });

        const data = await response.json().catch(() => ({}));

        if (!response.ok || data.success === false) {
            throw new Error(data.message || "Failed to load dashboard information.");
        }

        return data;
    }

    // Display recent examinations
    function displayRecentExams(exams) {

        if (exams.length === 0) {
            recentExamsBody.innerHTML = `
                <tr>
                    <td colspan="4" class="text-center">
                        No examinations found. Create your first examination.
                    </td>
                </tr>
            `;
            return;
        }

        recentExamsBody.innerHTML = exams.map(function (exam) {

            let statusClass = "secondary";

            if (exam.status === "published") {
                statusClass = "success";
            } else if (exam.status === "completed") {
                statusClass = "primary";
            }

            const status = String(exam.status || "draft");

            return `
                <tr>
                    <td>${escapeHTML(exam.title)}</td>

                    <td>${escapeHTML(exam.totalMarks)}</td>

                    <td>${escapeHTML(exam.duration)} Minutes</td>

                    <td>
                        <span class="badge bg-${statusClass}">
                            ${escapeHTML(
                status.charAt(0).toUpperCase() + status.slice(1)
            )}
                        </span>
                    </td>
                </tr>
            `;

        }).join("");
    }

    // Load dashboard information from the backend
    async function loadDashboard() {

        try {
            const data = await apiRequest(`${API_URL}/exams`);

            const exams = Array.isArray(data.exams)
                ? data.exams
                : [];

            // Calculate examination statistics
            const totalExams = exams.length;

            const publishedExams = exams.filter(function (exam) {
                return exam.status === "published";
            }).length;

            const draftExams = exams.filter(function (exam) {
                return exam.status === "draft";
            }).length;

            // Update summary cards
            totalExamsElement.textContent = totalExams;
            publishedExamsElement.textContent = publishedExams;
            draftExamsElement.textContent = draftExams;

            // Sort examinations by creation date, newest first
            const sortedExams = [...exams].sort(function (a, b) {

                const dateA = new Date(a.createdAt || a.startTime).getTime();
                const dateB = new Date(b.createdAt || b.startTime).getTime();

                return dateB - dateA;
            });

            // Display the five most recent examinations
            const recentExams = sortedExams.slice(0, 5);

            displayRecentExams(recentExams);

            showMessage(
                "Dashboard information loaded successfully.",
                "success"
            );

        } catch (error) {

            console.error("Teacher dashboard error:", error);

            showMessage(error.message, "danger");

            recentExamsBody.innerHTML = `
                <tr>
                    <td colspan="4" class="text-center text-danger">
                        ${escapeHTML(error.message)}
                    </td>
                </tr>
            `;
        }
    }

    // Initial dashboard loading
    loadDashboard();

});
