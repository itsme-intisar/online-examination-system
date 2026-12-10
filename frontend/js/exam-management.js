
const API_URL = "https://online-examination-backend-819n.onrender.com/api";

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

    let editingExamId = null;

    // Add a Cancel Editing button beside the Save button.
    const cancelEditButton = document.createElement("button");
    cancelEditButton.type = "button";
    cancelEditButton.className = "btn btn-secondary ms-2";
    cancelEditButton.textContent = "Cancel Editing";
    cancelEditButton.style.display = "none";

    submitExamButton.insertAdjacentElement("afterend", cancelEditButton);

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

    // Convert a date into the format required by datetime-local inputs.
    function formatDateTimeLocal(dateValue) {
        const date = new Date(dateValue);

        if (Number.isNaN(date.getTime())) {
            return "";
        }

        const timezoneOffset = date.getTimezoneOffset();

        return new Date(date.getTime() - timezoneOffset * 60000)
            .toISOString()
            .slice(0, 16);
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

                                ${exam.status === "draft"
                        ? `
                                    <button
                                        class="btn btn-sm btn-warning edit-button"
                                        data-id="${escapeHTML(exam._id)}">
                                        Edit
                                    </button>

                                    <button
                                        class="btn btn-sm btn-success publish-button"
                                        data-id="${escapeHTML(exam._id)}">
                                        Publish
                                    </button>

                                    <button
                                        class="btn btn-sm btn-danger delete-button"
                                        data-id="${escapeHTML(exam._id)}">
                                        Delete
                                    </button>
                                `
                        : `<span class="text-success align-self-center">Published</span>`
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

    // Reset the form and exit editing mode.
    function resetExamForm() {
        examForm.reset();
        editingExamId = null;

        submitExamButton.textContent = "Save Examination";
        cancelEditButton.style.display = "none";

        submitExamButton.disabled = false;

        const formCollapse = document.getElementById("createExamForm");

        if (formCollapse) {
            bootstrap.Collapse.getOrCreateInstance(formCollapse).hide();
        }
    }

    // Fill the form with existing examination information.
    function fillExamForm(exam) {
        document.getElementById("title").value = exam.title || "";
        document.getElementById("description").value = exam.description || "";
        document.getElementById("instructions").value = exam.instructions || "";

        document.getElementById("duration").value = exam.duration ?? "";
        document.getElementById("totalMarks").value = exam.totalMarks ?? "";
        document.getElementById("passingMarks").value = exam.passingMarks ?? "";

        document.getElementById("startTime").value =
            formatDateTimeLocal(exam.startTime);

        document.getElementById("endTime").value =
            formatDateTimeLocal(exam.endTime);
    }

    // Start editing an examination.
    async function editExam(examId, editButton) {
        try {
            editButton.disabled = true;
            editButton.textContent = "Loading...";

            const data = await apiRequest(
                `${API_URL}/exams/${encodeURIComponent(examId)}`
            );

            if (!data.exam) {
                throw new Error("Examination information was not found.");
            }

            if (data.exam.status !== "draft") {
                throw new Error("Only draft examinations can be edited.");
            }

            editingExamId = examId;

            fillExamForm(data.exam);

            submitExamButton.textContent = "Save Changes";
            cancelEditButton.style.display = "inline-block";

            const formCollapse = document.getElementById("createExamForm");

            bootstrap.Collapse.getOrCreateInstance(formCollapse).show();

            showMessage(
                "You are editing an examination. Make your changes and click Save Changes.",
                "info"
            );

            examForm.scrollIntoView({
                behavior: "smooth",
                block: "start"
            });

        } catch (error) {
            showMessage(error.message, "danger");
        } finally {
            editButton.disabled = false;
            editButton.textContent = "Edit";
        }
    }

    // Delete a draft examination.
    async function deleteExam(examId, deleteButton) {
        const confirmed = confirm(
            "Are you sure you want to delete this examination?\n\n" +
            "This action cannot be undone. Its questions will also be deleted.\n\n" +
            "Examinations with student attempts or submissions cannot be deleted."
        );

        if (!confirmed) {
            return;
        }

        deleteButton.disabled = true;
        deleteButton.textContent = "Deleting...";

        try {
            const data = await apiRequest(
                `${API_URL}/exams/${encodeURIComponent(examId)}`,
                {
                    method: "DELETE"
                }
            );

            if (editingExamId === examId) {
                resetExamForm();
            }

            showMessage(
                data.message || "Examination deleted successfully!",
                "success"
            );

            await loadExams();

        } catch (error) {
            showMessage(error.message, "danger");

            deleteButton.disabled = false;
            deleteButton.textContent = "Delete";
        }
    }

    // Create a new examination or update an existing one.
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

        const isEditing = Boolean(editingExamId);

        submitExamButton.disabled = true;
        cancelEditButton.disabled = true;

        submitExamButton.textContent = isEditing
            ? "Saving Changes..."
            : "Creating Examination...";

        try {
            const url = isEditing
                ? `${API_URL}/exams/${encodeURIComponent(editingExamId)}`
                : `${API_URL}/exams`;

            const data = await apiRequest(url, {
                method: isEditing ? "PUT" : "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(examData)
            });

            showMessage(
                data.message || (
                    isEditing
                        ? "Examination updated successfully!"
                        : "Examination created successfully!"
                ),
                "success"
            );

            examForm.reset();
            editingExamId = null;

            cancelEditButton.style.display = "none";

            const formCollapse = document.getElementById("createExamForm");
            bootstrap.Collapse.getOrCreateInstance(formCollapse).hide();

            await loadExams();

        } catch (error) {
            showMessage(error.message, "danger");
        } finally {
            submitExamButton.disabled = false;
            cancelEditButton.disabled = false;
            submitExamButton.textContent = editingExamId
                ? "Save Changes"
                : "Save Examination";
        }
    });

    // Cancel editing.
    cancelEditButton.addEventListener("click", function () {
        resetExamForm();
        showMessage("Editing cancelled.", "info");
    });

    // Handle Edit, Publish, and Delete buttons.
    examTableBody.addEventListener("click", async function (event) {
        const editButton = event.target.closest(".edit-button");
        const publishButton = event.target.closest(".publish-button");
        const deleteButton = event.target.closest(".delete-button");

        if (deleteButton) {
            await deleteExam(deleteButton.dataset.id, deleteButton);
            return;
        }

        if (editButton) {
            await editExam(editButton.dataset.id, editButton);
            return;
        }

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
