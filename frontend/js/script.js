

document.addEventListener("DOMContentLoaded", function () {

   const timer = document.querySelector(".exam-timer h3");
const submitButton = document.querySelector(".submit-exam button");

    if (!timer || !submitButton) return;

    let timeLeft = 60 * 60;
    let countdown;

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

    // QUESTION NAVIGATION DATA
    let currentQuestionIndex = 0;
    let selectedAnswers = Array(questions.length).fill(null);

    const questionCounter = document.getElementById("questionCounter");
    const progressPercentage = document.getElementById("progressPercentage");
    const progressBar = document.getElementById("examProgressBar");
    const questionNumber = document.getElementById("questionNumber");
    const questionText = document.getElementById("questionText");
    const answerOptionsContainer = document.getElementById("answerOptions");
    const previousButton = document.querySelector(".exam-navigation button:first-child");
    const nextButton = document.querySelector(".exam-navigation button:last-child");

    // DISPLAY CURRENT QUESTION
    function displayQuestion() {
        const question = questions[currentQuestionIndex];

        questionCounter.textContent =
            `Question ${currentQuestionIndex + 1} of ${questions.length}`;

        const percentage = ((currentQuestionIndex + 1) / questions.length) * 100;

        progressPercentage.textContent =
            `${percentage}% Completed`;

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
            radio.checked = selectedAnswers[currentQuestionIndex] === index;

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
                ? "Last Question"
                : "Next Question →";
    }

    displayQuestion();

    // SAVE SELECTED ANSWER
    answerOptionsContainer.addEventListener("change", function (event) {
        if (event.target.matches('input[name="currentQuestion"]')) {
            selectedAnswers[currentQuestionIndex] = Number(event.target.value);

            const labels = answerOptionsContainer.querySelectorAll(".answer-option");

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


    // FINISH EXAM
    function finishExam() {
        clearInterval(countdown);

        alert("Your exam has been submitted!");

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

        const confirmed = confirm(
            "Are you sure you want to submit your exam?"
        );

        if (confirmed) {
            finishExam();
        }

    });

   
    // WRITTEN ANSWER FILE UPLOAD
    const answerFiles = document.getElementById("answerFiles");
    const fileList = document.getElementById("fileList");

    if (answerFiles && fileList) {

        answerFiles.addEventListener("change", displayFiles);

        function displayFiles() {
            fileList.innerHTML = "";

            Array.from(answerFiles.files).forEach(function (file, index) {

                const fileItem = document.createElement("div");
                fileItem.style.marginBottom = "15px";

                const fileName = document.createElement("p");
                fileName.textContent = file.name;

                const removeButton = document.createElement("button");
                removeButton.textContent = "Remove";
                removeButton.type = "button";
                removeButton.className = "btn btn-sm btn-danger";

                removeButton.addEventListener("click", function () {

                    const dataTransfer = new DataTransfer();
                    const files = Array.from(answerFiles.files);

                    files.forEach(function (item, i) {
                        if (i !== index) {
                            dataTransfer.items.add(item);
                        }
                    });

                    answerFiles.files = dataTransfer.files;
                    displayFiles();
                });

                fileItem.appendChild(fileName);

                if (file.type.startsWith("image/")) {
                    const preview = document.createElement("img");

                    preview.src = URL.createObjectURL(file);
                    preview.style.maxWidth = "180px";
                    preview.style.display = "block";
                    preview.style.marginBottom = "10px";
                    preview.style.borderRadius = "8px";

                    fileItem.appendChild(preview);
                }

                fileItem.appendChild(removeButton);
                fileList.appendChild(fileItem);

            });
        }
    }

});
