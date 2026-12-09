
document.addEventListener("DOMContentLoaded", function () {

    // ELEMENTS
    const timer = document.querySelector(".exam-timer h3");
    const submitButton = document.querySelector(".submit-exam button");

    const questionCounter = document.getElementById("questionCounter");
    const progressPercentage = document.getElementById("progressPercentage");
    const progressBar = document.getElementById("examProgressBar");
    const questionNumber = document.getElementById("questionNumber");
    const questionText = document.getElementById("questionText");
    const answerOptionsContainer = document.getElementById("answerOptions");

    const previousButton = document.querySelector(".exam-navigation button:first-child");
    const nextButton = document.querySelector(".exam-navigation button:last-child");

    const continueButton = document.getElementById("continueToMCQ");
    const writtenSection = document.getElementById("writtenExamSection");
    const mcqSection = document.getElementById("mcqExamSection");

    const answerFiles = document.getElementById("answerFiles");
    const fileList = document.getElementById("fileList");

    // SAMPLE COMPUTER SCIENCE QUESTIONS
    const questions = [
        {
            question: "Which language is used to structure web pages?",
            options: ["Python", "HTML", "Java", "C++"],
            answer: 1
        },
        {
            question: "Which language is primarily used for styling web pages?",
            options: ["CSS", "SQL", "Python", "C"],
            answer: 0
        },
        {
            question: "Which HTML tag is used to create a hyperlink?",
            options: ["<link>", "<a>", "<href>", "<url>"],
            answer: 1
        },
        {
            question: "Which language is commonly used for frontend interactivity?",
            options: ["JavaScript", "MySQL", "PHP", "C"],
            answer: 0
        },
        {
            question: "What does CSS stand for?",
            options: [
                "Computer Style Sheets",
                "Creative Style System",
                "Cascading Style Sheets",
                "Colorful Style Sheets"
            ],
            answer: 2
        },
        {
            question: "Which of these is a relational database system?",
            options: ["MySQL", "HTML", "CSS", "Bootstrap"],
            answer: 0
        },
        {
            question: "Which SQL command retrieves data from a database?",
            options: ["INSERT", "UPDATE", "SELECT", "DELETE"],
            answer: 2
        },
        {
            question: "Which symbol is used for single-line comments in JavaScript?",
            options: ["<!-- -->", "//", "##", "**"],
            answer: 1
        },
        {
            question: "Which data structure follows the LIFO principle?",
            options: ["Queue", "Array", "Stack", "Linked List"],
            answer: 2
        },
        {
            question: "What does HTML stand for?",
            options: [
                "HyperText Markup Language",
                "HighText Machine Language",
                "HyperTool Multi Language",
                "HomeText Markup Language"
            ],
            answer: 0
        }
    ];

    // EXAM VARIABLES
    let currentQuestionIndex = 0;
    let selectedAnswers = Array(questions.length).fill(null);
    let uploadedFiles = [];

    let timeLeft = 60 * 60;
    let countdown;

    // DISPLAY CURRENT QUESTION
    function displayQuestion() {

        const question = questions[currentQuestionIndex];

        questionCounter.textContent =
            `Question ${currentQuestionIndex + 1} of ${questions.length}`;

        const percentage =
            ((currentQuestionIndex + 1) / questions.length) * 100;

        progressPercentage.textContent = `${percentage}% Completed`;
        progressBar.style.width = `${percentage}%`;

        questionNumber.textContent =
            `QUESTION ${String(currentQuestionIndex + 1).padStart(2, "0")}`;

        questionText.textContent = question.question;

        answerOptionsContainer.innerHTML = "";

        question.options.forEach(function (option, index) {

            const label = document.createElement("label");
            label.className = "answer-option";

            const radio = document.createElement("input");
            radio.type = "radio";
            radio.name = "currentQuestion";
            radio.value = index;
            radio.checked =
                selectedAnswers[currentQuestionIndex] === index;

            const span = document.createElement("span");
            span.textContent = option;

            label.appendChild(radio);
            label.appendChild(span);

            if (radio.checked) {
                label.classList.add("selected");
            }

            answerOptionsContainer.appendChild(label);
        });

        previousButton.disabled = currentQuestionIndex === 0;

        nextButton.textContent =
            currentQuestionIndex === questions.length - 1
                ? "End of Questions"
                : "Next Question →";

        nextButton.disabled =
            currentQuestionIndex === questions.length - 1;
    }

    displayQuestion();

    // SAVE SELECTED ANSWER
    answerOptionsContainer.addEventListener("change", function (event) {

        if (event.target.matches('input[name="currentQuestion"]')) {

            selectedAnswers[currentQuestionIndex] =
                Number(event.target.value);

            const labels =
                answerOptionsContainer.querySelectorAll(".answer-option");

            labels.forEach(function (label) {
                label.classList.remove("selected");
            });

            event.target.closest(".answer-option").classList.add("selected");
        }
    });

    // PREVIOUS QUESTION
    previousButton.addEventListener("click", function () {

        if (currentQuestionIndex > 0) {
            currentQuestionIndex--;
            displayQuestion();
        }
    });

    // NEXT QUESTION
    nextButton.addEventListener("click", function () {

        if (currentQuestionIndex < questions.length - 1) {
            currentQuestionIndex++;
            displayQuestion();
        }
    });

    // FILE UPLOAD
    if (answerFiles && fileList) {

        answerFiles.addEventListener("change", function () {

            const newFiles = Array.from(answerFiles.files);

            if (uploadedFiles.length + newFiles.length > 3) {
                alert("You can upload a maximum of 3 files.");
            } else {
                uploadedFiles = uploadedFiles.concat(newFiles);
            }

            answerFiles.value = "";
            displayFiles();
        });

        // DISPLAY SELECTED FILES
        function displayFiles() {

            fileList.innerHTML = "";

            uploadedFiles.forEach(function (file, index) {

                const fileItem = document.createElement("div");
                fileItem.style.marginBottom = "15px";

                const fileName = document.createElement("p");
                fileName.textContent = file.name;

                fileItem.appendChild(fileName);

                // IMAGE PREVIEW
                if (file.type.startsWith("image/")) {

                    const preview = document.createElement("img");

                    preview.src = URL.createObjectURL(file);
                    preview.style.maxWidth = "180px";
                    preview.style.display = "block";
                    preview.style.marginBottom = "10px";
                    preview.style.borderRadius = "8px";

                    fileItem.appendChild(preview);
                }

                // REMOVE FILE
                const removeButton = document.createElement("button");

                removeButton.textContent = "Remove";
                removeButton.type = "button";
                removeButton.className = "btn btn-sm btn-danger";

                removeButton.addEventListener("click", function () {

                    uploadedFiles.splice(index, 1);
                    displayFiles();
                });

                fileItem.appendChild(removeButton);
                fileList.appendChild(fileItem);
            });
        }
    }

    // CONTINUE TO MCQ
    if (continueButton) {

        continueButton.addEventListener("click", function () {

            if (uploadedFiles.length === 0) {
                alert("Please upload your written answer script first.");
                return;
            }

            writtenSection.style.display = "none";
            mcqSection.style.display = "block";

            document.getElementById("mcqNavigation").style.display = "flex";
            document.getElementById("mcqSubmit").style.display = "block";

            window.scrollTo({
                top: 0,
                behavior: "smooth"
            });
        });
    }

    // FINISH EXAM
    function finishExam() {

        clearInterval(countdown);

        let score = 0;

        questions.forEach(function (question, index) {

            if (selectedAnswers[index] === question.answer) {
                score++;
            }
        });

        alert(
            "Your examination has been submitted!\n\n" +
            "Your Score: " + score + " / " + questions.length
        );

        submitButton.disabled = true;
        submitButton.textContent = "Exam Submitted";
    }

    // COUNTDOWN TIMER
    function updateTimer() {

        const minutes = Math.floor(timeLeft / 60);
        const seconds = timeLeft % 60;

        timer.textContent =
            String(minutes).padStart(2, "0") + ":" +
            String(seconds).padStart(2, "0");

        if (timeLeft <= 0) {
            finishExam();
            return;
        }

        timeLeft--;
    }

    updateTimer();
    countdown = setInterval(updateTimer, 1000);

    // EXAM SUBMISSION
    submitButton.addEventListener("click", function () {

        const unanswered = selectedAnswers.filter(function (answer) {
            return answer === null;
        }).length;

        const confirmed = confirm(
            "You have " + unanswered + " unanswered question(s).\n\n" +
            "Are you sure you want to submit your exam?"
        );

        if (confirmed) {
            finishExam();
        }
    });

});
// QUESTION BANK FORM
document.addEventListener("DOMContentLoaded", function () {

    const showFormButton = document.getElementById("showQuestionForm");
    const questionForm = document.getElementById("questionForm");
    const cancelButton = document.getElementById("cancelQuestion");
    const saveButton = document.getElementById("saveQuestion");

    if (showFormButton && questionForm) {
        showFormButton.addEventListener("click", function () {
            questionForm.style.display = "block";
            questionForm.scrollIntoView({ behavior: "smooth" });
        });
    }

    if (cancelButton && questionForm) {
        cancelButton.addEventListener("click", function () {
            questionForm.style.display = "none";
        });
    }
if (saveButton) {
    saveButton.addEventListener("click", function () {

        const question = document.getElementById("newQuestion").value.trim();
        const category = document.getElementById("questionCategory").value.trim();
        const difficulty = document.getElementById("questionDifficulty").value;
        const marks = document.getElementById("questionMarks").value;

        if (!question || !category || !difficulty || !marks || Number(marks) < 1) {
            alert("Please complete all fields correctly.");
            return;
        }

        const tableBody = document.querySelector(".table tbody");
const newRow = document.createElement("tr");

[question, category, difficulty, marks].forEach(function (value) {
    const cell = document.createElement("td");
    cell.textContent = value;
    newRow.appendChild(cell);
});

const actionCell = document.createElement("td");
actionCell.innerHTML = `
    <button class="btn-secondary-custom" type="button">Edit</button>
    <button class="btn-danger" type="button">Delete</button>
`;

newRow.appendChild(actionCell);
tableBody.appendChild(newRow);

// DELETE QUESTION
actionCell.querySelector(".btn-danger").addEventListener("click", function () {
    newRow.remove();
});

// EDIT QUESTION
actionCell.querySelector(".btn-secondary-custom").addEventListener("click", function () {
    document.getElementById("newQuestion").value = question;
    document.getElementById("questionCategory").value = category;
    document.getElementById("questionDifficulty").value = difficulty;
    document.getElementById("questionMarks").value = marks;

    newRow.remove();
    questionForm.style.display = "block";
    questionForm.scrollIntoView({ behavior: "smooth" });
});

document.getElementById("newQuestion").value = "";
document.getElementById("questionCategory").value = "";
document.getElementById("questionDifficulty").value = "";
document.getElementById("questionMarks").value = "";

questionForm.style.display = "none";
    });
}
});
// EXAM MANAGEMENT FORM
document.addEventListener("DOMContentLoaded", function () {

    const showExamButton = document.getElementById("showExamForm");
    const examForm = document.getElementById("examForm");
    const cancelExamButton = document.getElementById("cancelExam");
    const saveExamButton = document.getElementById("saveExam");

    if (showExamButton && examForm) {
        showExamButton.addEventListener("click", function () {
            examForm.style.display = "block";
            examForm.scrollIntoView({ behavior: "smooth" });
        });
    }

    if (cancelExamButton && examForm) {
        cancelExamButton.addEventListener("click", function () {
            examForm.style.display = "none";
        });
    }
if (saveExamButton) {
    saveExamButton.addEventListener("click", function () {

        const title = document.getElementById("examTitle").value.trim();
        const description = document.getElementById("examDescription").value.trim();
        const date = document.getElementById("examDate").value;
        const duration = document.getElementById("examDuration").value;
        const marks = document.getElementById("examMarks").value;

        if (!title || !description || !date || !duration || !marks ||
            Number(duration) < 1 || Number(marks) < 1) {
            alert("Please complete all fields correctly.");
            return;
        }

       const tableBody = document.querySelector(".table tbody");
const newRow = document.createElement("tr");

const examDate = new Date(date + "T00:00:00");
const formattedDate = examDate.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric"
});

const values = [
    title,
    formattedDate,
    duration + " min",
    marks,
    "Draft"
];

values.forEach(function (value, index) {
    const cell = document.createElement("td");

    if (index === 4) {
        const status = document.createElement("span");
        status.className = "result-fail";
        status.textContent = value;
        cell.appendChild(status);
    } else {
        cell.textContent = value;
    }

    newRow.appendChild(cell);
});

tableBody.appendChild(newRow);

document.getElementById("examTitle").value = "";
document.getElementById("examDescription").value = "";
document.getElementById("examDate").value = "";
document.getElementById("examDuration").value = "";
document.getElementById("examMarks").value = "";

examForm.style.display = "none";
    });
}
});