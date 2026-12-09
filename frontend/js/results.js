
document.addEventListener("DOMContentLoaded", () => {
    const API_URL = "http://localhost:5000/api";

    // HTML elements
    const registerForm = document.getElementById("registerForm");
    const registerMessage = document.getElementById("registerMessage");

    const fullNameInput = document.getElementById("fullName");
    const studentIdInput = document.getElementById("studentId");
    const emailInput = document.getElementById("email");
    const passwordInput = document.getElementById("password");
    const confirmPasswordInput = document.getElementById("confirmPassword");

    // Display messages
    const showMessage = (message, type) => {
        registerMessage.textContent = message;
        registerMessage.className = `alert alert-${type} mb-3`;
    };

    // Handle registration form submission
    registerForm.addEventListener("submit", async (event) => {
        event.preventDefault();

        const name = fullNameInput.value.trim();
        const studentId = studentIdInput.value.trim().toUpperCase();
        const email = emailInput.value.trim().toLowerCase();
        const password = passwordInput.value;
        const confirmPassword = confirmPasswordInput.value;

        // Check required fields
        if (!name || !studentId || !email || !password || !confirmPassword) {
            showMessage("Please fill in all fields.", "danger");
            return;
        }

        // Check password length
        if (password.length < 6) {
            showMessage("Password must contain at least 6 characters.", "danger");
            return;
        }

        // Check password confirmation
        if (password !== confirmPassword) {
            showMessage("Passwords do not match.", "danger");
            return;
        }

        // Disable button while registering
        const submitButton = registerForm.querySelector('button[type="submit"]');
        const originalButtonText = submitButton.textContent;

        submitButton.disabled = true;
        submitButton.textContent = "Creating Account...";

        try {
            const response = await fetch(`${API_URL}/auth/register`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    name,
                    studentId,
                    email,
                    password,
                }),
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
                "Registration successful! Redirecting to login...",
                "success"
            );

            registerForm.reset();

            // Redirect to login page
            setTimeout(() => {
                window.location.href = "login.html";
            }, 1500);

        } catch (error) {
            console.error("Registration error:", error);

            showMessage(
                "Unable to connect to the server. Please try again.",
                "danger"
            );
        } finally {
            submitButton.disabled = false;
            submitButton.textContent = originalButtonText;
        }
    });
});
