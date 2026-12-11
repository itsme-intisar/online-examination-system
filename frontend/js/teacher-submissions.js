const API_URL = "https://online-examination-backend-819n.onrender.com/api";

document.addEventListener("DOMContentLoaded", function () {

    // HTML elements
    const examSelect = document.getElementById("examSelect");
    const submissionsBody = document.getElementById("submissionsBody");
    const submissionCount = document.getElementById("submissionCount");
    const pageMessage = document.getElementById("pageMessage");
    const logoutButton = document.getElementById("logoutButton");

    const teacherName = document.getElementById("teacherName");
    const dashboardLink = document.getElementById("dashboardLink");
    const backDashboardLink = document.getElementById("backDashboardLink");
    const portalLabel = document.getElementById("portalLabel");

    // Logout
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
        window.location.href =
            user && user.role === "student"
                ? "student-dashboard.html"
                : "login.html";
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

    // Display messages
    function showMessage(message, type = "info") {
        pageMessage.textContent = message;
        pageMessage.className = `alert alert-${type} mb-3`;
    }

    // Escape HTML
    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, function (character) {
            const characters = {
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#039;"
            };

            return characters[character];
        });
    }

    // Authenticated API requests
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
            throw new Error(data.message || "Something went wrong.");
        }

        return data;
    }

    // Load examinations
    async function loadExams() {
        try {
            examSelect.innerHTML =
                '<option value="">Loading examinations...</option>';

            const data = await apiRequest(`${API_URL}/exams`);

            examSelect.innerHTML =
                '<option value="">-- Select an examination --</option>';

            if (!data.exams || data.exams.length === 0) {
                examSelect.innerHTML =
                    '<option value="">No examinations found</option>';

                showMessage("No examinations were found.", "info");
                return;
            }

            data.exams.forEach(function (exam) {
                const option = document.createElement("option");

                option.value = exam._id;
                option.textContent = exam.title;

                examSelect.appendChild(option);
            });

        } catch (error) {
            examSelect.innerHTML =
                '<option value="">Failed to load examinations</option>';

            showMessage(error.message, "danger");
        }
    }

    // Format dates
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

    // Load submissions
    async function loadSubmissions(examId) {

        if (!examId) {
            submissionsBody.innerHTML = `
                <tr>
                    <td colspan="6" class="text-center">
                        Select an examination to view submissions.
                    </td>
                </tr>
            `;

            submissionCount.textContent = "0 submissions";
            return;
        }

        submissionsBody.innerHTML = `
            <tr>
                <td colspan="6" class="text-center">
                    Loading submissions...
                </td>
            </tr>
        `;

        try {
            const data = await apiRequest(
                `${API_URL}/teacher-submissions/exam/${encodeURIComponent(examId)}`
            );

            const submissions = Array.isArray(data.submissions)
                ? data.submissions
                : [];

            submissionCount.textContent =
                `${submissions.length} submission${submissions.length === 1 ? "" : "s"}`;

            if (submissions.length === 0) {
                submissionsBody.innerHTML = `
                    <tr>
                        <td colspan="6" class="text-center">
                            No students have submitted their CQ answers yet.
                        </td>
                    </tr>
                `;

                return;
            }

            submissionsBody.innerHTML = submissions.map(function (submission) {

                const studentName =
                    submission.student?.name || "Unknown student";

                const studentId =
                    submission.student?.studentId || "Not provided";

                const studentEmail =
                    submission.student?.email || "No email";

                const status = submission.status || "submitted";
                const marks = submission.marksAwarded ?? "Not graded";

                const statusClass =
                    status === "graded" ? "success" : "warning";

                return `
                    <tr>
                        <td>
                            <strong>${escapeHTML(studentName)}</strong>
                            <br>
                            <small>Student ID: ${escapeHTML(studentId)}</small>
                            <br>
                            <small>${escapeHTML(studentEmail)}</small>
                        </td>

                        <td>
                            ${escapeHTML(submission.originalFileName || "Answer PDF")}
                        </td>

                        <td>
                            ${escapeHTML(formatDate(submission.submittedAt))}
                        </td>

                        <td>
                            <span class="badge bg-${statusClass}">
                                ${escapeHTML(status)}
                            </span>
                        </td>

                        <td>${escapeHTML(marks)}</td>

                        <td>
                            <button
                                type="button"
                                class="btn btn-sm btn-primary mb-2 download-button"
                                data-id="${escapeHTML(submission._id)}">
                                Download PDF
                            </button>

                            <button
                                type="button"
                                class="btn btn-sm btn-outline-success mb-2 grade-button"
                                data-id="${escapeHTML(submission._id)}"
                                data-name="${escapeHTML(studentName)}"
                                data-marks="${escapeHTML(submission.marksAwarded ?? "")}"
                                data-feedback="${escapeHTML(submission.feedback ?? "")}">
                                ${status === "graded" ? "Edit Grade" : "Grade"}
                            </button>
                        </td>
                    </tr>
                `;
            }).join("");

        } catch (error) {
            submissionsBody.innerHTML = `
                <tr>
                    <td colspan="6" class="text-center text-danger">
                        ${escapeHTML(error.message)}
                    </td>
                </tr>
            `;

            showMessage(error.message, "danger");
        }
    }

    // Download PDF
    async function downloadPDF(submissionId) {
        try {
            const response = await fetch(
                `${API_URL}/teacher-submissions/${encodeURIComponent(submissionId)}/download`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            if (!response.ok) {
                const data = await response.json().catch(() => ({}));
                throw new Error(data.message || "PDF download failed.");
            }

            const blob = await response.blob();
            const objectURL = URL.createObjectURL(blob);

            const link = document.createElement("a");

            link.href = objectURL;
            link.download = "CQ-Submission.pdf";

            document.body.appendChild(link);
            link.click();
            link.remove();

            URL.revokeObjectURL(objectURL);

        } catch (error) {
            showMessage(error.message, "danger");
        }
    }

    // Grade submission
    async function gradeSubmission(
        submissionId,
        studentName,
        existingMarks,
        existingFeedback
    ) {

        const marksInput = prompt(
            `Enter marks awarded to ${studentName}:`,
            existingMarks
        );

        if (marksInput === null) {
            return;
        }

        if (
            marksInput.trim() === "" ||
            !Number.isFinite(Number(marksInput))
        ) {
            showMessage("Please enter a valid numeric mark.", "danger");
            return;
        }

        const feedback = prompt(
            `Enter feedback for ${studentName}:`,
            existingFeedback
        );

        if (feedback === null) {
            return;
        }

        try {
            await apiRequest(
                `${API_URL}/teacher-submissions/${encodeURIComponent(submissionId)}/grade`,
                {
                    method: "PATCH",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        marksAwarded: Number(marksInput),
                        feedback: feedback
                    })
                }
            );

            showMessage("Submission graded successfully!", "success");

            await loadSubmissions(examSelect.value);

        } catch (error) {
            showMessage(error.message, "danger");
        }
    }

    // Download and grading button events
    submissionsBody.addEventListener("click", function (event) {

        const downloadButton = event.target.closest(".download-button");
        const gradeButton = event.target.closest(".grade-button");

        if (downloadButton) {
            downloadPDF(downloadButton.dataset.id);
        }

        if (gradeButton) {
            gradeSubmission(
                gradeButton.dataset.id,
                gradeButton.dataset.name,
                gradeButton.dataset.marks,
                gradeButton.dataset.feedback
            );
        }
    });

    // Examination selection event
    examSelect.addEventListener("change", function () {
        pageMessage.textContent = "";
        pageMessage.className = "mb-3";

        loadSubmissions(examSelect.value);
    });

    // Initial loading
    loadExams();

});