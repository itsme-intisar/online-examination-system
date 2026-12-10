
const API_URL = "https://online-examination-backend-819n.onrender.com/api";

document.addEventListener("DOMContentLoaded", function () {

    // --------------------------------------------------
    // HTML ELEMENTS
    // --------------------------------------------------

    const teacherName = document.getElementById("teacherName");
    const welcomeName = document.getElementById("welcomeName");

    const totalExamsElement = document.getElementById("totalExams");
    const publishedExamsElement = document.getElementById("publishedExams");
    const draftExamsElement = document.getElementById("draftExams");

    const recentExamsBody = document.getElementById("recentExamsBody");
    const dashboardMessage = document.getElementById("dashboardMessage");
    const logoutButton = document.getElementById("logoutButton");

    // --------------------------------------------------
    // AUTHENTICATION
    // --------------------------------------------------

    const token =
        localStorage.getItem("token") ||
        sessionStorage.getItem("token");

    const savedUser =
        localStorage.getItem("user") ||
        sessionStorage.getItem("user");

    console.log("Teacher dashboard authentication check:");
    console.log("Current page:", window.location.href);
    console.log("Token exists:", !!token);
    console.log("Saved user:", savedUser);

    // Check whether token and user exist
    if (!token || !savedUser) {

        console.error("REDIRECT REASON: Missing token or user.");

        alert("Debug: Missing token or user.");

        window.location.href = "login.html";
        return;
    }

    let user;

    try {
        user = JSON.parse(savedUser);

    } catch (error) {

        console.error("REDIRECT REASON: Invalid saved user JSON.", error);

        alert("Debug: Unable to read saved user information.");

        logout();
        return;
    }

    // Check teacher/admin role
    console.log("Logged-in user:", user);
    console.log("User role:", user.role);

    if (!["teacher", "admin"].includes(user.role)) {

        console.error("REDIRECT REASON: Invalid user role:", user.role);

        alert("Debug: Invalid role - " + user.role);

        window.location.href = "login.html";
        return;
    }

    // --------------------------------------------------
    // DISPLAY TEACHER INFORMATION
    // --------------------------------------------------

    const name = user.name || "Teacher";

    if (teacherName) {
        teacherName.textContent = name;
    }

    if (welcomeName) {
        welcomeName.textContent = name;
    }

    // --------------------------------------------------
    // LOGOUT
    // --------------------------------------------------

    function logout() {

        localStorage.removeItem("token");
        localStorage.removeItem("user");

        sessionStorage.removeItem("token");
        sessionStorage.removeItem("user");

        window.location.href = "login.html";
    }

    if (logoutButton) {

        logoutButton.addEventListener("click", function (event) {

            event.preventDefault();

            logout();
        });
    }

    // --------------------------------------------------
    // DASHBOARD MESSAGES
    // --------------------------------------------------

    function showMessage(message, type) {

        if (!dashboardMessage) return;

        dashboardMessage.textContent = message;
        dashboardMessage.className = `alert alert-${type} mb-3`;
    }

    // --------------------------------------------------
    // PREVENT HTML INJECTION
    // --------------------------------------------------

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

    // --------------------------------------------------
    // AUTHENTICATED API REQUEST
    // --------------------------------------------------

    async function apiRequest(url) {

        const response = await fetch(url, {

            method: "GET",

            headers: {
                Authorization: `Bearer ${token}`
            }
        });

        const data = await response.json().catch(() => ({}));

        if (!response.ok || data.success === false) {

            throw new Error(
                data.message || "Failed to load dashboard information."
            );
        }

        return data;
    }

    // --------------------------------------------------
    // DISPLAY RECENT EXAMINATIONS
    // --------------------------------------------------

    function displayRecentExams(exams) {

        if (!recentExamsBody) return;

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
                status.charAt(0).toUpperCase() +
                status.slice(1)
            )}
                        </span>
                    </td>
                </tr>
            `;

        }).join("");
    }

    // --------------------------------------------------
    // LOAD DASHBOARD INFORMATION
    // --------------------------------------------------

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

            // Update dashboard summary cards
            if (totalExamsElement) {
                totalExamsElement.textContent = totalExams;
            }

            if (publishedExamsElement) {
                publishedExamsElement.textContent = publishedExams;
            }

            if (draftExamsElement) {
                draftExamsElement.textContent = draftExams;
            }

            // Sort examinations by creation date
            const sortedExams = [...exams].sort(function (a, b) {

                const dateA = new Date(
                    a.createdAt || a.startTime
                ).getTime();

                const dateB = new Date(
                    b.createdAt || b.startTime
                ).getTime();

                return dateB - dateA;
            });

            // Display five recent examinations
            const recentExams = sortedExams.slice(0, 5);

            displayRecentExams(recentExams);

            showMessage(
                "Dashboard information loaded successfully.",
                "success"
            );

        } catch (error) {

            console.error("Teacher dashboard error:", error);

            showMessage(error.message, "danger");

            if (recentExamsBody) {

                recentExamsBody.innerHTML = `
                    <tr>
                        <td colspan="4" class="text-center text-danger">
                            ${escapeHTML(error.message)}
                        </td>
                    </tr>
                `;
            }
        }
    }

    // --------------------------------------------------
    // INITIAL DASHBOARD LOADING
    // --------------------------------------------------

    loadDashboard();

});
