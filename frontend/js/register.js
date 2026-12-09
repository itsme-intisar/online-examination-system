document.addEventListener("DOMContentLoaded", function () {

    const registerForm = document.getElementById("registerForm");
    const registerMessage = document.getElementById("registerMessage");

    registerForm.addEventListener("submit", function (event) {
        event.preventDefault();

        const fullName = document.getElementById("fullName").value.trim();
        const studentId = document.getElementById("studentId").value.trim();
        const email = document.getElementById("email").value.trim();
        const password = document.getElementById("password").value;
        const confirmPassword = document.getElementById("confirmPassword").value;

        registerMessage.textContent = "";
        registerMessage.className = "mb-3";

        if (!fullName || !studentId || !email || !password || !confirmPassword) {
            registerMessage.textContent = "Please complete all fields.";
            registerMessage.classList.add("text-danger");
            return;
        }

        if (password.length < 8) {
            registerMessage.textContent = "Password must contain at least 8 characters.";
            registerMessage.classList.add("text-danger");
            return;
        }

        if (password !== confirmPassword) {
            registerMessage.textContent = "Passwords do not match.";
            registerMessage.classList.add("text-danger");
            return;
        }

        registerMessage.textContent =
            "Your details are valid. Account creation will be available after backend integration.";

        registerMessage.classList.add("text-success");
    });

});