
const API_URL = "http://localhost:5000/api";

document.addEventListener("DOMContentLoaded", function () {
    const examForm = document.getElementById("examForm");
    const examTableBody = document.getElementById("examTableBody");
    const pageMessage = document.getElementById("pageMessage");
    const submitExamButton = document.getElementById("submitExamButton");
    const logoutButton = document.getElementById("logoutButton");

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

    if (!["teacher", "admin"].includes(user.role)) {
        window.location.href = "login.html";
        return;
    }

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

    function showMessage(message, type) {
        pageMessage.textContent = message;
        pageMessage.className = `alert alert-${type} mb-3`;
    }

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

    async function apiRequest(url, options = {}) {
        const response = await fetch(url, {
            ...options,
            headers: {
                ...options.headers,
                Authorization: `Bearer ${token}`
            }
        });

        const data = await response.json().catch(() => ({}));

        if (!response.ok || data.success === false) {
            throw new Error(data.message || "Request failed.");
        }

        return data;
    }

    function formatDate(dateValue) {
        if (!dateValue) {
            return "Not available";
        }

        const date = new Date(dateValue);

        if (Number.isNaN(date.getTime())) {
            return "Not available";
        }

        return date.toLocaleString();
    }

    // Load examinations from the backend.
    async function loadExams() {
        try {
            const data = await apiRequest(`${API_URL}/exams`);

            if (!data.exams || data.exams.length === 0) {
                examTableBody.innerHTML = `
                    <tr>
                        <td colspan="6" class="text-center">
                            No examinations found. Create your first examination.
                        </td>
                    </tr>
                `;
                return;
            }

            examTableBody.innerHTML = data.exams.map(function (exam) {
                const statusClass =
                    exam.status === "published"
                        ? "success"
                        : exam.status === "completed"
                            ? "primary"
                            : "secondary";

                return `
                    <tr>
                        <td>${escapeHTML(exam.title)}</td>

                        <td>${escapeHTML(formatDate(exam.startTime))}</td>

                        <td>${escapeHTML(exam.duration)} minutes</td>

                        <td>${escapeHTML(exam.totalMarks)}</td>

                        <td>
                            <span class="badge bg-${statusClass}">
                                ${escapeHTML(exam.status)}
                            </span>
                        </td>

                        <td>
                            <div class="d-flex flex-wrap gap-2">
                                <a
                                    href="exam-details.html?examId=${encodeURIComponent(exam._id)}"
                                    class="btn btn-sm btn-primary">
                                    View Details
                                </a>

                                ${exam.status === "published" || exam.status === "completed"
                        ? `<span class="text-success align-self-center">Published</span>`
                        : `
                                        <button
                                            class="btn btn-sm btn-success publish-button"
                                            data-id="${escapeHTML(exam._id)}">
                                            Publish
                                        </button>
                                    `
                    }
                            </div>
                        </td>
                    </tr>
                `;
            }).join("");

        } catch (error) {
            examTableBody.innerHTML = `
                <tr>
                    <td colspan="6" class="text-center text-danger">
                        ${escapeHTML(error.message)}
                    </td>
                </tr>
            `;

            showMessage(error.message, "danger");
        }
    }

    // Create a new examination.
    examForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        const title = document.getElementById("title").value.trim();
        const description = document.getElementById("description").value.trim();
        const instructions = document.getElementById("instructions").value.trim();

        const duration = Number(document.getElementById("duration").value);
        const totalMarks = Number(document.getElementById("totalMarks").value);
        const passingMarks = Number(document.getElementById("passingMarks").value);

        const startTime = document.getElementById("startTime").value;
        const endTime = document.getElementById("endTime").value;

        if (!title || !duration || !totalMarks || !startTime || !endTime) {
            showMessage("Please fill in all required fields.", "danger");
            return;
        }

        if (
            !Number.isFinite(duration) ||
            !Number.isFinite(totalMarks) ||
            !Number.isFinite(passingMarks) ||
            duration <= 0 ||
            totalMarks <= 0 ||
            passingMarks < 0 ||
            passingMarks > totalMarks
        ) {
            showMessage(
                "Please enter valid duration and marks. Passing marks cannot exceed total marks.",
                "danger"
            );
            return;
        }

        if (new Date(endTime) <= new Date(startTime)) {
            showMessage("Exam end time must be later than start time.", "danger");
            return;
        }

        const examData = {
            title,
            description,
            instructions,
            duration,
            totalMarks,
            passingMarks,
            startTime: new Date(startTime).toISOString(),
            endTime: new Date(endTime).toISOString()
        };

        submitExamButton.disabled = true;
        submitExamButton.textContent = "Creating Examination...";

        try {
            const data = await apiRequest(`${API_URL}/exams`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(examData)
            });

            showMessage(
                data.message || "Examination created successfully!",
                "success"
            );

            examForm.reset();

            const formCollapse = document.getElementById("createExamForm");
            bootstrap.Collapse.getOrCreateInstance(formCollapse).hide();

            await loadExams();

        } catch (error) {
            showMessage(error.message, "danger");
        } finally {
            submitExamButton.disabled = false;
            submitExamButton.textContent = "Save Examination";
        }
    });

    // Publish an examination.
    examTableBody.addEventListener("click", async function (event) {
        const publishButton = event.target.closest(".publish-button");

        if (!publishButton) {
            return;
        }

        const examId = publishButton.dataset.id;

        if (!confirm("Are you sure you want to publish this examination?")) {
            return;
        }

        publishButton.disabled = true;
        publishButton.textContent = "Publishing...";

        try {
            const data = await apiRequest(
                `${API_URL}/exams/${encodeURIComponent(examId)}/publish`,
                {
                    method: "PATCH"
                }
            );

            showMessage(
                data.message || "Examination published successfully!",
                "success"
            );

            await loadExams();

        } catch (error) {
            showMessage(error.message, "danger");
            publishButton.disabled = false;
            publishButton.textContent = "Publish";
        }
    });

    // Initial page load.
    loadExams();
});
