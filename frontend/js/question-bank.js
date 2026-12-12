
document.addEventListener("DOMContentLoaded", function () {

    // --------------------------------------------------
    // CONFIGURATION
    // --------------------------------------------------

    const API_URL = "https://online-examination-backend-819n.onrender.com/api";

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

    if (!["admin", "teacher"].includes(user.role)) {
        window.location.href = "login.html";
        return;
    }

    // --------------------------------------------------
    // ELEMENTS
    // --------------------------------------------------

    const dashboardLink = document.getElementById("dashboardLink");
    const logoutButton = document.getElementById("logoutButton");

    const showQuestionFormButton =
        document.getElementById("showQuestionForm");

    const questionForm = document.getElementById("questionForm");
    const questionFormElement =
        document.getElementById("questionFormElement");

    const formHeading = document.getElementById("formHeading");

    const questionType = document.getElementById("questionType");
    const questionText = document.getElementById("questionText");

    const mcqFields = document.getElementById("mcqFields");

    const optionInputs = Array.from(
        document.querySelectorAll(".mcq-option")
    );

    const correctAnswer = document.getElementById("correctAnswer");
    const negativeMarks = document.getElementById("negativeMarks");
    const questionMarks = document.getElementById("questionMarks");

    const saveQuestionButton =
        document.getElementById("saveQuestion");

    const cancelQuestionButton =
        document.getElementById("cancelQuestion");

    const questionsTableBody =
        document.getElementById("questionsTableBody");

    const questionCount = document.getElementById("questionCount");

    const questionTypeFilter =
        document.getElementById("questionTypeFilter");

    const questionSearch =
        document.getElementById("questionSearch");

    const questionSort =
        document.getElementById("questionSort");

    const refreshQuestionsButton =
        document.getElementById("refreshQuestions");

    const messageArea = document.getElementById("messageArea");

    // --------------------------------------------------
    // STATE
    // --------------------------------------------------

    let questions = [];
    let editingQuestionId = null;

    const currentUserId = getId(user);

    // --------------------------------------------------
    // ID HELPER
    // --------------------------------------------------

    function getId(value) {

        if (!value) {
            return null;
        }

        if (typeof value === "string") {
            return value;
        }

        if (typeof value === "object") {
            if (value._id) {
                return getId(value._id);
            }

            if (value.id) {
                return getId(value.id);
            }

            if (value.$oid) {
                return value.$oid;
            }

            if (typeof value.toString === "function") {
                const id = value.toString();

                if (id !== "[object Object]") {
                    return id;
                }
            }
        }

        return null;
    }

    // --------------------------------------------------
    // DASHBOARD NAVIGATION
    // --------------------------------------------------

    dashboardLink.href =
        user.role === "admin"
            ? "admin-dashboard.html"
            : "teacher-dashboard.html";

    // --------------------------------------------------
    // LOGOUT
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
    // API HELPER
    // --------------------------------------------------

    async function apiRequest(endpoint, options = {}) {

        const response = await fetch(
            `${API_URL}${endpoint}`,
            {
                ...options,
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`,
                    ...(options.headers || {}),
                },
            }
        );

        let data;

        try {
            data = await response.json();
        } catch (error) {
            throw new Error("The server returned an invalid response.");
        }

        if (!response.ok) {
            throw new Error(
                data.message || "Something went wrong."
            );
        }

        return data;
    }

    // --------------------------------------------------
    // MESSAGE HELPERS
    // --------------------------------------------------

    function showMessage(message, type = "success") {

        messageArea.textContent = message;
        messageArea.className = `alert alert-${type} mb-3`;

        window.scrollTo({
            top: 0,
            behavior: "smooth",
        });
    }

    function clearMessage() {

        messageArea.textContent = "";
        messageArea.className = "";
    }

    // --------------------------------------------------
    // QUESTION OWNERSHIP
    // --------------------------------------------------

    function canManageQuestion(question) {

        // Admin can manage every question.
        if (user.role === "admin") {
            return true;
        }

        // Teachers can manage only their own questions.
        const creatorId = getId(question.createdBy);

        if (!currentUserId || !creatorId) {
            return false;
        }

        return String(currentUserId) === String(creatorId);
    }

    // --------------------------------------------------
    // LOAD SHARED QUESTION BANK
    // --------------------------------------------------

    async function loadQuestions() {

        questionsTableBody.innerHTML = "";

        const loadingRow = document.createElement("tr");
        const loadingCell = document.createElement("td");

        loadingCell.colSpan = 6;
        loadingCell.className = "text-center text-muted";
        loadingCell.textContent = "Loading questions...";

        loadingRow.appendChild(loadingCell);
        questionsTableBody.appendChild(loadingRow);

        questionCount.textContent = "Loading questions...";

        try {

            const data = await apiRequest("/question-bank");

            questions = data.questions || [];

            displayQuestions();

        } catch (error) {

            questionsTableBody.innerHTML = "";

            const row = document.createElement("tr");
            const cell = document.createElement("td");

            cell.colSpan = 6;
            cell.className = "text-center text-danger";
            cell.textContent = error.message;

            row.appendChild(cell);
            questionsTableBody.appendChild(row);

            questionCount.textContent = "Failed to load questions.";
        }
    }

    // --------------------------------------------------
    // DISPLAY QUESTIONS
    // --------------------------------------------------

    function displayQuestions() {

        questionsTableBody.innerHTML = "";

        let filteredQuestions = [...questions];

        const selectedType = questionTypeFilter.value;

        if (selectedType !== "all") {
            filteredQuestions = filteredQuestions.filter(
                question => question.questionType === selectedType
            );
        }

        const searchText = questionSearch.value
            .trim()
            .toLowerCase();

        if (searchText) {
            filteredQuestions = filteredQuestions.filter(
                question =>
                    question.questionText
                        .toLowerCase()
                        .includes(searchText)
            );
        }

        if (questionSort.value === "oldest") {

            filteredQuestions.sort(
                (a, b) =>
                    new Date(a.createdAt) - new Date(b.createdAt)
            );

        } else {

            filteredQuestions.sort(
                (a, b) =>
                    new Date(b.createdAt) - new Date(a.createdAt)
            );
        }

        if (filteredQuestions.length === 0) {

            const row = document.createElement("tr");
            const cell = document.createElement("td");

            cell.colSpan = 6;
            cell.className = "text-center text-muted";

            cell.textContent =
                questions.length === 0
                    ? "The Question Bank is empty. Add your first question!"
                    : "No questions match your search or filter.";

            row.appendChild(cell);
            questionsTableBody.appendChild(row);

            questionCount.textContent =
                `Showing 0 of ${questions.length} questions.`;

            return;
        }

        filteredQuestions.forEach((question, index) => {

            const row = document.createElement("tr");

            const numberCell = document.createElement("td");
            numberCell.textContent = index + 1;

            const textCell = document.createElement("td");
            textCell.textContent = question.questionText;

            const typeCell = document.createElement("td");
            typeCell.textContent =
                question.questionType.toUpperCase();

            const marksCell = document.createElement("td");
            marksCell.textContent = question.marks;

            const creatorCell = document.createElement("td");

            const creatorName =
                question.createdBy &&
                    typeof question.createdBy === "object"
                    ? question.createdBy.name || "Unknown"
                    : "Unknown";

            creatorCell.textContent = creatorName;

            const actionsCell = document.createElement("td");
            actionsCell.className = "d-flex gap-2 flex-wrap";

            if (canManageQuestion(question)) {

                const editButton = document.createElement("button");

                editButton.type = "button";
                editButton.className = "btn btn-sm btn-primary";
                editButton.textContent = "Edit";

                editButton.addEventListener("click", function () {
                    editQuestion(question._id);
                });

                const deleteButton = document.createElement("button");

                deleteButton.type = "button";
                deleteButton.className = "btn btn-sm btn-danger";
                deleteButton.textContent = "Delete";

                deleteButton.addEventListener("click", function () {
                    deleteQuestion(question._id);
                });

                actionsCell.appendChild(editButton);
                actionsCell.appendChild(deleteButton);

            } else {

                actionsCell.textContent = "View only";
            }

            row.appendChild(numberCell);
            row.appendChild(textCell);
            row.appendChild(typeCell);
            row.appendChild(marksCell);
            row.appendChild(creatorCell);
            row.appendChild(actionsCell);

            questionsTableBody.appendChild(row);
        });

        questionCount.textContent =
            `Showing ${filteredQuestions.length} of ${questions.length} questions.`;
    }

    // --------------------------------------------------
    // MCQ OPTION HANDLING
    // --------------------------------------------------

    function updateCorrectAnswerOptions(selectedValue = "") {

        correctAnswer.innerHTML = "";

        const options = optionInputs.map(
            input => input.value.trim()
        );

        const validOptions = options.filter(
            option => option.length > 0
        );

        if (validOptions.length === 0) {

            const option = document.createElement("option");

            option.value = "";
            option.textContent = "Enter the four options first";

            correctAnswer.appendChild(option);

            return;
        }

        const placeholder = document.createElement("option");

        placeholder.value = "";
        placeholder.textContent = "Select the correct answer";

        correctAnswer.appendChild(placeholder);

        validOptions.forEach(value => {

            const option = document.createElement("option");

            option.value = value;
            option.textContent = value;

            correctAnswer.appendChild(option);
        });

        if (validOptions.includes(selectedValue)) {
            correctAnswer.value = selectedValue;
        }
    }

    optionInputs.forEach(input => {

        input.addEventListener("input", function () {

            const previousValue = correctAnswer.value;

            updateCorrectAnswerOptions(previousValue);
        });
    });

    // --------------------------------------------------
    // QUESTION TYPE HANDLING
    // --------------------------------------------------

    function updateQuestionTypeFields() {

        const isMCQ = questionType.value === "mcq";

        mcqFields.hidden = !isMCQ;

        optionInputs.forEach(input => {
            input.required = isMCQ;
        });

        correctAnswer.required = isMCQ;

        negativeMarks.required = false;
    }

    questionType.addEventListener(
        "change",
        updateQuestionTypeFields
    );

    // --------------------------------------------------
    // RESET AND CLOSE FORM
    // --------------------------------------------------

    function closeQuestionForm() {

        questionForm.hidden = true;

        editingQuestionId = null;

        questionFormElement.reset();

        questionType.disabled = false;
        questionType.value = "mcq";

        negativeMarks.value = "0";

        updateQuestionTypeFields();
        updateCorrectAnswerOptions();

        formHeading.textContent = "Add New Question";
        saveQuestionButton.textContent = "Save Question";
        saveQuestionButton.disabled = false;
    }

    cancelQuestionButton.addEventListener(
        "click",
        closeQuestionForm
    );

    // --------------------------------------------------
    // SHOW ADD QUESTION FORM
    // --------------------------------------------------

    showQuestionFormButton.addEventListener("click", function () {

        editingQuestionId = null;

        questionFormElement.reset();

        questionType.disabled = false;
        questionType.value = "mcq";

        negativeMarks.value = "0";

        updateQuestionTypeFields();
        updateCorrectAnswerOptions();

        formHeading.textContent = "Add New Question";
        saveQuestionButton.textContent = "Save Question";

        questionForm.hidden = false;

        questionForm.scrollIntoView({
            behavior: "smooth",
        });
    });

    // --------------------------------------------------
    // EDIT QUESTION
    // --------------------------------------------------

    function editQuestion(questionId) {

        const question = questions.find(
            item => item._id === questionId
        );

        if (!question) {
            showMessage("Question not found.", "danger");
            return;
        }

        if (!canManageQuestion(question)) {
            showMessage(
                "You can only edit questions you created.",
                "danger"
            );
            return;
        }

        editingQuestionId = questionId;

        questionFormElement.reset();

        questionType.value = question.questionType;
        questionType.disabled = true;

        questionText.value = question.questionText;
        questionMarks.value = question.marks;

        negativeMarks.value = question.negativeMarks || 0;

        if (question.questionType === "mcq") {

            optionInputs.forEach((input, index) => {
                input.value = question.options[index] || "";
            });

            updateCorrectAnswerOptions(question.correctAnswer);

        } else {

            optionInputs.forEach(input => {
                input.value = "";
            });

            updateCorrectAnswerOptions();
        }

        updateQuestionTypeFields();

        formHeading.textContent = "Edit Question";
        saveQuestionButton.textContent = "Update Question";

        questionForm.hidden = false;

        questionForm.scrollIntoView({
            behavior: "smooth",
        });
    }

    // --------------------------------------------------
    // SAVE OR UPDATE QUESTION
    // --------------------------------------------------

    questionFormElement.addEventListener(
        "submit",
        async function (event) {

            event.preventDefault();

            clearMessage();

            const selectedType = questionType.value;

            const payload = {
                questionText: questionText.value.trim(),
                marks: Number(questionMarks.value),
            };

            if (!payload.questionText) {
                showMessage(
                    "Please enter the question text.",
                    "warning"
                );
                return;
            }

            if (
                !Number.isFinite(payload.marks) ||
                payload.marks < 1
            ) {
                showMessage(
                    "Question marks must be at least 1.",
                    "warning"
                );
                return;
            }

            if (!editingQuestionId) {
                payload.questionType = selectedType;
            }

            if (selectedType === "mcq") {

                const options = optionInputs.map(
                    input => input.value.trim()
                );

                if (options.length !== 4 || options.some(option => !option)) {
                    showMessage(
                        "Please enter all four MCQ options.",
                        "warning"
                    );
                    return;
                }

                if (!correctAnswer.value) {
                    showMessage(
                        "Please select the correct answer.",
                        "warning"
                    );
                    return;
                }

                payload.options = options;
                payload.correctAnswer = correctAnswer.value;

                payload.negativeMarks = Number(
                    negativeMarks.value || 0
                );

                if (
                    !Number.isFinite(payload.negativeMarks) ||
                    payload.negativeMarks < 0
                ) {
                    showMessage(
                        "Negative marks cannot be less than zero.",
                        "warning"
                    );
                    return;
                }

            } else {

                payload.negativeMarks = 0;
            }

            saveQuestionButton.disabled = true;

            saveQuestionButton.textContent =
                editingQuestionId ? "Updating..." : "Saving...";

            try {

                if (editingQuestionId) {

                    await apiRequest(
                        `/question-bank/${editingQuestionId}`,
                        {
                            method: "PUT",
                            body: JSON.stringify(payload),
                        }
                    );

                    showMessage(
                        "Question updated successfully!",
                        "success"
                    );

                } else {

                    await apiRequest(
                        "/question-bank",
                        {
                            method: "POST",
                            body: JSON.stringify(payload),
                        }
                    );

                    showMessage(
                        "Question saved to the shared Question Bank!",
                        "success"
                    );
                }

                closeQuestionForm();

                await loadQuestions();

            } catch (error) {

                showMessage(error.message, "danger");

            } finally {

                saveQuestionButton.disabled = false;
            }
        }
    );

    // --------------------------------------------------
    // DELETE QUESTION
    // --------------------------------------------------

    async function deleteQuestion(questionId) {

        const question = questions.find(
            item => item._id === questionId
        );

        if (!question) {
            showMessage("Question not found.", "danger");
            return;
        }

        if (!canManageQuestion(question)) {
            showMessage(
                "You can only delete questions you created.",
                "danger"
            );
            return;
        }

        const confirmed = window.confirm(
            "Are you sure you want to permanently delete this question from the shared Question Bank?\n\n" +
            question.questionText +
            "\n\nQuestions already copied into examinations will not be affected."
        );

        if (!confirmed) {
            return;
        }

        clearMessage();

        try {

            await apiRequest(
                `/question-bank/${questionId}`,
                {
                    method: "DELETE",
                }
            );

            showMessage(
                "Question deleted from the Question Bank successfully!",
                "success"
            );

            await loadQuestions();

        } catch (error) {

            showMessage(error.message, "danger");
        }
    }

    // --------------------------------------------------
    // SEARCH, FILTER AND SORT
    // --------------------------------------------------

    questionSearch.addEventListener(
        "input",
        displayQuestions
    );

    questionTypeFilter.addEventListener(
        "change",
        displayQuestions
    );

    questionSort.addEventListener(
        "change",
        displayQuestions
    );

    refreshQuestionsButton.addEventListener(
        "click",
        function () {
            clearMessage();
            loadQuestions();
        }
    );

    // --------------------------------------------------
    // INITIALIZE PAGE
    // --------------------------------------------------

    updateQuestionTypeFields();

    loadQuestions();

});
