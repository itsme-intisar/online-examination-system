

document.addEventListener("DOMContentLoaded", function () {

    const timer = document.querySelector(".exam-timer");
    const submitButton = document.querySelector(".submit-exam");
    const answerOptions = document.querySelectorAll(".answer-option");

    if (!timer || !submitButton) return;

    let timeLeft = 60 * 60;
    let countdown;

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

    // MCQ ANSWER SELECTION
    answerOptions.forEach(function (option) {

        option.addEventListener("click", function () {

            answerOptions.forEach(function (item) {
                item.classList.remove("selected");
            });

            option.classList.add("selected");

        });

    });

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
