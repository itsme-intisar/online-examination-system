
const API_URL = "https://online-examination-backend-819n.onrender.com/api";

document.addEventListener("DOMContentLoaded", function () {
    const loginForm = document.getElementById("loginForm");
    const loginMessage = document.getElementById("loginMessage");
    const loginButton = document.getElementById("loginButton");

    loginForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        const email = document.getElementById("email").value.trim();
        const password = document.getElementById("password").value;
        const rememberMe = document.getElementById("rememberMe").checked;

        loginMessage.textContent = "";
        loginMessage.className = "mb-3";

        loginButton.disabled = true;
        loginButton.textContent = "Signing In...";

        try {
            const response = await fetch(`${API_URL}/auth/login`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ email, password })
            });

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Login failed.");
            }

            const storage = rememberMe ? localStorage : sessionStorage;

            localStorage.removeItem("token");
            localStorage.removeItem("user");
            sessionStorage.removeItem("token");
            sessionStorage.removeItem("user");

            storage.setItem("token", data.token);
            storage.setItem("user", JSON.stringify(data.user));

            const dashboards = {
                student: "student-dashboard.html",
                teacher: "teacher-dashboard.html",
                admin: "admin-dashboard.html"
            };

            const destination = dashboards[data.user.role];

            if (!destination) {
                throw new Error("Unknown user role.");
            }

            loginMessage.textContent = "Login successful! Redirecting...";
            loginMessage.classList.add("text-success");

            window.location.href = destination;

        } catch (error) {
            if (error instanceof TypeError) {
                loginMessage.textContent =
                    "Unable to connect to the server. Please try again later.";
            } else {
                loginMessage.textContent = error.message;
            }

            loginMessage.classList.add("text-danger");

        } finally {
            loginButton.disabled = false;
            loginButton.textContent = "Sign In";
        }
    });
});
