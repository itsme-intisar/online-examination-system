
document.addEventListener("DOMContentLoaded", () => {
    const API_URL = "https://online-examination-backend-819n.onrender.com/api";

    const registerForm = document.getElementById("registerForm");
    const registerMessage = document.getElementById("registerMessage");

    const roleInput = document.getElementById("role");
    const fullNameInput = document.getElementById("fullName");

    const studentIdGroup = document.getElementById("studentIdGroup");
    const studentIdInput = document.getElementById("studentId");

    const emailInput = document.getElementById("email");
    const passwordInput = document.getElementById("password");
    const confirmPasswordInput = document.getElementById("confirmPassword");

    const showMessage = (message, type) => {
        registerMessage.textContent = message;
        registerMessage.className = `alert alert-${type} mb-3`;
    };

    // Update registration fields according to selected role
    function updateRegistrationFields() {
        const selectedRole = roleInput.value;

        if (selectedRole === "teacher") {
            studentIdGroup.style.display = "none";
            studentIdInput.required = false;
            studentIdInput.value = "";
        } else {
            studentIdGroup.style.display = "";
            studentIdInput.required = true;
        }

        registerMessage.textContent = "";
        registerMessage.className = "mb-3";
    }

    roleInput.addEventListener("change", updateRegistrationFields);

    updateRegistrationFields();

    registerForm.addEventListener("submit", async (event) => {
        event.preventDefault();

        const role = roleInput.value;
        const name = fullNameInput.value.trim();
        const studentId = studentIdInput.value.trim().toUpperCase();
        const email = emailInput.value.trim().toLowerCase();
        const password = passwordInput.value;
        const confirmPassword = confirmPasswordInput.value;

        if (!["student", "teacher"].includes(role)) {
            showMessage("Invalid account type.", "danger");
            return;
        }

        if (!name || !email || !password || !confirmPassword) {
            showMessage("Please complete all required fields.", "danger");
            return;
        }

        if (role === "student" && !studentId) {
            showMessage("Please enter your Student ID.", "danger");
            return;
        }

        // Teacher email validation
        if (
            role === "teacher" &&
            !/^[^\s@]+\.teacher@[^\s@]+\.[^\s@]+$/i.test(email)
        ) {
            showMessage(
                "Invalid teacher email. Please use an email containing .teacher",
                "danger"
            );
            return;
        }

        if (password.length < 6) {
            showMessage(
                "Password must contain at least 6 characters.",
                "danger"
            );
            return;
        }

        if (password !== confirmPassword) {
            showMessage("Passwords do not match.", "danger");
            return;
        }

        const submitButton = registerForm.querySelector('button[type="submit"]');
        const originalButtonText = submitButton.textContent;

        submitButton.disabled = true;
        submitButton.textContent = "Creating Account...";

        try {
            const registrationData = {
                name,
                email,
                password,
                role
            };

            if (role === "student") {
                registrationData.studentId = studentId;
            }

            const response = await fetch(`${API_URL}/auth/register`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(registrationData)
            });

            const data = await response.json();

            if (!response.ok) {
                showMessage(
                    data.message || "Registration failed. Please try again.",
                    "danger"
                );
                return;
            }

            showMessage(
                `${role === "teacher" ? "Teacher" : "Student"} registration successful! Redirecting to login...`,
                "success"
            );

            registerForm.reset();
            updateRegistrationFields();

            setTimeout(() => {
                window.location.href = "login.html";
            }, 1500);

        } catch (error) {
            console.error("Registration error:", error);

            showMessage(
                "Unable to connect to the server. Please check your backend.",
                "danger"
            );

        } finally {
            submitButton.disabled = false;
            submitButton.textContent = originalButtonText;
        }
    });
});
