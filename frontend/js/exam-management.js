
const API_URL = "https://online-examination-backend-819n.onrender.com/api";

document.addEventListener("DOMContentLoaded", function () {
    const examTableBody = document.getElementById("examTableBody");
    const pageMessage = document.getElementById("pageMessage");
    const examForm = document.getElementById("examForm");
    const editExamPanel = document.getElementById("editExamPanel");
    const fullEditFields = document.getElementById("fullEditFields");
    const examSearch = document.getElementById("examSearch");
    const refreshExamsButton = document.getElementById("refreshExamsButton");
    const cancelEditButton = document.getElementById("cancelEditButton");
    const submitExamButton = document.getElementById("submitExamButton");
    const logoutButton = document.getElementById("logoutButton");
    const dashboardLink = document.getElementById("dashboardLink");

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

    if (user.role === "admin") {
        dashboardLink.href = "admin-dashboard.html";
    } else {
        dashboardLink.href = "teacher-dashboard.html";
    }

    let allExams = [];
    let editingExamId = null;
    let editingExamStatus = null;

    // --------------------------------------------------
    // AUTHENTICATION
    // --------------------------------------------------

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

    // --------------------------------------------------
    // COMMON HELPERS
    // --------------------------------------------------

    function showMessage(message, type) {
        pageMessage.textContent = message;
        pageMessage.className = `alert alert-${type} mb-3`;

        pageMessage.scrollIntoView({
            behavior: "smooth",
            block: "nearest"
        });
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

    function getCreatorId(exam) {
        const creator = exam?.createdBy;

        if (creator && typeof creator === "object") {
            return String(
                creator._id ||
                creator.id ||
                creator.$oid ||
                ""
            );
        }

        return String(creator || "");
    }

    function getCurrentUserId() {
        return String(user._id || user.id || "");
    }

    // Admin can manage every exam.
    // Teachers can manage only exams they created.
    function canManageExam(exam) {
        if (user.role === "admin") {
            return true;
        }

        if (user.role === "teacher") {
            const creatorId = getCreatorId(exam);
            const currentUserId = getCurrentUserId();

            return Boolean(
                creatorId &&
                currentUserId &&
                creatorId === currentUserId
            );
        }

        return false;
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

    function formatDateForInput(dateValue) {
        if (!dateValue) {
            return "";
        }

        const date = new Date(dateValue);

        if (Number.isNaN(date.getTime())) {
            return "";
        }

        const localDate = new Date(
            date.getTime() - date.getTimezoneOffset() * 60000
        );

        return localDate.toISOString().slice(0, 16);
    }

    // --------------------------------------------------
    // LOAD EXAMINATIONS
    // --------------------------------------------------

    async function loadExams() {
        examTableBody.innerHTML = `
            <tr>
                <td colspan="6" class="text-center">
                    Loading examinations...
                </td>
            </tr>
        `;

        refreshExamsButton.disabled = true;

        try {
            const data = await apiRequest(`${API_URL}/exams`);

            allExams = data.exams || [];

            displayExams();

        } catch (error) {
            examTableBody.innerHTML = `
                <tr>
                    <td colspan="6" class="text-center text-danger">
                        ${escapeHTML(error.message)}
                    </td>
                </tr>
            `;

        } finally {
            refreshExamsButton.disabled = false;
        }
    }

    function displayExams() {
        const searchTerm = examSearch.value.trim().toLowerCase();

        const filteredExams = allExams.filter(function (exam) {
            return String(exam.title || "")
                .toLowerCase()
                .includes(searchTerm);
        });

        if (filteredExams.length === 0) {
            examTableBody.innerHTML = `
                <tr>
                    <td colspan="6" class="text-center">
                        No examinations found.
                    </td>
                </tr>
            `;

            return;
        }

        examTableBody.innerHTML = filteredExams.map(function (exam) {
            const isPublished = exam.status === "published";
            const canManage = canManageExam(exam);

            const creator = exam.createdBy;
            const creatorName =
                creator && typeof creator === "object"
                    ? creator.name || "Unknown"
                    : "Unknown";

            return `
                <tr>
                    <td>
                        <strong>${escapeHTML(exam.title)}</strong>
                        <br>
                        <small class="text-muted">
                            Created by: ${escapeHTML(creatorName)}
                            ${canManage && user.role === "teacher"
                    ? "(Your examination)"
                    : ""}
                        </small>
                    </td>

                    <td>
                        ${escapeHTML(formatDate(exam.startTime))}
                    </td>

                    <td>
                        ${escapeHTML(exam.duration)} minutes
                    </td>

                    <td>
                        ${escapeHTML(exam.totalMarks)}
                    </td>

                    <td>
                        <span class="badge ${isPublished ? "bg-success" : "bg-secondary"}">
                            ${isPublished ? "Published" : "Draft"}
                        </span>
                    </td>

                    <td>
                        <div class="d-flex flex-wrap gap-2">

                            <a
                                href="exam-details.html?examId=${encodeURIComponent(exam._id)}"
                                class="btn btn-sm btn-info text-white">
                                View Details
                            </a>

                            ${canManage
                    ? `
                                    <button
                                        type="button"
                                        class="btn btn-sm btn-warning edit-exam-button"
                                        data-id="${escapeHTML(exam._id)}">
                                        ${isPublished ? "Rename" : "Edit"}
                                    </button>

                                    ${!isPublished
                        ? `
                                            <button
                                                type="button"
                                                class="btn btn-sm btn-success publish-exam-button"
                                                data-id="${escapeHTML(exam._id)}">
                                                Publish
                                            </button>
                                        `
                        : ""
                    }

                                    <button
                                        type="button"
                                        class="btn btn-sm btn-danger delete-exam-button"
                                        data-id="${escapeHTML(exam._id)}">
                                        Delete
                                    </button>
                                `
                    : `
                                    <span class="badge bg-secondary align-self-center">
                                        View only
                                    </span>
                                `
                }

                        </div>
                    </td>
                </tr>
            `;
        }).join("");

        attachExamActionListeners();
    }

    function attachExamActionListeners() {
        document.querySelectorAll(".edit-exam-button")
            .forEach(function (button) {
                button.addEventListener("click", function () {
                    editExam(button.dataset.id);
                });
            });

        document.querySelectorAll(".publish-exam-button")
            .forEach(function (button) {
                button.addEventListener("click", function () {
                    publishExam(button.dataset.id, button);
                });
            });

        document.querySelectorAll(".delete-exam-button")
            .forEach(function (button) {
                button.addEventListener("click", function () {
                    deleteExam(button.dataset.id, button);
                });
            });
    }

    // --------------------------------------------------
    // EDIT OR RENAME EXAMINATION
    // --------------------------------------------------

    async function editExam(examId) {
        const listedExam = allExams.find(
            exam => String(exam._id) === String(examId)
        );

        if (!listedExam || !canManageExam(listedExam)) {
            showMessage(
                "You can edit only examinations created by you.",
                "danger"
            );
            return;
        }

        try {
            const data = await apiRequest(
                `${API_URL}/exams/${encodeURIComponent(examId)}`
            );

            const exam = data.exam;

            if (!exam) {
                throw new Error("Examination not found.");
            }

            if (!canManageExam(exam)) {
                throw new Error(
                    "You can edit only examinations created by you."
                );
            }

            editingExamId = examId;
            editingExamStatus = exam.status;

            document.getElementById("title").value = exam.title || "";

            const isPublished = exam.status === "published";

            fullEditFields.style.display = isPublished ? "none" : "block";

            document.getElementById("examFormHeading").textContent =
                isPublished
                    ? "Rename Published Examination"
                    : "Edit Examination";

            document.getElementById("description").value =
                exam.description || "";

            document.getElementById("instructions").value =
                exam.instructions || "";

            document.getElementById("duration").value =
                exam.duration ?? "";

            document.getElementById("totalMarks").value =
                exam.totalMarks ?? "";

            document.getElementById("passingMarks").value =
                exam.passingMarks ?? "";

            document.getElementById("startTime").value =
                formatDateForInput(exam.startTime);

            document.getElementById("endTime").value =
                formatDateForInput(exam.endTime);

            submitExamButton.textContent =
                isPublished ? "Save New Exam Name" : "Save Changes";

            editExamPanel.style.display = "block";

            editExamPanel.scrollIntoView({
                behavior: "smooth",
                block: "start"
            });

        } catch (error) {
            showMessage(error.message, "danger");
        }
    }

    examForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        if (!editingExamId) {
            showMessage("Please select an examination to edit.", "danger");
            return;
        }

        const selectedExam = allExams.find(
            exam => String(exam._id) === String(editingExamId)
        );

        if (!selectedExam || !canManageExam(selectedExam)) {
            showMessage(
                "You can edit only examinations created by you.",
                "danger"
            );
            closeEditForm();
            return;
        }

        const title = document.getElementById("title").value.trim();

        if (!title) {
            showMessage("Exam title is required.", "danger");
            return;
        }

        let examData = { title };

        if (editingExamStatus !== "published") {
            const description =
                document.getElementById("description").value.trim();

            const instructions =
                document.getElementById("instructions").value.trim();

            const duration =
                Number(document.getElementById("duration").value);

            const totalMarks =
                Number(document.getElementById("totalMarks").value);

            const passingMarks =
                Number(document.getElementById("passingMarks").value);

            const startTime =
                document.getElementById("startTime").value;

            const endTime =
                document.getElementById("endTime").value;

            if (
                !Number.isSafeInteger(duration) ||
                duration <= 0 ||
                !Number.isFinite(totalMarks) ||
                totalMarks <= 0 ||
                !Number.isFinite(passingMarks) ||
                passingMarks < 0 ||
                passingMarks > totalMarks
            ) {
                showMessage(
                    "Please enter valid duration and marks.",
                    "danger"
                );
                return;
            }

            if (
                !startTime ||
                !endTime ||
                new Date(endTime) <= new Date(startTime)
            ) {
                showMessage(
                    "Exam end time must be later than exam start time.",
                    "danger"
                );
                return;
            }

            examData = {
                title,
                description,
                instructions,
                duration,
                totalMarks,
                passingMarks,
                startTime: new Date(startTime).toISOString(),
                endTime: new Date(endTime).toISOString()
            };
        }

        submitExamButton.disabled = true;
        submitExamButton.textContent = "Saving...";

        try {
            const data = await apiRequest(
                `${API_URL}/exams/${encodeURIComponent(editingExamId)}`,
                {
                    method: "PUT",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify(examData)
                }
            );

            showMessage(
                data.message || "Examination updated successfully!",
                "success"
            );

            closeEditForm();
            await loadExams();

        } catch (error) {
            showMessage(error.message, "danger");

        } finally {
            submitExamButton.disabled = false;

            submitExamButton.textContent =
                editingExamStatus === "published"
                    ? "Save New Exam Name"
                    : "Save Changes";
        }
    });

    function closeEditForm() {
        editingExamId = null;
        editingExamStatus = null;

        examForm.reset();
        editExamPanel.style.display = "none";
        fullEditFields.style.display = "block";
    }

    cancelEditButton.addEventListener("click", closeEditForm);

    // --------------------------------------------------
    // PUBLISH EXAMINATION
    // --------------------------------------------------

    async function publishExam(examId, button) {
        const exam = allExams.find(
            item => String(item._id) === String(examId)
        );

        if (!exam || !canManageExam(exam)) {
            showMessage(
                "You can publish only examinations created by you.",
                "danger"
            );
            return;
        }

        if (!confirm("Are you sure you want to publish this examination?")) {
            return;
        }

        button.disabled = true;
        button.textContent = "Publishing...";

        try {
            const data = await apiRequest(
                `${API_URL}/exams/${encodeURIComponent(examId)}/publish`,
                { method: "PATCH" }
            );

            showMessage(
                data.message || "Examination published successfully!",
                "success"
            );

            await loadExams();

        } catch (error) {
            showMessage(error.message, "danger");

            button.disabled = false;
            button.textContent = "Publish";
        }
    }

    // --------------------------------------------------
    // DELETE EXAMINATION
    // --------------------------------------------------

    async function deleteExam(examId, button) {
        const exam = allExams.find(
            item => String(item._id) === String(examId)
        );

        if (!exam || !canManageExam(exam)) {
            showMessage(
                "You can delete only examinations created by you.",
                "danger"
            );
            return;
        }

        const confirmed = confirm(
            `Are you sure you want to delete "${exam.title}"?\n\n` +
            "An examination cannot be deleted if any student has attempted it or submitted a CQ answer."
        );

        if (!confirmed) {
            return;
        }

        button.disabled = true;
        button.textContent = "Deleting...";

        try {
            const data = await apiRequest(
                `${API_URL}/exams/${encodeURIComponent(examId)}`,
                { method: "DELETE" }
            );

            showMessage(
                data.message || "Examination deleted successfully!",
                "success"
            );

            if (editingExamId === examId) {
                closeEditForm();
            }

            await loadExams();

        } catch (error) {
            showMessage(error.message, "danger");

            button.disabled = false;
            button.textContent = "Delete";
        }
    }

    // --------------------------------------------------
    // SEARCH AND REFRESH
    // --------------------------------------------------

    examSearch.addEventListener("input", displayExams);

    refreshExamsButton.addEventListener("click", loadExams);

    // --------------------------------------------------
    // INITIAL LOAD
    // --------------------------------------------------

    loadExams();
});
