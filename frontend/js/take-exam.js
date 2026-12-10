
document.addEventListener("DOMContentLoaded", () => {
    const API_URL = "https://online-examination-backend-819n.onrender.com/api";

    // --------------------------------------------------
    // HTML ELEMENTS
    // --------------------------------------------------

    const pageMessage = document.getElementById("pageMessage");
    const loadingMessage = document.getElementById("loadingMessage");

    const examInformation = document.getElementById("examInformation");
    const examStatusMessage = document.getElementById("examStatusMessage");

    const mcqSection = document.getElementById("mcqSection");
    const mcqQuestionsContainer = document.getElementById("mcqQuestionsContainer");
    const mcqProgress = document.getElementById("mcqProgress");
    const answerProgress = document.getElementById("answerProgress");
    const examTimer = document.getElementById("examTimer");
    const submitMCQButton = document.getElementById("submitMCQButton");

    const mcqResultSection = document.getElementById("mcqResultSection");
    const mcqResultContent = document.getElementById("mcqResultContent");

    const cqSection = document.getElementById("cqSection");
    const cqQuestionsContainer = document.getElementById("cqQuestionsContainer");
    const cqUploadForm = document.getElementById("cqUploadForm");
    const answerPDF = document.getElementById("answerPDF");
    const submitCQButton = document.getElementById("submitCQButton");
    const cqSubmissionStatus = document.getElementById("cqSubmissionStatus");

    // --------------------------------------------------
    // AUTHENTICATION
    // --------------------------------------------------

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

        if (!user || user.role !== "student") {
            window.location.href = "login.html";
            return;
        }
    } catch (error) {
        localStorage.removeItem("user");
        sessionStorage.removeItem("user");

        window.location.href = "login.html";
        return;
    }

    // --------------------------------------------------
    // EXAMINATION INFORMATION
    // --------------------------------------------------

    const params = new URLSearchParams(window.location.search);
    const examId = params.get("examId");

    if (!examId) {
        showMessage("No examination was selected.", "danger");
        loadingMessage.classList.add("d-none");
        return;
    }

    let exam = null;
    let attemptId = null;
    let expiresAt = null;

    let mcqQuestions = [];
    let selectedAnswers = {};

    let timerInterval = null;
    let saveQueue = Promise.resolve();

    let isSubmittingMCQ = false;
    let isMCQSubmitted = false;
    let isCQSubmitted = false;

    let fiveMinuteWarningShown = false;
    let oneMinuteWarningShown = false;

    // --------------------------------------------------
    // GENERAL HELPERS
    // --------------------------------------------------

    function showMessage(message, type = "info") {
        pageMessage.textContent = message;
        pageMessage.className = `alert alert-${type} mb-3`;
    }

    function showExamStatus(message, type = "info") {
        examStatusMessage.textContent = message;
        examStatusMessage.className = `alert alert-${type}`;
        examStatusMessage.classList.remove("d-none");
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

    async function apiRequest(url, options = {}) {
        const response = await fetch(`${API_URL}${url}`, {
            ...options,
            headers: {
                Authorization: `Bearer ${token}`,
                ...(options.headers || {}),
            },
        });

        const data = await response.json().catch(() => ({}));

        if (response.status === 401) {
            localStorage.removeItem("token");
            localStorage.removeItem("user");

            sessionStorage.removeItem("token");
            sessionStorage.removeItem("user");

            window.location.href = "login.html";

            throw new Error("Your session has expired. Please log in again.");
        }

        if (!response.ok || data.success === false) {
            throw new Error(
                data.message || "The request could not be completed."
            );
        }

        return data;
    }

    function showExamInformation() {
        document.getElementById("examTitle").textContent = exam.title;

        document.getElementById("examDescription").textContent =
            exam.description || "No description provided.";

        document.getElementById("examInstructions").textContent =
            exam.instructions || "No additional instructions.";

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

        examInformation.classList.remove("d-none");
    }

    // --------------------------------------------------
    // EXAMINATION SCHEDULE
    // --------------------------------------------------

    function checkExamSchedule() {
        const now = new Date();
        const startTime = new Date(exam.startTime);
        const endTime = new Date(exam.endTime);

        if (now < startTime) {
            showExamStatus(
                `This examination has not started yet. It will start at ${formatDate(exam.startTime)}.`,
                "info"
            );

            return false;
        }

        if (now > endTime) {
            showExamStatus(
                "This examination has ended. Answer submissions are no longer accepted.",
                "warning"
            );

            return false;
        }

        return true;
    }

    // --------------------------------------------------
    // LOAD EXAMINATION QUESTIONS
    // --------------------------------------------------

    async function loadQuestions() {
        const data = await apiRequest(
            `/questions/exam/${examId}`
        );

        const questions = data.questions || [];

        mcqQuestions = questions.filter(
            question => question.questionType === "mcq"
        );

        const cqQuestions = questions.filter(
            question => question.questionType === "cq"
        );

        displayCQQuestions(cqQuestions);

        return {
            mcqCount: mcqQuestions.length,
            cqCount: cqQuestions.length,
        };
    }

    // --------------------------------------------------
    // CQ QUESTIONS
    // --------------------------------------------------

    function displayCQQuestions(questions) {
        if (questions.length === 0) {
            return;
        }

        cqSection.classList.remove("d-none");

        cqQuestionsContainer.replaceChildren();

        questions.forEach((question, index) => {
            const card = document.createElement("div");
            card.className = "border rounded p-3 mb-3";

            const heading = document.createElement("h6");
            heading.textContent = `Question ${index + 1}`;

            const questionText = document.createElement("p");
            questionText.textContent = question.questionText;

            const marks = document.createElement("small");
            marks.className = "text-muted";
            marks.textContent = `Marks: ${question.marks}`;

            card.append(heading, questionText, marks);
            cqQuestionsContainer.appendChild(card);
        });
    }

    // --------------------------------------------------
    // START MCQ EXAMINATION
    // --------------------------------------------------

    async function startMCQExam() {
        const data = await apiRequest(
            `/mcq/exams/${examId}/start`,
            {
                method: "POST",
            }
        );

        const attempt = data.attempt || data;

        if (!attempt.id) {
            throw new Error("The server did not return an attempt ID.");
        }

        if (!attempt.expiresAt) {
            throw new Error("The server did not return an examination expiry time.");
        }

        attemptId = attempt.id;
        expiresAt = attempt.expiresAt;

        mcqQuestions = attempt.questions || [];

        if (mcqQuestions.length === 0) {
            throw new Error("No MCQ questions were returned.");
        }

        mcqSection.classList.remove("d-none");

        displayMCQQuestions();

        // Start the timer only after the backend creates the attempt.
        startTimer();

        showMessage("Your MCQ examination has started.", "success");
    }

    // --------------------------------------------------
    // DISPLAY MCQ QUESTIONS
    // --------------------------------------------------

    function displayMCQQuestions() {
        mcqQuestionsContainer.replaceChildren();

        mcqProgress.textContent =
            `Total MCQ Questions: ${mcqQuestions.length}`;

        mcqQuestions.forEach((question, index) => {
            const questionId = question.id || question._id;

            const card = document.createElement("div");
            card.className = "border rounded p-3 mb-4";

            const heading = document.createElement("h5");
            heading.textContent = `Question ${index + 1}`;

            const questionText = document.createElement("p");
            questionText.textContent = question.questionText;

            const marks = document.createElement("small");
            marks.className = "text-muted d-block mb-3";
            marks.textContent =
                `Marks: ${question.marks} | Negative Marks: ${question.negativeMarks || 0}`;

            card.append(heading, questionText, marks);

            const options = question.options || [];

            options.forEach((option, optionIndex) => {
                const wrapper = document.createElement("div");
                wrapper.className = "form-check mb-2";

                const input = document.createElement("input");
                input.type = "radio";
                input.className = "form-check-input";
                input.name = `question-${questionId}`;
                input.id = `question-${questionId}-option-${optionIndex}`;
                input.value = option;

                input.checked = selectedAnswers[questionId] === option;

                input.addEventListener("change", () => {
                    selectedAnswers[questionId] = option;

                    updateAnswerProgress();

                    queueAnswerSave();
                });

                const label = document.createElement("label");
                label.className = "form-check-label";
                label.htmlFor = input.id;
                label.textContent = option;

                wrapper.append(input, label);
                card.appendChild(wrapper);
            });

            mcqQuestionsContainer.appendChild(card);
        });

        updateAnswerProgress();
    }

    function updateAnswerProgress() {
        const answeredCount = Object.keys(selectedAnswers).length;

        answerProgress.textContent =
            `Answered: ${answeredCount} / ${mcqQuestions.length}`;
    }

    // --------------------------------------------------
    // SAVE MCQ ANSWERS
    // --------------------------------------------------

    function getAnswerPayload() {
        return Object.entries(selectedAnswers).map(
            ([question, selectedAnswer]) => ({
                question,
                selectedAnswer,
            })
        );
    }

    async function saveMCQAnswers() {
        if (!attemptId || isMCQSubmitted) {
            return;
        }

        await apiRequest(
            `/mcq/attempts/${attemptId}/answers`,
            {
                method: "PATCH",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    answers: getAnswerPayload(),
                }),
            }
        );
    }

    function queueAnswerSave() {
        if (!attemptId || isMCQSubmitted) {
            return;
        }

        saveQueue = saveQueue
            .then(() => saveMCQAnswers())
            .catch(error => {
                console.error("Answer saving error:", error);

                showMessage(
                    "Some answers could not be saved. Please check your connection.",
                    "warning"
                );
            });
    }

    // --------------------------------------------------
    // MCQ TIMER
    // --------------------------------------------------

    function prepareTimerDisplay() {
        if (!examTimer) {
            return;
        }

        examTimer.classList.add(
            "badge",
            "rounded-pill",
            "fs-4",
            "px-4",
            "py-3",
            "bg-success",
            "text-white"
        );

        examTimer.style.fontFamily = "monospace";
        examTimer.style.fontVariantNumeric = "tabular-nums";
        examTimer.style.minWidth = "190px";
        examTimer.style.display = "inline-block";
        examTimer.style.textAlign = "center";

        examTimer.setAttribute("role", "timer");
        examTimer.setAttribute("aria-live", "off");
        examTimer.setAttribute("aria-label", "Examination time remaining");
    }

    function updateTimerColor(remainingSeconds) {
        if (!examTimer) {
            return;
        }

        examTimer.classList.remove(
            "bg-success",
            "bg-warning",
            "bg-danger",
            "text-white",
            "text-dark"
        );

        if (remainingSeconds <= 60) {
            examTimer.classList.add("bg-danger", "text-white");
        } else if (remainingSeconds <= 300) {
            examTimer.classList.add("bg-warning", "text-dark");
        } else {
            examTimer.classList.add("bg-success", "text-white");
        }
    }

    function formatTimer(totalSeconds) {
        const hours = Math.floor(totalSeconds / 3600);
        const minutes = Math.floor((totalSeconds % 3600) / 60);
        const seconds = totalSeconds % 60;

        return [
            String(hours).padStart(2, "0"),
            String(minutes).padStart(2, "0"),
            String(seconds).padStart(2, "0"),
        ].join(":");
    }

    function startTimer() {
        if (timerInterval) {
            clearInterval(timerInterval);
        }

        fiveMinuteWarningShown = false;
        oneMinuteWarningShown = false;

        prepareTimerDisplay();

        updateTimer();

        timerInterval = setInterval(updateTimer, 1000);
    }

    function updateTimer() {
        if (!expiresAt || isMCQSubmitted || isSubmittingMCQ) {
            return;
        }

        // Calculate time using the backend-provided expiry timestamp.
        const remainingMilliseconds =
            new Date(expiresAt).getTime() - Date.now();

        if (remainingMilliseconds <= 0) {
            examTimer.textContent = "00:00:00";
            examTimer.classList.remove("bg-success", "bg-warning", "text-dark");
            examTimer.classList.add("bg-danger", "text-white");

            clearInterval(timerInterval);
            timerInterval = null;

            showMessage(
                "Time is over! Your examination is being submitted automatically.",
                "danger"
            );

            submitMCQExam(true);

            return;
        }

        // Round up so the timer never displays zero while time remains.
        const remainingSeconds = Math.ceil(
            remainingMilliseconds / 1000
        );

        examTimer.textContent = formatTimer(remainingSeconds);

        updateTimerColor(remainingSeconds);

        // Five-minute warning.
        if (
            remainingSeconds <= 300 &&
            remainingSeconds > 60 &&
            !fiveMinuteWarningShown
        ) {
            fiveMinuteWarningShown = true;

            showMessage(
                "Warning: Only 5 minutes or less remain in your examination!",
                "warning"
            );
        }

        // One-minute warning.
        if (
            remainingSeconds <= 60 &&
            !oneMinuteWarningShown
        ) {
            oneMinuteWarningShown = true;

            showMessage(
                "Urgent: Only 1 minute or less remains! Please finish your examination.",
                "danger"
            );
        }
    }

    // --------------------------------------------------
    // SUBMIT MCQ EXAMINATION
    // --------------------------------------------------

    async function submitMCQExam(autoSubmitted = false) {
        if (!attemptId || isMCQSubmitted || isSubmittingMCQ) {
            return;
        }

        if (!autoSubmitted) {
            const confirmed = window.confirm(
                "Are you sure you want to submit your MCQ examination?"
            );

            if (!confirmed) {
                return;
            }
        }

        isSubmittingMCQ = true;
        submitMCQButton.disabled = true;

        try {
            await saveQueue;

            // Save the latest answers before submission.
            await saveMCQAnswers();

            const data = await apiRequest(
                `/mcq/attempts/${attemptId}/submit`,
                {
                    method: "POST",
                }
            );

            isMCQSubmitted = true;

            if (timerInterval) {
                clearInterval(timerInterval);
                timerInterval = null;
            }

            mcqSection.classList.add("d-none");

            displayMCQResult(data.result || data);

            showMessage(
                autoSubmitted
                    ? "Your MCQ examination was automatically submitted because time expired."
                    : "Your MCQ examination was submitted successfully.",
                "success"
            );

        } catch (error) {
            console.error("MCQ submission error:", error);

            showMessage(
                error.message || "Failed to submit MCQ examination.",
                "danger"
            );

            submitMCQButton.disabled = false;
        } finally {
            isSubmittingMCQ = false;
        }
    }

    submitMCQButton.addEventListener("click", () => {
        submitMCQExam(false);
    });

    // --------------------------------------------------
    // DISPLAY MCQ RESULT
    // --------------------------------------------------

    function displayMCQResult(result) {
        mcqResultContent.replaceChildren();

        const details = [
            ["Correct Answers", result.correctAnswers],
            ["Incorrect Answers", result.incorrectAnswers],
            ["Unanswered Questions", result.unansweredQuestions],
            ["Marks Obtained", result.marksObtained],
            ["Status", result.status],
        ];

        details.forEach(([label, value]) => {
            if (value === undefined || value === null) {
                return;
            }

            const paragraph = document.createElement("p");

            const strong = document.createElement("strong");
            strong.textContent = `${label}: `;

            paragraph.append(strong, document.createTextNode(value));

            mcqResultContent.appendChild(paragraph);
        });

        mcqResultSection.classList.remove("d-none");
    }

    // --------------------------------------------------
    // CQ PDF UPLOAD
    // --------------------------------------------------

    cqUploadForm.addEventListener("submit", async (event) => {
        event.preventDefault();

        if (isCQSubmitted) {
            return;
        }

        const file = answerPDF.files[0];

        if (!file) {
            showMessage("Please select your answer PDF.", "warning");
            return;
        }

        if (
            file.type !== "application/pdf" ||
            !file.name.toLowerCase().endsWith(".pdf")
        ) {
            showMessage("Only PDF files are allowed.", "danger");
            return;
        }

        const maxSize = 10 * 1024 * 1024;

        if (file.size > maxSize) {
            showMessage("The PDF file cannot exceed 10 MB.", "danger");
            return;
        }

        const confirmed = window.confirm(
            "Are you sure you want to submit this PDF? You cannot submit another file for this examination."
        );

        if (!confirmed) {
            return;
        }

        submitCQButton.disabled = true;

        try {
            const formData = new FormData();

            formData.append("answerPDF", file);

            const data = await apiRequest(
                `/submissions/${examId}`,
                {
                    method: "POST",
                    body: formData,
                }
            );

            isCQSubmitted = true;

            cqUploadForm.classList.add("d-none");

            cqSubmissionStatus.textContent =
                data.message || "Your CQ answers were submitted successfully.";

            cqSubmissionStatus.className = "alert alert-success";

            showMessage(
                "CQ answer PDF submitted successfully.",
                "success"
            );

        } catch (error) {
            console.error("CQ submission error:", error);

            showMessage(
                error.message || "Failed to upload CQ answers.",
                "danger"
            );

            submitCQButton.disabled = false;
        }
    });

    // --------------------------------------------------
    // INITIALIZE EXAMINATION
    // --------------------------------------------------

    async function initializeExam() {
        try {
            const data = await apiRequest(`/exams/${examId}`);

            exam = data.exam;

            if (!exam) {
                throw new Error("Examination information was not found.");
            }

            showExamInformation();

            loadingMessage.classList.add("d-none");

            if (!checkExamSchedule()) {
                return;
            }

            const counts = await loadQuestions();

            if (counts.mcqCount === 0 && counts.cqCount === 0) {
                showExamStatus(
                    "This examination does not contain any questions.",
                    "warning"
                );

                return;
            }

            if (counts.mcqCount > 0) {
                try {
                    await startMCQExam();
                } catch (error) {
                    console.error("MCQ start error:", error);

                    showExamStatus(
                        error.message +
                        " If you have already attempted this examination, check your examination history.",
                        "warning"
                    );
                }
            }

            if (counts.cqCount > 0) {
                cqSection.classList.remove("d-none");
            }

            if (counts.cqCount === 0) {
                cqSection.classList.add("d-none");
            }

        } catch (error) {
            console.error("Examination initialization error:", error);

            loadingMessage.classList.add("d-none");

            showMessage(
                error.message || "Unable to load the examination.",
                "danger"
            );
        }
    }

    // Start the page.
    initializeExam();
});
