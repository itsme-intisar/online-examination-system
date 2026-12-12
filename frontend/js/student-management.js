const API_URL = "https://online-examination-backend-819n.onrender.com/api";

document.addEventListener("DOMContentLoaded", function () {

    // HTML elements
    const teacherName = document.getElementById("teacherName");
    const logoutButton = document.getElementById("logoutButton");

    const dashboardLink = document.getElementById("dashboardLink");
    const backDashboardLink = document.getElementById("backDashboardLink");
    const portalLabel = document.getElementById("portalLabel");

    const pageMessage = document.getElementById("pageMessage");
    const totalStudents = document.getElementById("totalStudents");

    const studentsTableBody = document.getElementById("studentsTableBody");
    const searchInput = document.getElementById("searchInput");
    const refreshButton = document.getElementById("refreshButton");
    const displayCount = document.getElementById("displayCount");

    // Logout function
    function logout() {
        localStorage.removeItem("token");
        localStorage.removeItem("user");

        sessionStorage.removeItem("token");
        sessionStorage.removeItem("user");

        window.location.href = "login.html";
    }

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
    } catch (error) {
        logout();
        return;
    }

    if (!user || !["teacher", "admin"].includes(user.role)) {
        window.location.href = "login.html";
        return;
    }

    // Role-based interface
    if (user.role === "admin") {
        teacherName.textContent = user.name || "Admin";
        portalLabel.textContent = "ADMIN PORTAL";

        dashboardLink.href = "admin-dashboard.html";
        backDashboardLink.href = "admin-dashboard.html";
    } else {
        teacherName.textContent = user.name || "Teacher";
        portalLabel.textContent = "TEACHER PORTAL";

        dashboardLink.href = "teacher-dashboard.html";
        backDashboardLink.href = "teacher-dashboard.html";
    }

    // Logout event
    if (logoutButton) {
        logoutButton.addEventListener("click", function (event) {
            event.preventDefault();
            logout();
        });
    }

    // Store students
    let allStudents = [];

    // Show messages
    function showMessage(message, type) {
        pageMessage.textContent = message;
        pageMessage.className = `alert alert-${type}`;
    }

    // Escape HTML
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

    // Display students
    function displayStudents(students) {
        totalStudents.textContent = allStudents.length;

        displayCount.textContent =
            `Showing ${students.length} of ${allStudents.length} students`;

        if (students.length === 0) {
            studentsTableBody.innerHTML = `
                <tr>
                    <td colspan="5" class="text-center text-muted">
                        No students found.
                    </td>
                </tr>
            `;
            return;
        }

        studentsTableBody.innerHTML = students.map(function (student, index) {
            const registrationDate = student.createdAt
                ? new Date(student.createdAt).toLocaleDateString()
                : "N/A";

            return `
                <tr>
                    <td>${index + 1}</td>
                    <td>${escapeHTML(student.name || "N/A")}</td>
                    <td>${escapeHTML(student.studentId || "N/A")}</td>
                    <td>${escapeHTML(student.email || "N/A")}</td>
                    <td>${escapeHTML(registrationDate)}</td>
                </tr>
            `;
        }).join("");
    }

    // Search students
    function searchStudents() {
        const searchTerm = searchInput.value.trim().toLowerCase();

        const filteredStudents = allStudents.filter(function (student) {
            const name = String(student.name || "").toLowerCase();
            const studentId = String(student.studentId || "").toLowerCase();
            const email = String(student.email || "").toLowerCase();

            return (
                name.includes(searchTerm) ||
                studentId.includes(searchTerm) ||
                email.includes(searchTerm)
            );
        });

        displayStudents(filteredStudents);
    }

    // Load students from backend
    async function loadStudents() {
        try {
            showMessage("Loading students...", "info");

            studentsTableBody.innerHTML = `
                <tr>
                    <td colspan="5" class="text-center">
                        Loading students...
                    </td>
                </tr>
            `;

            refreshButton.disabled = true;

            const response = await fetch(`${API_URL}/students`, {
                method: "GET",
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });

            const data = await response.json().catch(() => ({}));

            if (!response.ok || data.success === false) {
                throw new Error(
                    data.message || "Unable to load students."
                );
            }

            allStudents = Array.isArray(data.students)
                ? data.students
                : [];

            displayStudents(allStudents);

            showMessage(
                `Successfully loaded ${allStudents.length} registered students.`,
                "success"
            );

        } catch (error) {
            console.error("Student loading error:", error);

            allStudents = [];

            totalStudents.textContent = "0";
            displayCount.textContent = "Showing 0 students";

            studentsTableBody.innerHTML = `
                <tr>
                    <td colspan="5" class="text-center text-danger">
                        ${escapeHTML(error.message)}
                    </td>
                </tr>
            `;

            showMessage(error.message, "danger");

        } finally {
            refreshButton.disabled = false;
        }
    }

    // Search event
    searchInput.addEventListener("input", searchStudents);

    // Refresh event
    refreshButton.addEventListener("click", loadStudents);

    // Initial loading
    loadStudents();

});