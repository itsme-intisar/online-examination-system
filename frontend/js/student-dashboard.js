
const API_URL = "https://online-examination-backend-819n.onrender.com/api";

document.addEventListener("DOMContentLoaded", function () {
    const studentName = document.getElementById("studentName");
    const studentNavName = document.getElementById("studentNavName");

    const totalExams = document.getElementById("totalExams");
    const upcomingExams = document.getElementById("upcomingExams");
    const pastExams = document.getElementById("pastExams");

    const examTableBody = document.getElementById("examTableBody");
    const dashboardMessage = document.getElementById("dashboardMessage");
    const logoutButton = document.getElementById("logoutButton");

    // Get saved login information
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
        localStorage.clear();
        sessionStorage.clear();
        window.location.href = "login.html";
        return;
    }

    if (user.role !== "student") {
        window.location.href = "login.html";
        return;
    }

    // Display student name
    studentName.textContent = user.name || "Student";
    studentNavName.textContent = user.name || "Student";

    // Logout functionality
    logoutButton.addEventListener("click", function (event) {
        event.preventDefault();

        localStorage.removeItem("token");
        localStorage.removeItem("user");

        sessionStorage.removeItem("token");
        sessionStorage.removeItem("user");

        window.location.href = "login.html";
    });

    // Format examination date
    function formatDate(dateValue) {
        return new Date(dateValue).toLocaleString();
    }

    // Load examinations from backend
    async function loadExaminations() {
        try {
            const response = await fetch(`${API_URL}/exams`, {
                method: "GET",
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(
                    data.message || "Failed to load examinations."
                );
            }

            const exams = data.exams || [];

            const now = new Date();

            // Classify exams by their schedule
            const upcoming = exams.filter(
                exam => new Date(exam.startTime) > now
            );

            const past = exams.filter(
                exam => new Date(exam.endTime) < now
            );

            // Update overview cards
            totalExams.textContent = exams.length;
            upcomingExams.textContent = upcoming.length;
            pastExams.textContent = past.length;

            // Clear previous table content
            examTableBody.innerHTML = "";

            if (exams.length === 0) {
                examTableBody.innerHTML = `
                    <tr>
                        <td colspan="5" class="text-center">
                            No published examinations available.
                        </td>
                    </tr>
                `;
                return;
            }

            // Display examination records
            exams.forEach(exam => {
                const startTime = new Date(exam.startTime);
                const endTime = new Date(exam.endTime);

                let status;
                let action;

                if (now < startTime) {
                    status = "Upcoming";
                    action = "Not Started";
                } else if (now >= startTime && now <= endTime) {
                    status = "Ongoing";
                    action = "Take Exam";
                } else {
                    status = "Past";
                    action = "Closed";
                }

                const row = document.createElement("tr");

                const titleCell = document.createElement("td");
                titleCell.textContent = exam.title;

                const dateCell = document.createElement("td");
                dateCell.textContent = formatDate(exam.startTime);

                const durationCell = document.createElement("td");
                durationCell.textContent = `${exam.duration} Minutes`;

                const statusCell = document.createElement("td");
                statusCell.textContent = status;

                const actionCell = document.createElement("td");

                if (status === "Ongoing") {
                    const link = document.createElement("a");

                    link.href = `take-exam.html?examId=${encodeURIComponent(exam._id)}`;
                    link.className = "btn-primary-custom";
                    link.textContent = action;

                    actionCell.appendChild(link);
                } else {
                    actionCell.textContent = action;
                }

                row.appendChild(titleCell);
                row.appendChild(dateCell);
                row.appendChild(durationCell);
                row.appendChild(statusCell);
                row.appendChild(actionCell);

                examTableBody.appendChild(row);
            });

        } catch (error) {
            dashboardMessage.textContent = error.message;
            dashboardMessage.className = "text-danger mb-3";

            examTableBody.innerHTML = `
                <tr>
                    <td colspan="5" class="text-center text-danger">
                        Unable to load examinations.
                    </td>
                </tr>
            `;

            console.error("Dashboard error:", error);
        }
    }

    loadExaminations();
});
