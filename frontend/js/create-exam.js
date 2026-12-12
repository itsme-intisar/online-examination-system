
const API_URL = "https://online-examination-backend-819n.onrender.com/api";

document.addEventListener("DOMContentLoaded", function () {
    const examForm = document.getElementById("examForm");
    const pageMessage = document.getElementById("pageMessage");
    const submitExamButton = document.getElementById("submitExamButton");
    const questionWorkflow = document.getElementById("questionWorkflow");
    const logoutButton = document.getElementById("logoutButton");
    const dashboardLink = document.getElementById("dashboardLink");

    const token =
        sessionStorage.getItem("token") ||
        localStorage.getItem("token");

    const savedUser =
        sessionStorage.getItem("user") ||
        localStorage.getItem("user");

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

    let activeQuestionExam = null;
    let editingQuestionId = null;
    let currentQuestions = [];

    let bankQuestions = [];
    let selectedBankQuestionIds = new Set();
    let bankLoaded = false;
    let bankPanelOpen = false;
    let importingQuestions = false;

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

    function getQuestionMarksTotal(questions) {
        return questions.reduce(
            (sum, question) => sum + Number(question.marks || 0),
            0
        );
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

    function getCurrentUserId() {
        return getId(user._id || user.id);
    }

    // --------------------------------------------------
    // EXAM OWNERSHIP
    // --------------------------------------------------

    function canManageExam(exam) {
        if (!exam) {
            return false;
        }

        if (user.role === "admin") {
            return true;
        }

        if (user.role !== "teacher") {
            return false;
        }

        const currentUserId = getCurrentUserId();
        const examCreatorId = getId(exam.createdBy);

        return Boolean(
            currentUserId &&
            examCreatorId &&
            currentUserId === examCreatorId
        );
    }

    // --------------------------------------------------
    // QUESTION OWNERSHIP
    // --------------------------------------------------

    function getQuestionCreatorId(question) {
        return getId(question.createdBy);
    }

    function canManageQuestion(question) {
        if (user.role === "admin") {
            return true;
        }

        if (
            user.role !== "teacher" ||
            !activeQuestionExam ||
            !canManageExam(activeQuestionExam)
        ) {
            return false;
        }

        const currentUserId = getCurrentUserId();
        const questionCreatorId = getQuestionCreatorId(question);

        return Boolean(
            currentUserId &&
            questionCreatorId &&
            currentUserId === questionCreatorId
        );
    }

    function ensureExamManagementPermission() {
        if (!activeQuestionExam || !canManageExam(activeQuestionExam)) {
            showMessage(
                "You cannot manage questions in another Teacher's examination.",
                "danger"
            );

            return false;
        }

        return true;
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
        const questionMarks = getQuestionMarksTotal(currentQuestions);
        const remainingMarks = totalMarks - questionMarks;
        const marksMatch = questionMarks === totalMarks;
        const canManageActiveExam = canManageExam(activeQuestionExam);

        questionWorkflow.style.display = "block";

        questionWorkflow.innerHTML = `
            <div class="p-3 p-md-4">

                <div class="mb-4">
                    <span class="badge bg-success mb-2">EXAMINATION SAVED</span>
                    <h4>Examination Questions</h4>
                    <h5 class="text-primary">
                        ${escapeHTML(activeQuestionExam.title)}
                    </h5>
                    <p class="text-muted mb-0">
                        ${canManageActiveExam
                ? "Add questions manually or import reusable questions from your shared Question Bank."
                : "You can view this examination and its questions, but only its owner or Admin can manage them."
            }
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
                ? "All marks match the examination total."
                : remainingMarks > 0
                    ? `You still need to add ${remainingMarks} mark(s) to match the examination total.`
                    : "Question marks exceed the examination total."
            }
                </div>

                ${canManageActiveExam ? `
                    <div class="card border-primary mb-4">
                        <div class="card-body">

                            <div class="d-flex flex-wrap justify-content-between align-items-center gap-2">
                                <div>
                                    <h5 class="mb-1">Shared Question Bank</h5>
                                    <p class="text-muted mb-0">
                                        Select existing MCQ and CQ questions and copy them into this examination.
                                    </p>
                                </div>

                                <button
                                    type="button"
                                    class="btn btn-outline-primary"
                                    id="toggleBankButton">
                                    ${bankPanelOpen ? "Hide Question Bank" : "Browse Question Bank"}
                                </button>
                            </div>

                            <div id="bankImportPanel" class="mt-4" style="display: ${bankPanelOpen ? "block" : "none"};">

                                <div id="bankMessage" class="mb-3"></div>

                                <div class="row g-2 mb-3">
                                    <div class="col-md-6">
                                        <input
                                            type="search"
                                            class="form-control"
                                            id="bankSearch"
                                            placeholder="Search questions...">
                                    </div>

                                    <div class="col-md-3">
                                        <select class="form-select" id="bankTypeFilter">
                                            <option value="all">All Types</option>
                                            <option value="mcq">MCQ Only</option>
                                            <option value="cq">CQ Only</option>
                                        </select>
                                    </div>

                                    <div class="col-md-3">
                                        <button
                                            type="button"
                                            class="btn btn-outline-secondary w-100"
                                            id="refreshBankButton">
                                            Refresh
                                        </button>
                                    </div>
                                </div>

                                <div class="alert alert-light border">
                                    <strong>Selected questions:</strong>
                                    <span id="selectedBankCount">0</span>
                                    &nbsp; | &nbsp;
                                    <strong>Selected marks:</strong>
                                    <span id="selectedBankMarks">0</span>
                                    &nbsp; | &nbsp;
                                    <strong>Remaining marks:</strong>
                                    <span id="bankRemainingMarks">${remainingMarks}</span>
                                </div>

                                <div id="bankQuestionList">
                                    ${bankLoaded
                    ? renderBankQuestionList()
                    : `<div class="alert alert-info">Click Browse Question Bank to load questions.</div>`
                }
                                </div>

                                <button
                                    type="button"
                                    class="btn btn-primary mt-3"
                                    id="importBankQuestionsButton"
                                    ${selectedBankQuestionIds.size === 0 || importingQuestions ? "disabled" : ""}>
                                    Import Selected Questions
                                </button>

                            </div>
                        </div>
                    </div>

                    <form id="questionForm" class="bg-light border rounded p-3 mb-4">

                        <h5 class="mb-3" id="questionFormHeading">
                            Add a Question
                        </h5>

                        <div class="mb-3">
                            <label for="questionType" class="form-label">Question Type *</label>
                            <select class="form-select" id="questionType" required>
                                <option value="mcq">MCQ</option>
                                <option value="cq">CQ</option>
                            </select>
                        </div>

                        <div class="mb-3">
                            <label for="questionText" class="form-label">Question *</label>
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
                                <label for="correctAnswer" class="form-label">Correct Answer *</label>
                                <select class="form-select" id="correctAnswer">
                                    <option value="">Select the correct option</option>
                                    <option value="0">Option A</option>
                                    <option value="1">Option B</option>
                                    <option value="2">Option C</option>
                                    <option value="3">Option D</option>
                                </select>
                            </div>

                            <div class="mb-3">
                                <label for="negativeMarks" class="form-label">Negative Marks</label>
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
                            <label for="questionMarks" class="form-label">Question Marks *</label>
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
                ` : `
                    <div class="alert alert-warning">
                        This examination belongs to another Teacher. Question management is disabled.
                    </div>
                `}

                <div class="mb-3">
                    <h5>Saved Questions (${currentQuestions.length})</h5>
                </div>

                <div id="questionList">
                    ${renderQuestionList()}
                </div>

                <div class="d-flex flex-wrap gap-2 mt-4">
                    ${canManageActiveExam && activeQuestionExam.status !== "published" ? `
                        <button
                            type="button"
                            class="btn btn-success"
                            id="publishFromWorkflowButton"
                            ${!marksMatch || currentQuestions.length === 0 ? "disabled" : ""}>
                            Publish Examination
                        </button>
                    ` : ""}

                    <a href="exam-management.html" class="btn btn-outline-primary">
                        Go to Exam Management
                    </a>
                </div>

            </div>
        `;

        const questionType = document.getElementById("questionType");

        if (questionType) {
            questionType.addEventListener("change", toggleQuestionTypeFields);
        }

        const questionForm = document.getElementById("questionForm");

        if (questionForm) {
            questionForm.addEventListener("submit", saveQuestion);
        }

        const cancelButton = document.getElementById("cancelQuestionEditButton");

        if (cancelButton) {
            cancelButton.addEventListener("click", resetQuestionForm);
        }

        const publishButton = document.getElementById("publishFromWorkflowButton");

        if (publishButton) {
            publishButton.addEventListener("click", publishActiveExam);
        }

        const toggleBankButton = document.getElementById("toggleBankButton");

        if (toggleBankButton) {
            toggleBankButton.addEventListener("click", toggleQuestionBank);
        }

        const bankSearch = document.getElementById("bankSearch");

        if (bankSearch) {
            bankSearch.addEventListener("input", renderBankQuestionListIntoPage);
        }

        const bankTypeFilter = document.getElementById("bankTypeFilter");

        if (bankTypeFilter) {
            bankTypeFilter.addEventListener("change", renderBankQuestionListIntoPage);
        }

        const refreshBankButton = document.getElementById("refreshBankButton");

        if (refreshBankButton) {
            refreshBankButton.addEventListener("click", loadBankQuestions);
        }

        const importButton = document.getElementById("importBankQuestionsButton");

        if (importButton) {
            importButton.addEventListener("click", importSelectedBankQuestions);
        }

        questionWorkflow.querySelectorAll(".bank-question-checkbox")
            .forEach(function (checkbox) {
                checkbox.addEventListener("change", function () {
                    updateBankSelection(checkbox.dataset.id, checkbox.checked);
                });
            });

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

        if (questionType) {
            toggleQuestionTypeFields();
        }
    }

    // --------------------------------------------------
    // QUESTION BANK
    // --------------------------------------------------

    async function toggleQuestionBank() {
        if (!ensureExamManagementPermission()) {
            return;
        }

        bankPanelOpen = !bankPanelOpen;

        renderQuestionWorkflow();

        if (bankPanelOpen && !bankLoaded) {
            await loadBankQuestions();
        }
    }

    async function loadBankQuestions() {
        if (!ensureExamManagementPermission()) {
            return;
        }

        const list = document.getElementById("bankQuestionList");
        const message = document.getElementById("bankMessage");
        const refreshButton = document.getElementById("refreshBankButton");

        if (!list) {
            return;
        }

        list.innerHTML = `
            <div class="alert alert-info">
                Loading shared questions...
            </div>
        `;

        if (refreshButton) {
            refreshButton.disabled = true;
        }

        if (message) {
            message.innerHTML = "";
        }

        try {
            const data = await apiRequest(`${API_URL}/question-bank`);

            bankQuestions = data.questions || [];
            bankLoaded = true;

            const availableIds = new Set(
                bankQuestions.map(question => question._id)
            );

            selectedBankQuestionIds = new Set(
                [...selectedBankQuestionIds].filter(id => availableIds.has(id))
            );

            renderBankQuestionListIntoPage();

        } catch (error) {
            list.innerHTML = `
                <div class="alert alert-danger">
                    Could not load the Question Bank: ${escapeHTML(error.message)}
                </div>
            `;

        } finally {
            if (refreshButton) {
                refreshButton.disabled = false;
            }
        }
    }

    function renderBankQuestionList() {
        if (!bankLoaded) {
            return `
                <div class="alert alert-info">
                    Question Bank has not been loaded yet.
                </div>
            `;
        }

        const searchElement = document.getElementById("bankSearch");
        const filterElement = document.getElementById("bankTypeFilter");

        const search = searchElement
            ? searchElement.value.trim().toLowerCase()
            : "";

        const filter = filterElement
            ? filterElement.value
            : "all";

        const filteredQuestions = bankQuestions.filter(function (question) {
            const matchesSearch =
                String(question.questionText || "")
                    .toLowerCase()
                    .includes(search);

            const matchesType =
                filter === "all" || question.questionType === filter;

            return matchesSearch && matchesType;
        });

        if (filteredQuestions.length === 0) {
            return `
                <div class="alert alert-secondary">
                    No matching questions found in the Question Bank.
                </div>
            `;
        }

        return filteredQuestions.map(function (question) {
            const isMCQ = question.questionType === "mcq";
            const isSelected = selectedBankQuestionIds.has(question._id);

            const creator =
                question.createdBy && typeof question.createdBy === "object"
                    ? question.createdBy.name || "Unknown"
                    : "Unknown";

            return `
                <div class="card mb-2 ${isSelected ? "border-primary" : ""}">
                    <div class="card-body">
                        <div class="d-flex align-items-start gap-2">

                            <div class="pt-1">
                                <input
                                    type="checkbox"
                                    class="form-check-input bank-question-checkbox"
                                    data-id="${escapeHTML(question._id)}"
                                    ${isSelected ? "checked" : ""}>
                            </div>

                            <div class="flex-grow-1">
                                <div class="d-flex flex-wrap justify-content-between gap-2 mb-2">
                                    <div>
                                        <span class="badge ${isMCQ ? "bg-primary" : "bg-info text-dark"}">
                                            ${isMCQ ? "MCQ" : "CQ"}
                                        </span>

                                        <span class="badge bg-secondary">
                                            ${escapeHTML(question.marks)} mark(s)
                                        </span>
                                    </div>

                                    <small class="text-muted">
                                        Added by ${escapeHTML(creator)}
                                    </small>
                                </div>

                                <p class="mb-2">
                                    ${escapeHTML(question.questionText)}
                                </p>

                                ${isMCQ
                    ? `
                                        <ol type="A" class="small mb-2">
                                            ${(question.options || []).map(function (option) {
                        return `<li>${escapeHTML(option)}</li>`;
                    }).join("")}
                                        </ol>

                                        <small class="text-success">
                                            Correct answer: ${escapeHTML(question.correctAnswer)}
                                        </small>

                                        <br>

                                        <small class="text-muted">
                                            Negative marks: ${escapeHTML(question.negativeMarks ?? 0)}
                                        </small>
                                    `
                    : ""
                }
                            </div>
                        </div>
                    </div>
                </div>
            `;
        }).join("");
    }

    function renderBankQuestionListIntoPage() {
        const list = document.getElementById("bankQuestionList");

        if (!list) {
            return;
        }

        list.innerHTML = renderBankQuestionList();

        list.querySelectorAll(".bank-question-checkbox")
            .forEach(function (checkbox) {
                checkbox.addEventListener("change", function () {
                    updateBankSelection(
                        checkbox.dataset.id,
                        checkbox.checked
                    );
                });
            });

        updateBankSelectionSummary();
    }

    function updateBankSelection(questionId, checked) {
        if (!ensureExamManagementPermission()) {
            return;
        }

        if (checked) {
            selectedBankQuestionIds.add(questionId);
        } else {
            selectedBankQuestionIds.delete(questionId);
        }

        updateBankSelectionSummary();

        const list = document.getElementById("bankQuestionList");

        if (list) {
            list.querySelectorAll(".bank-question-checkbox")
                .forEach(function (checkbox) {
                    if (checkbox.dataset.id === questionId) {
                        checkbox.checked = checked;
                    }
                });

            list.querySelectorAll(".card").forEach(function (card) {
                const checkbox = card.querySelector(".bank-question-checkbox");

                if (checkbox) {
                    card.classList.toggle("border-primary", checkbox.checked);
                }
            });
        }
    }

    function getSelectedBankQuestions() {
        return bankQuestions.filter(question =>
            selectedBankQuestionIds.has(question._id)
        );
    }

    function updateBankSelectionSummary() {
        const selected = getSelectedBankQuestions();
        const selectedMarks = getQuestionMarksTotal(selected);

        const remainingMarks = activeQuestionExam
            ? Number(activeQuestionExam.totalMarks) -
            getQuestionMarksTotal(currentQuestions)
            : 0;

        const countElement = document.getElementById("selectedBankCount");
        const marksElement = document.getElementById("selectedBankMarks");
        const remainingElement = document.getElementById("bankRemainingMarks");
        const importButton = document.getElementById("importBankQuestionsButton");

        if (countElement) {
            countElement.textContent = selected.length;
        }

        if (marksElement) {
            marksElement.textContent = selectedMarks;
        }

        if (remainingElement) {
            remainingElement.textContent = remainingMarks;
        }

        if (importButton) {
            const exceedsRemaining = selectedMarks > remainingMarks;

            importButton.disabled =
                selected.length === 0 ||
                importingQuestions ||
                exceedsRemaining;

            importButton.textContent = importingQuestions
                ? "Importing..."
                : "Import Selected Questions";

            const message = document.getElementById("bankMessage");

            if (message && selected.length > 0 && exceedsRemaining) {
                message.innerHTML = `
                    <div class="alert alert-warning">
                        The selected questions have ${selectedMarks} marks,
                        but only ${remainingMarks} marks remain in this examination.
                        Please select fewer questions.
                    </div>
                `;
            } else if (message && selected.length > 0) {
                message.innerHTML = `
                    <div class="alert alert-info">
                        Your selected questions fit within the remaining examination marks.
                    </div>
                `;
            } else if (message) {
                message.innerHTML = "";
            }
        }
    }

    async function importSelectedBankQuestions() {
        if (
            importingQuestions ||
            !activeQuestionExam ||
            !ensureExamManagementPermission()
        ) {
            return;
        }

        const selected = getSelectedBankQuestions();

        if (selected.length === 0) {
            return;
        }

        const selectedMarks = getQuestionMarksTotal(selected);

        const remainingMarks =
            Number(activeQuestionExam.totalMarks) -
            getQuestionMarksTotal(currentQuestions);

        if (selectedMarks > remainingMarks) {
            alert(
                `Selected questions have ${selectedMarks} marks, but only ${remainingMarks} marks remain.`
            );
            return;
        }

        if (!confirm(
            `Import ${selected.length} question(s) worth ${selectedMarks} marks into this examination?`
        )) {
            return;
        }

        importingQuestions = true;
        updateBankSelectionSummary();

        let importedCount = 0;
        const failedQuestions = [];

        try {
            for (const bankQuestion of selected) {
                const questionData = {
                    exam: activeQuestionExam._id,
                    questionType: bankQuestion.questionType,
                    questionText: bankQuestion.questionText,
                    marks: Number(bankQuestion.marks),
                    negativeMarks: Number(bankQuestion.negativeMarks || 0)
                };

                if (bankQuestion.questionType === "mcq") {
                    questionData.options = [...(bankQuestion.options || [])];
                    questionData.correctAnswer = bankQuestion.correctAnswer;
                }

                try {
                    await apiRequest(`${API_URL}/questions`, {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json"
                        },
                        body: JSON.stringify(questionData)
                    });

                    importedCount++;
                    selectedBankQuestionIds.delete(bankQuestion._id);

                } catch (error) {
                    failedQuestions.push({
                        question: bankQuestion.questionText,
                        message: error.message
                    });
                }
            }

            await loadQuestionsForExam(activeQuestionExam._id);

            bankPanelOpen = true;
            renderQuestionWorkflow();

            const bankMessage = document.getElementById("bankMessage");

            if (failedQuestions.length === 0) {
                showMessage(
                    `${importedCount} question(s) imported successfully. You can now edit them independently.`,
                    "success"
                );
            } else {
                showMessage(
                    `${importedCount} question(s) imported successfully. ${failedQuestions.length} question(s) could not be imported. The failed questions remain selected so you can retry.`,
                    "warning"
                );

                if (bankMessage) {
                    bankMessage.innerHTML = `
                        <div class="alert alert-warning">
                            <strong>Some questions could not be imported:</strong>
                            <ul class="mb-0 mt-2">
                                ${failedQuestions.map(item => `
                                    <li>
                                        ${escapeHTML(item.question)}:
                                        ${escapeHTML(item.message)}
                                    </li>
                                `).join("")}
                            </ul>
                        </div>
                    `;
                }
            }

        } catch (error) {
            showMessage(
                `Import operation could not be completed: ${error.message}`,
                "danger"
            );

        } finally {
            importingQuestions = false;
            updateBankSelectionSummary();
        }
    }

    // --------------------------------------------------
    // EXAMINATION QUESTION LIST
    // --------------------------------------------------

    function renderQuestionList() {
        if (currentQuestions.length === 0) {
            return `
                <div class="alert alert-secondary">
                    No questions have been added yet.
                </div>
            `;
        }

        return currentQuestions.map(function (question, index) {
            const isMCQ = question.questionType === "mcq";
            const canManage = canManageQuestion(question);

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

    // --------------------------------------------------
    // LOAD EXAMINATION AND ITS QUESTIONS
    // --------------------------------------------------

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

            if (!activeQuestionExam) {
                throw new Error("Examination information could not be loaded.");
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

    // --------------------------------------------------
    // MANUALLY ADD OR UPDATE QUESTION
    // --------------------------------------------------

    async function saveQuestion(event) {
        event.preventDefault();

        if (!ensureExamManagementPermission()) {
            return;
        }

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
            let url;
            let method;

            if (editingQuestionId) {
                const existingQuestion = currentQuestions.find(
                    question => getId(question._id) === getId(editingQuestionId)
                );

                if (!existingQuestion || !canManageQuestion(existingQuestion)) {
                    throw new Error(
                        "You cannot edit this question. Only its creator or Admin can edit it."
                    );
                }

                url = `${API_URL}/questions/${encodeURIComponent(editingQuestionId)}`;
                method = "PUT";

            } else {
                url = `${API_URL}/questions`;
                method = "POST";
            }

            const data = await apiRequest(url, {
                method,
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
        if (!ensureExamManagementPermission()) {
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
                "You can only edit questions created by you in your own examination. Admins can edit all questions.",
                "danger"
            );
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

    // --------------------------------------------------
    // DELETE QUESTION
    // --------------------------------------------------

    async function deleteQuestion(questionId, deleteButton) {
        if (!ensureExamManagementPermission()) {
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
                "You can only delete questions created by you in your own examination. Admins can delete all questions.",
                "danger"
            );
            return;
        }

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

            if (getId(editingQuestionId) === getId(questionId)) {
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

    // --------------------------------------------------
    // PUBLISH EXAMINATION
    // --------------------------------------------------

    async function publishActiveExam() {
        if (
            !activeQuestionExam ||
            !canManageExam(activeQuestionExam)
        ) {
            showMessage(
                "You cannot publish another Teacher's examination.",
                "danger"
            );
            return;
        }

        if (activeQuestionExam.status === "published") {
            showMessage(
                "This examination has already been published.",
                "warning"
            );
            return;
        }

        const totalMarks = getQuestionMarksTotal(currentQuestions);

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

        if (!publishButton) {
            return;
        }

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
