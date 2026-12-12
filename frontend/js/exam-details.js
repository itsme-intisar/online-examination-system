
const API_URL = "https://online-examination-backend-819n.onrender.com/api";

document.addEventListener("DOMContentLoaded", function () {
    const loadingMessage = document.getElementById("loadingMessage");
    const examDetails = document.getElementById("examDetails");
    const pageMessage = document.getElementById("pageMessage");
    const questionsContainer = document.getElementById("questionsContainer");

    const logoutButton = document.getElementById("logoutButton");
    const questionForm = document.getElementById("questionForm");
    const questionTypeInput = document.getElementById("questionType");
    const questionTextInput = document.getElementById("questionText");
    const questionMarksInput = document.getElementById("questionMarks");
    const negativeMarksInput = document.getElementById("negativeMarks");
    const correctAnswerInput = document.getElementById("correctAnswer");

    const mcqFields = document.getElementById("mcqFields");
    const saveQuestionButton = document.getElementById("saveQuestionButton");
    const cancelEditButton = document.getElementById("cancelEditButton");
    const questionFormHeading = document.getElementById("questionFormHeading");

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

    const urlParams = new URLSearchParams(window.location.search);
    const examId = urlParams.get("examId");

    let currentExam = null;
    let currentQuestions = [];
    let editingQuestionId = null;

    if (!examId) {
        loadingMessage.classList.add("d-none");
        showMessage("No examination ID was provided in the URL.", "danger");
        return;
    }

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

    logoutButton.addEventListener("click", logout);

    // --------------------------------------------------
    // COMMON HELPERS
    // --------------------------------------------------

    function showMessage(message, type) {
        pageMessage.textContent = message;
        pageMessage.className = `alert alert-${type} mb-3`;
    }

    function clearMessage() {
        pageMessage.textContent = "";
        pageMessage.className = "";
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

    function getId(value) {
        if (!value) {
            return "";
        }

        if (typeof value === "object") {
            return String(
                value._id ||
                value.id ||
                value.$oid ||
                ""
            );
        }

        return String(value);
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

    // --------------------------------------------------
    // OWNERSHIP PERMISSIONS
    // --------------------------------------------------

    function canManageExam() {
        if (!currentExam) {
            return false;
        }

        if (user.role === "admin") {
            return true;
        }

        if (user.role !== "teacher") {
            return false;
        }

        const currentUserId = getId(user._id || user.id);
        const examCreatorId = getId(currentExam.createdBy);

        return Boolean(
            currentUserId &&
            examCreatorId &&
            currentUserId === examCreatorId
        );
    }

    function canManageQuestion(question) {
        if (user.role === "admin") {
            return true;
        }

        if (user.role !== "teacher" || !canManageExam()) {
            return false;
        }

        const currentUserId = getId(user._id || user.id);
        const questionCreatorId = getId(question.createdBy);

        return Boolean(
            currentUserId &&
            questionCreatorId &&
            currentUserId === questionCreatorId
        );
    }

    function updateQuestionManagementAccess() {
        const allowed = canManageExam();

        if (questionForm) {
            questionForm.style.display = allowed ? "" : "none";
        }

        if (!allowed && user.role === "teacher") {
            showMessage(
                "This examination belongs to another Teacher. You can view its questions but cannot add, edit, or delete them.",
                "warning"
            );
        }
    }

    // --------------------------------------------------
    // EXAM DETAILS
    // --------------------------------------------------

    function displayExam(exam) {
        document.getElementById("examTitle").textContent =
            exam.title || "Untitled Examination";

        document.getElementById("examDescription").textContent =
            exam.description || "No description provided.";

        document.getElementById("examInstructions").textContent =
            exam.instructions || "No special instructions provided.";

        document.getElementById("examDuration").textContent =
            `${exam.duration} minutes`;

        document.getElementById("examTotalMarks").textContent =
            exam.totalMarks;

        document.getElementById("examPassingMarks").textContent =
            exam.passingMarks;

        document.getElementById("examStartTime").textContent =
            formatDate(exam.startTime);

        document.getElementById("examEndTime").textContent =
            formatDate(exam.endTime);

        const statusElement = document.getElementById("examStatus");

        statusElement.textContent = exam.status || "Unknown";

        const statusClasses = {
            draft: "bg-secondary",
            published: "bg-success",
            completed: "bg-primary"
        };

        statusElement.className =
            `badge fs-6 ${statusClasses[exam.status] || "bg-secondary"}`;
    }

    // --------------------------------------------------
    // DISPLAY QUESTIONS
    // --------------------------------------------------

    function displayQuestions(questions) {
        const mcqCount = questions.filter(
            question => question.questionType === "mcq"
        ).length;

        const cqCount = questions.filter(
            question => question.questionType === "cq"
        ).length;

        document.getElementById("totalQuestions").textContent =
            questions.length;

        document.getElementById("mcqQuestions").textContent =
            mcqCount;

        document.getElementById("cqQuestions").textContent =
            cqCount;

        if (questions.length === 0) {
            questionsContainer.innerHTML = `
                <div class="alert alert-info mb-0">
                    No questions have been added to this examination yet.
                </div>
            `;
            return;
        }

        questionsContainer.innerHTML = questions.map(function (question, index) {
            const isMCQ = question.questionType === "mcq";
            const questionType = isMCQ ? "MCQ" : "CQ";
            const questionTypeClass = isMCQ ? "bg-success" : "bg-info";
            const canManage = canManageQuestion(question);

            let questionContent = "";

            if (isMCQ) {
                const options = Array.isArray(question.options)
                    ? question.options
                    : [];

                questionContent = `
                    <div class="mt-3">
                        <strong>Options:</strong>

                        <ol class="mt-2">
                            ${options.map(function (option) {
                    const isCorrect =
                        option === question.correctAnswer;

                    return `
                                    <li class="mb-2">
                                        ${escapeHTML(option)}

                                        ${isCorrect
                            ? `<span class="badge bg-success ms-2">Correct Answer</span>`
                            : ""
                        }
                                    </li>
                                `;
                }).join("")}
                        </ol>
                    </div>

                    <p class="mb-0">
                        <strong>Negative Marks:</strong>
                        ${escapeHTML(question.negativeMarks ?? 0)}
                    </p>
                `;
            } else {
                questionContent = `
                    <p class="text-muted mb-0">
                        Written / Creative Question. Students must submit
                        their written answer.
                    </p>
                `;
            }

            return `
                <div class="border rounded p-3 mb-3">

                    <div class="d-flex flex-wrap justify-content-between gap-2 mb-3">

                        <h5 class="mb-0">
                            Question ${index + 1}
                        </h5>

                        <div>
                            <span class="badge ${questionTypeClass}">
                                ${questionType}
                            </span>

                            <span class="badge bg-dark">
                                ${escapeHTML(question.marks)} Marks
                            </span>
                        </div>

                    </div>

                    <p class="mb-2">
                        ${escapeHTML(question.questionText)}
                    </p>

                    ${questionContent}

                    <div class="d-flex gap-2 mt-3">
                        ${canManage
                    ? `
                                <button
                                    type="button"
                                    class="btn btn-sm btn-warning edit-question-button"
                                    data-id="${escapeHTML(question._id)}">
                                    Edit
                                </button>

                                <button
                                    type="button"
                                    class="btn btn-sm btn-danger delete-question-button"
                                    data-id="${escapeHTML(question._id)}">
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

                </div>
            `;
        }).join("");
    }

    // --------------------------------------------------
    // LOAD EXAMINATION AND QUESTIONS
    // --------------------------------------------------

    async function loadExamDetails() {
        const encodedExamId = encodeURIComponent(examId);

        const examData = await apiRequest(
            `${API_URL}/exams/${encodedExamId}`
        );

        const questionData = await apiRequest(
            `${API_URL}/questions/exam/${encodedExamId}`
        );

        if (!examData.exam) {
            throw new Error("Examination information was not found.");
        }

        currentExam = examData.exam;

        currentQuestions = Array.isArray(questionData.questions)
            ? questionData.questions
            : [];

        displayExam(currentExam);
        updateQuestionManagementAccess();
        displayQuestions(currentQuestions);

        loadingMessage.classList.add("d-none");
        examDetails.classList.remove("d-none");
    }

    // --------------------------------------------------
    // QUESTION FORM
    // --------------------------------------------------

    function updateQuestionTypeFields() {
        const isMCQ = questionTypeInput.value === "mcq";

        mcqFields.classList.toggle("d-none", !isMCQ);

        document.querySelectorAll(".mcq-option").forEach(function (input) {
            input.required = isMCQ;
        });

        correctAnswerInput.required = isMCQ;
    }

    function resetQuestionForm() {
        questionForm.reset();

        editingQuestionId = null;

        questionTypeInput.disabled = false;
        questionTypeInput.value = "mcq";

        questionFormHeading.textContent = "Add a Question";
        saveQuestionButton.textContent = "Add Question";

        cancelEditButton.classList.add("d-none");

        negativeMarksInput.value = "0";

        updateQuestionTypeFields();
    }

    function startEditingQuestion(questionId) {
        if (!canManageExam()) {
            showMessage("You cannot manage another Teacher's examination.", "danger");
            return;
        }

        const question = currentQuestions.find(
            item => getId(item._id) === getId(questionId)
        );

        if (!question) {
            showMessage("Question not found.", "danger");
            return;
        }

        if (!canManageQuestion(question)) {
            showMessage(
                "You can only edit questions created by you in your own examination.",
                "danger"
            );
            return;
        }

        editingQuestionId = questionId;

        questionTypeInput.value = question.questionType;
        questionTypeInput.disabled = true;

        questionTextInput.value = question.questionText;
        questionMarksInput.value = question.marks;

        if (question.questionType === "mcq") {
            const options = question.options || [];

            document.getElementById("option1").value = options[0] || "";
            document.getElementById("option2").value = options[1] || "";
            document.getElementById("option3").value = options[2] || "";
            document.getElementById("option4").value = options[3] || "";

            const correctIndex = options.indexOf(question.correctAnswer);

            correctAnswerInput.value =
                correctIndex >= 0 ? String(correctIndex + 1) : "";

            negativeMarksInput.value = question.negativeMarks ?? 0;
        }

        updateQuestionTypeFields();

        questionFormHeading.textContent = "Edit Question";
        saveQuestionButton.textContent = "Update Question";

        cancelEditButton.classList.remove("d-none");

        questionForm.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });

        clearMessage();
    }

    questionTypeInput.addEventListener("change", updateQuestionTypeFields);

    cancelEditButton.addEventListener("click", function () {
        resetQuestionForm();
        clearMessage();
    });

    // --------------------------------------------------
    // ADD OR UPDATE QUESTION
    // --------------------------------------------------

    questionForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        clearMessage();

        if (!canManageExam()) {
            showMessage("You cannot add or edit questions in another Teacher's examination.", "danger");
            return;
        }

        const questionType = questionTypeInput.value;
        const questionText = questionTextInput.value.trim();
        const marks = Number(questionMarksInput.value);

        if (!questionText) {
            showMessage("Please enter the question text.", "danger");
            return;
        }

        if (!Number.isFinite(marks) || marks < 1) {
            showMessage("Question marks must be at least 1.", "danger");
            return;
        }

        const questionData = {
            questionText,
            marks
        };

        if (!editingQuestionId) {
            questionData.exam = examId;
            questionData.questionType = questionType;
        } else {
            const existingQuestion = currentQuestions.find(
                question => getId(question._id) === getId(editingQuestionId)
            );

            if (!existingQuestion || !canManageQuestion(existingQuestion)) {
                showMessage("You cannot edit this question.", "danger");
                return;
            }
        }

        if (questionType === "mcq") {
            const options = [
                document.getElementById("option1").value.trim(),
                document.getElementById("option2").value.trim(),
                document.getElementById("option3").value.trim(),
                document.getElementById("option4").value.trim()
            ];

            if (options.some(option => !option)) {
                showMessage("Please fill in all four MCQ options.", "danger");
                return;
            }

            const correctOptionNumber = Number(correctAnswerInput.value);

            if (
                !Number.isInteger(correctOptionNumber) ||
                correctOptionNumber < 1 ||
                correctOptionNumber > 4
            ) {
                showMessage("Please select the correct answer.", "danger");
                return;
            }

            const negativeMarks = Number(negativeMarksInput.value);

            if (!Number.isFinite(negativeMarks) || negativeMarks < 0) {
                showMessage("Negative marks cannot be less than zero.", "danger");
                return;
            }

            questionData.options = options;
            questionData.correctAnswer = options[correctOptionNumber - 1];
            questionData.negativeMarks = negativeMarks;

        } else {
            questionData.negativeMarks = 0;
        }

        saveQuestionButton.disabled = true;
        saveQuestionButton.textContent = editingQuestionId
            ? "Updating..."
            : "Adding...";

        try {
            let data;

            if (editingQuestionId) {
                data = await apiRequest(
                    `${API_URL}/questions/${encodeURIComponent(editingQuestionId)}`,
                    {
                        method: "PUT",
                        headers: {
                            "Content-Type": "application/json"
                        },
                        body: JSON.stringify(questionData)
                    }
                );
            } else {
                data = await apiRequest(
                    `${API_URL}/questions`,
                    {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json"
                        },
                        body: JSON.stringify(questionData)
                    }
                );
            }

            showMessage(
                data.message || (
                    editingQuestionId
                        ? "Question updated successfully!"
                        : "Question added successfully!"
                ),
                "success"
            );

            resetQuestionForm();
            await loadExamDetails();

        } catch (error) {
            showMessage(error.message, "danger");

        } finally {
            saveQuestionButton.disabled = false;

            if (!editingQuestionId) {
                saveQuestionButton.textContent = "Add Question";
            } else {
                saveQuestionButton.textContent = "Update Question";
            }
        }
    });

    // --------------------------------------------------
    // EDIT AND DELETE BUTTONS
    // --------------------------------------------------

    questionsContainer.addEventListener("click", async function (event) {
        const editButton = event.target.closest(".edit-question-button");
        const deleteButton = event.target.closest(".delete-question-button");

        if (editButton) {
            startEditingQuestion(editButton.dataset.id);
            return;
        }

        if (!deleteButton) {
            return;
        }

        if (!canManageExam()) {
            showMessage("You cannot delete questions from another Teacher's examination.", "danger");
            return;
        }

        const questionId = deleteButton.dataset.id;

        const question = currentQuestions.find(
            item => getId(item._id) === getId(questionId)
        );

        if (!question || !canManageQuestion(question)) {
            showMessage(
                "You can only delete questions created by you in your own examination.",
                "danger"
            );
            return;
        }

        const confirmed = confirm(
            "Are you sure you want to delete this question? This action cannot be undone."
        );

        if (!confirmed) {
            return;
        }

        deleteButton.disabled = true;
        deleteButton.textContent = "Deleting...";

        try {
            const data = await apiRequest(
                `${API_URL}/questions/${encodeURIComponent(questionId)}`,
                {
                    method: "DELETE"
                }
            );

            if (getId(editingQuestionId) === getId(questionId)) {
                resetQuestionForm();
            }

            showMessage(
                data.message || "Question deleted successfully!",
                "success"
            );

            await loadExamDetails();

        } catch (error) {
            showMessage(error.message, "danger");
            deleteButton.disabled = false;
            deleteButton.textContent = "Delete";
        }
    });

    // --------------------------------------------------
    // INITIAL PAGE SETUP
    // --------------------------------------------------

    updateQuestionTypeFields();

    loadExamDetails().catch(function (error) {
        loadingMessage.classList.add("d-none");
        showMessage(error.message, "danger");
    });
});
