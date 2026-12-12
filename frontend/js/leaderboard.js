
document.addEventListener("DOMContentLoaded", () => {
    const leaderboardBody = document.getElementById("leaderboardBody");
    const leaderboardMessage = document.getElementById("leaderboardMessage");
    const logoutButton = document.getElementById("logoutButton");
    const dashboardLink = document.getElementById("dashboardLink");
    const portalLabel = document.getElementById("portalLabel");

    const API_URL = "https://online-examination-backend-819n.onrender.com/api/leaderboard";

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

        if (
            !user ||
            !["student", "teacher", "admin"].includes(user.role)
        ) {
            window.location.href = "login.html";
            return;
        }
    } catch (error) {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        sessionStorage.removeItem("token");
        sessionStorage.removeItem("user");

        window.location.href = "login.html";
        return;
    }

    // Configure navigation and portal label according to user role.
    if (user.role === "admin") {
        if (dashboardLink) {
            dashboardLink.href = "admin-dashboard.html";
        }

        if (portalLabel) {
            portalLabel.textContent = "ADMIN PORTAL";
        }
    } else if (user.role === "teacher") {
        if (dashboardLink) {
            dashboardLink.href = "teacher-dashboard.html";
        }

        if (portalLabel) {
            portalLabel.textContent = "TEACHER PORTAL";
        }
    } else {
        if (dashboardLink) {
            dashboardLink.href = "student-dashboard.html";
        }

        if (portalLabel) {
            portalLabel.textContent = "STUDENT PERFORMANCE";
        }
    }

    // Logout
    if (logoutButton) {
        logoutButton.addEventListener("click", (event) => {
            event.preventDefault();

            localStorage.removeItem("token");
            localStorage.removeItem("user");
            sessionStorage.removeItem("token");
            sessionStorage.removeItem("user");

            window.location.href = "login.html";
        });
    }

    function showMessage(message, type = "info") {
        leaderboardMessage.textContent = message;
        leaderboardMessage.className = `alert alert-${type} mb-3`;
    }

    function createCell(value) {
        const cell = document.createElement("td");
        cell.textContent = value;
        return cell;
    }

    function displayLeaderboard(students) {
        leaderboardBody.replaceChildren();

        if (!Array.isArray(students) || students.length === 0) {
            const row = document.createElement("tr");
            const cell = document.createElement("td");

            cell.colSpan = 4;
            cell.className = "text-center text-muted py-4";
            cell.textContent =
                "No completed and fully graded examinations are available for the leaderboard yet.";

            row.appendChild(cell);
            leaderboardBody.appendChild(row);
            return;
        }

        students.forEach((student) => {
            const row = document.createElement("tr");

            // Rank
            const rankCell = createCell("");

            if (student.rank === 1) {
                rankCell.textContent = "🥇 01";
                row.classList.add("leaderboard-top");
            } else if (student.rank === 2) {
                rankCell.textContent = "🥈 02";
                row.classList.add("leaderboard-top");
            } else if (student.rank === 3) {
                rankCell.textContent = "🥉 03";
                row.classList.add("leaderboard-top");
            } else {
                rankCell.textContent = String(student.rank).padStart(2, "0");
            }

            row.appendChild(rankCell);

            // Student name
            const nameCell = createCell(student.studentName || "Student");

            if (student.rank <= 3) {
                const strong = document.createElement("strong");
                strong.textContent = student.studentName || "Student";
                nameCell.textContent = "";
                nameCell.appendChild(strong);
            }

            row.appendChild(nameCell);

            // Completed examinations
            row.appendChild(createCell(student.examsCompleted));

            // Average score
            const averageScore = Number(student.averageScore);
            const scoreCell = createCell(
                `${Number.isFinite(averageScore) ? averageScore.toFixed(2) : "0.00"}%`
            );

            if (student.rank <= 3) {
                const strong = document.createElement("strong");
                strong.textContent = scoreCell.textContent;
                scoreCell.textContent = "";
                scoreCell.appendChild(strong);
            }

            row.appendChild(scoreCell);

            leaderboardBody.appendChild(row);
        });
    }

    async function loadLeaderboard() {
        showMessage("Loading leaderboard...", "info");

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
                    localStorage.removeItem("token");
                    localStorage.removeItem("user");
                    sessionStorage.removeItem("token");
                    sessionStorage.removeItem("user");

                    window.location.href = "login.html";
                    return;
                }

                throw new Error(
                    data.message || "Unable to load leaderboard."
                );
            }

            leaderboardMessage.classList.add("d-none");
            displayLeaderboard(data.leaderboard);

        } catch (error) {
            console.error("Leaderboard error:", error);

            showMessage(
                error.message ||
                "Something went wrong while loading the leaderboard.",
                "danger"
            );

            leaderboardBody.replaceChildren();

            const row = document.createElement("tr");
            const cell = document.createElement("td");

            cell.colSpan = 4;
            cell.className = "text-center text-danger py-4";
            cell.textContent = "Failed to load leaderboard.";

            row.appendChild(cell);
            leaderboardBody.appendChild(row);
        }
    }

    loadLeaderboard();
});
