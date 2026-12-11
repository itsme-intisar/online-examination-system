
const API_URL = "https://online-examination-backend-819n.onrender.com/api";

document.addEventListener("DOMContentLoaded", function () {
    const examForm = document.getElementById("examForm");
    const pageMessage = document.getElementById("pageMessage");
    const submitExamButton = document.getElementById("submitExamButton");
    const questionWorkflow = document.getElementById("questionWorkflow");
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
    }

    let activeQuestionExam = null;
    let editingQuestionId = null;
    let currentQuestions = [];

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

    // --------------------------------------------------
    // CREATE EXAMINATION
    // --------------------------------------------------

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

        if (
            !title ||
            !duration ||
            !totalMarks ||
            !startTime ||
            !endTime
        ) {
            showMessage("Please fill in all required fields.", "danger");
            return;
        }

        if (
            !Number.isFinite(duration) ||
            !Number.isSafeInteger(duration) ||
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
            showMessage(
                "Exam end time must be later than start time.",
                "danger"
            );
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

            const createdExam = data.exam || data.examination;

            if (!createdExam || !createdExam._id) {
                throw new Error(
                    "The server did not return the examination ID. Please check Exam Management before creating it again."
                );
            }

            activeQuestionExam = createdExam;

            examForm.reset();
            examForm.style.display = "none";

            showMessage(
                "Examination created successfully! Now add your questions below.",
                "success"
            );

            await openQuestionWorkflow(createdExam);

        } catch (error) {
            showMessage(error.message, "danger");

        } finally {
            submitExamButton.disabled = false;
            submitExamButton.textContent = "Create Examination & Add Questions";
        }
    });

    // --------------------------------------------------
    // QUESTION WORKFLOW
    // --------------------------------------------------

    function renderQuestionWorkflow() {
        if (!activeQuestionExam) {
            return;
        }

        const totalMarks = Number(activeQuestionExam.totalMarks);

        const questionMarks = currentQuestions.reduce(
            (sum, question) => sum + Number(question.marks || 0),
            0
        );

        const remainingMarks = totalMarks - questionMarks;
        const marksMatch = questionMarks === totalMarks;

        questionWorkflow.style.display = "block";

        questionWorkflow.innerHTML = `
            <div class="p-3 p-md-4">

                <div class="mb-4">
                    <span class="badge bg-success mb-2">EXAMINATION SAVED</span>
                    <h4>Add Examination Questions</h4>
                    <h5 class="text-primary">
                        ${escapeHTML(activeQuestionExam.title)}
                    </h5>
                    <p class="text-muted mb-0">
                        Add your MCQ and CQ questions below. You can edit or delete questions before publishing.
                    </p>
                </div>

                <div class="row g-3 mb-4">

                    <div class="col-md-4">
                        <div class="card h-100">
                            <div class="card-body">
                                <small class="text-muted">Total Exam Marks</small>
                                <h3>${totalMarks}</h3>
                            </div>
                        </div>
                    </div>

                    <div class="col-md-4">
                        <div class="card h-100">
                            <div class="card-body">
                                <small class="text-muted">Question Marks Added</small>
                                <h3>${questionMarks}</h3>
                            </div>
                        </div>
                    </div>

                    <div class="col-md-4">
                        <div class="card h-100">
                            <div class="card-body">
                                <small class="text-muted">Remaining Marks</small>
                                <h3 class="${remainingMarks < 0 ? "text-danger" : ""}">
                                    ${remainingMarks}
                                </h3>
                            </div>
                        </div>
                    </div>

                </div>

                <div class="alert ${marksMatch ? "alert-success" : "alert-info"}">
                    ${marksMatch
                ? "All marks match the examination total. You can publish this examination."
                : remainingMarks > 0
                    ? `You still need to add ${remainingMarks} mark(s) to match the examination total.`
                    : "Your question marks exceed the examination total. Please adjust the marks."
            }
                </div>

                <form id="questionForm" class="bg-light border rounded p-3 mb-4">

                    <h5 class="mb-3" id="questionFormHeading">
                        Add a Question
                    </h5>

                    <div class="mb-3">
                        <label for="questionType" class="form-label">
                            Question Type *
                        </label>

                        <select class="form-select" id="questionType" required>
                            <option value="mcq">MCQ</option>
                            <option value="cq">CQ</option>
                        </select>
                    </div>

                    <div class="mb-3">
                        <label for="questionText" class="form-label">
                            Question *
                        </label>

                        <textarea
                            class="form-control"
                            id="questionText"
                            rows="3"
                            required></textarea>
                    </div>

                    <div id="mcqFields">

                        <label class="form-label">Four Options *</label>

                        <div class="mb-2">
                            <input type="text" class="form-control" id="option0" placeholder="Option A">
                        </div>

                        <div class="mb-2">
                            <input type="text" class="form-control" id="option1" placeholder="Option B">
                        </div>

                        <div class="mb-2">
                            <input type="text" class="form-control" id="option2" placeholder="Option C">
                        </div>

                        <div class="mb-3">
                            <input type="text" class="form-control" id="option3" placeholder="Option D">
                        </div>

                        <div class="mb-3">
                            <label for="correctAnswer" class="form-label">
                                Correct Answer *
                            </label>

                            <select class="form-select" id="correctAnswer">
                                <option value="">Select the correct option</option>
                                <option value="0">Option A</option>
                                <option value="1">Option B</option>
                                <option value="2">Option C</option>
                                <option value="3">Option D</option>
                            </select>
                        </div>

                        <div class="mb-3">
                            <label for="negativeMarks" class="form-label">
                                Negative Marks
                            </label>

                            <input
                                type="number"
                                class="form-control"
                                id="negativeMarks"
                                min="0"
                                step="any"
                                value="0">
                        </div>

                    </div>

                    <div class="mb-3">
                        <label for="questionMarks" class="form-label">
                            Question Marks *
                        </label>

                        <input
                            type="number"
                            class="form-control"
                            id="questionMarks"
                            min="1"
                            step="any"
                            required>
                    </div>

                    <button type="submit" class="btn btn-primary" id="saveQuestionButton">
                        Save Question
                    </button>

                    <button
                        type="button"
                        class="btn btn-secondary ms-2"
                        id="cancelQuestionEditButton"
                        style="display: none;">
                        Cancel Editing
                    </button>

                </form>

                <div class="mb-3">
                    <h5>Saved Questions (${currentQuestions.length})</h5>
                </div>

                <div id="questionList">
                    ${renderQuestionList()}
                </div>

                <div class="d-flex flex-wrap gap-2 mt-4">

                    <button
                        type="button"
                        class="btn btn-success"
                        id="publishFromWorkflowButton"
                        ${!marksMatch || currentQuestions.length === 0 ? "disabled" : ""}>
                        Publish Examination
                    </button>

                    <a
                        href="exam-management.html"
                        class="btn btn-outline-primary">
                        Go to Exam Management
                    </a>

                </div>

            </div>
        `;

        document.getElementById("questionType")
            .addEventListener("change", toggleQuestionTypeFields);

        document.getElementById("questionForm")
            .addEventListener("submit", saveQuestion);

        document.getElementById("cancelQuestionEditButton")
            .addEventListener("click", resetQuestionForm);

        document.getElementById("publishFromWorkflowButton")
            .addEventListener("click", publishActiveExam);

        questionWorkflow.querySelectorAll(".edit-question-button")
            .forEach(function (button) {
                button.addEventListener("click", function () {
                    editQuestion(button.dataset.id);
                });
            });

        questionWorkflow.querySelectorAll(".delete-question-button")
            .forEach(function (button) {
                button.addEventListener("click", function () {
                    deleteQuestion(button.dataset.id, button);
                });
            });

        toggleQuestionTypeFields();
    }

    function renderQuestionList() {
        if (currentQuestions.length === 0) {
            return `
                <div class="alert alert-secondary">
                    No questions have been added yet. Use the form above to add your first question.
                </div>
            `;
        }

        return currentQuestions.map(function (question, index) {
            const isMCQ = question.questionType === "mcq";

            return `
                <div class="card mb-3">
                    <div class="card-body">

                        <div class="d-flex flex-wrap justify-content-between gap-2 mb-2">
                            <div>
                                <span class="badge ${isMCQ ? "bg-primary" : "bg-info text-dark"}">
                                    ${isMCQ ? "MCQ" : "CQ"}
                                </span>

                                <span class="badge bg-secondary">
                                    ${escapeHTML(question.marks)} mark(s)
                                </span>
                            </div>

                            <strong>Question ${index + 1}</strong>
                        </div>

                        <p class="mb-2">${escapeHTML(question.questionText)}</p>

                        ${isMCQ
                    ? `
                                <ol type="A" class="mb-2">
                                    ${(question.options || []).map(function (option) {
                        return `<li>${escapeHTML(option)}</li>`;
                    }).join("")}
                                </ol>

                                <p class="small text-success mb-2">
                                    Correct answer: ${escapeHTML(question.correctAnswer)}
                                </p>

                                <p class="small text-muted mb-0">
                                    Negative marks: ${escapeHTML(question.negativeMarks ?? 0)}
                                </p>
                            `
                    : ""
                }

                        <div class="mt-3 d-flex gap-2">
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
                        </div>

                    </div>
                </div>
            `;
        }).join("");
    }

    function toggleQuestionTypeFields() {
        const questionType = document.getElementById("questionType").value;
        const mcqFields = document.getElementById("mcqFields");

        mcqFields.style.display = questionType === "mcq" ? "block" : "none";

        const optionInputs = [
            document.getElementById("option0"),
            document.getElementById("option1"),
            document.getElementById("option2"),
            document.getElementById("option3")
        ];

        const correctAnswer = document.getElementById("correctAnswer");
        const negativeMarks = document.getElementById("negativeMarks");

        optionInputs.forEach(function (input) {
            input.required = questionType === "mcq";
        });

        correctAnswer.required = questionType === "mcq";

        if (questionType === "cq") {
            negativeMarks.value = "0";
        }
    }

    async function openQuestionWorkflow(exam) {
        questionWorkflow.style.display = "block";

        questionWorkflow.innerHTML = `
            <div class="p-4">
                <div class="alert alert-info">
                    Loading the question editor...
                </div>
            </div>
        `;

        questionWorkflow.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });

        try {
            const examData = await apiRequest(
                `${API_URL}/exams/${encodeURIComponent(exam._id)}`
            );

            if (examData.exam) {
                activeQuestionExam = examData.exam;
            }

            await loadQuestionsForExam(exam._id);

        } catch (error) {
            questionWorkflow.innerHTML = `
                <div class="p-4">
                    <div class="alert alert-danger">
                        ${escapeHTML(error.message)}
                    </div>
                </div>
            `;
        }
    }

    async function loadQuestionsForExam(examId) {
        const data = await apiRequest(
            `${API_URL}/questions/exam/${encodeURIComponent(examId)}`
        );

        currentQuestions = data.questions || [];
        renderQuestionWorkflow();
    }

    async function saveQuestion(event) {
        event.preventDefault();

        const questionType = document.getElementById("questionType").value;
        const questionText = document.getElementById("questionText").value.trim();
        const marks = Number(document.getElementById("questionMarks").value);

        if (!questionText || !Number.isFinite(marks) || marks < 1) {
            alert("Please enter a question and valid marks.");
            return;
        }

        const questionData = {
            exam: activeQuestionExam._id,
            questionType,
            questionText,
            marks,
            negativeMarks: 0
        };

        if (questionType === "mcq") {
            const options = [
                document.getElementById("option0").value.trim(),
                document.getElementById("option1").value.trim(),
                document.getElementById("option2").value.trim(),
                document.getElementById("option3").value.trim()
            ];

            const correctAnswerIndex =
                document.getElementById("correctAnswer").value;

            if (options.some(option => !option)) {
                alert("Please fill in all four MCQ options.");
                return;
            }

            if (correctAnswerIndex === "") {
                alert("Please select the correct answer.");
                return;
            }

            questionData.options = options;
            questionData.correctAnswer = options[Number(correctAnswerIndex)];

            questionData.negativeMarks = Number(
                document.getElementById("negativeMarks").value || 0
            );

            if (
                !Number.isFinite(questionData.negativeMarks) ||
                questionData.negativeMarks < 0
            ) {
                alert("Please enter valid negative marks.");
                return;
            }

        } else {
            questionData.negativeMarks = 0;
        }

        const saveButton = document.getElementById("saveQuestionButton");

        saveButton.disabled = true;
        saveButton.textContent = editingQuestionId
            ? "Updating..."
            : "Saving...";

        try {
            const url = editingQuestionId
                ? `${API_URL}/questions/${encodeURIComponent(editingQuestionId)}`
                : `${API_URL}/questions`;

            const data = await apiRequest(url, {
                method: editingQuestionId ? "PUT" : "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(questionData)
            });

            editingQuestionId = null;

            await loadQuestionsForExam(activeQuestionExam._id);

            showMessage(
                data.message || "Question saved successfully!",
                "success"
            );

        } catch (error) {
            alert(error.message);

            saveButton.disabled = false;
            saveButton.textContent = editingQuestionId
                ? "Update Question"
                : "Save Question";
        }
    }

    function editQuestion(questionId) {
        const question = currentQuestions.find(
            item => item._id === questionId
        );

        if (!question) {
            showMessage("Question not found.", "danger");
            return;
        }

        editingQuestionId = questionId;

        document.getElementById("questionFormHeading").textContent =
            "Edit Question";

        document.getElementById("questionType").value =
            question.questionType;

        document.getElementById("questionText").value =
            question.questionText || "";

        document.getElementById("questionMarks").value =
            question.marks ?? "";

        if (question.questionType === "mcq") {
            const options = question.options || [];

            document.getElementById("option0").value = options[0] || "";
            document.getElementById("option1").value = options[1] || "";
            document.getElementById("option2").value = options[2] || "";
            document.getElementById("option3").value = options[3] || "";

            const correctIndex = options.indexOf(question.correctAnswer);

            document.getElementById("correctAnswer").value =
                correctIndex >= 0 ? String(correctIndex) : "";

            document.getElementById("negativeMarks").value =
                question.negativeMarks ?? 0;
        } else {
            document.getElementById("option0").value = "";
            document.getElementById("option1").value = "";
            document.getElementById("option2").value = "";
            document.getElementById("option3").value = "";
            document.getElementById("correctAnswer").value = "";
            document.getElementById("negativeMarks").value = "0";
        }

        toggleQuestionTypeFields();

        document.getElementById("saveQuestionButton").textContent =
            "Update Question";

        document.getElementById("cancelQuestionEditButton").style.display =
            "inline-block";

        document.getElementById("questionForm").scrollIntoView({
            behavior: "smooth",
            block: "start"
        });
    }

    function resetQuestionForm() {
        editingQuestionId = null;

        const form = document.getElementById("questionForm");

        if (!form) {
            return;
        }

        form.reset();

        document.getElementById("questionType").value = "mcq";
        document.getElementById("negativeMarks").value = "0";

        document.getElementById("questionFormHeading").textContent =
            "Add a Question";

        document.getElementById("saveQuestionButton").textContent =
            "Save Question";

        document.getElementById("saveQuestionButton").disabled = false;

        document.getElementById("cancelQuestionEditButton").style.display =
            "none";

        toggleQuestionTypeFields();
    }

    async function deleteQuestion(questionId, deleteButton) {
        if (!confirm("Are you sure you want to delete this question?")) {
            return;
        }

        deleteButton.disabled = true;
        deleteButton.textContent = "Deleting...";

        try {
            const data = await apiRequest(
                `${API_URL}/questions/${encodeURIComponent(questionId)}`,
                { method: "DELETE" }
            );

            if (editingQuestionId === questionId) {
                editingQuestionId = null;
            }

            await loadQuestionsForExam(activeQuestionExam._id);

            showMessage(
                data.message || "Question deleted successfully!",
                "success"
            );

        } catch (error) {
            showMessage(error.message, "danger");

            deleteButton.disabled = false;
            deleteButton.textContent = "Delete";
        }
    }

    async function publishActiveExam() {
        if (!activeQuestionExam) {
            return;
        }

        const totalMarks = currentQuestions.reduce(
            (sum, question) => sum + Number(question.marks || 0),
            0
        );

        if (currentQuestions.length === 0) {
            alert("Please add at least one question before publishing.");
            return;
        }

        if (totalMarks !== Number(activeQuestionExam.totalMarks)) {
            alert(
                `Question marks total ${totalMarks}, but this exam requires ` +
                `${activeQuestionExam.totalMarks} marks. Please correct the marks first.`
            );
            return;
        }

        if (!confirm("Are you sure you want to publish this examination?")) {
            return;
        }

        const publishButton =
            document.getElementById("publishFromWorkflowButton");

        publishButton.disabled = true;
        publishButton.textContent = "Publishing...";

        try {
            const data = await apiRequest(
                `${API_URL}/exams/${encodeURIComponent(activeQuestionExam._id)}/publish`,
                { method: "PATCH" }
            );

            activeQuestionExam.status = "published";

            showMessage(
                data.message || "Examination published successfully!",
                "success"
            );

            questionWorkflow.innerHTML = `
                <div class="p-4">
                    <div class="alert alert-success">
                        <h5>Examination published successfully!</h5>
                        Your examination is now published.
                    </div>

                    <h5>${escapeHTML(activeQuestionExam.title)}</h5>

                    <p>You can manage or rename this examination from Exam Management.</p>

                    <a href="exam-management.html" class="btn btn-primary">
                        Go to Exam Management
                    </a>

                    <a href="create-exam.html" class="btn btn-outline-primary ms-2">
                        Create Another Examination
                    </a>
                </div>
            `;

        } catch (error) {
            alert(error.message);

            publishButton.disabled = false;
            publishButton.textContent = "Publish Examination";
        }
    }
});
