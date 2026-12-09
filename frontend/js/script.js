
document.addEventListener("DOMContentLoaded", function () {

    const timer = document.querySelector(".exam-timer");
    const submitButton = document.querySelector(".submit-exam");

    if (!timer || !submitButton) return;

    let timeLeft = 60 * 60;

    function updateTimer() {
        const minutes = Math.floor(timeLeft / 60);
        const seconds = timeLeft % 60;

        timer.textContent =
            String(minutes).padStart(2, "0") + ":" +
            String(seconds).padStart(2, "0");

        if (timeLeft <= 0) {
            clearInterval(countdown);
            alert("Time is up! Your exam has ended.");
            submitButton.click();
            return;
        }

        timeLeft--;
    }

    updateTimer();

    const countdown = setInterval(updateTimer, 1000);

});
