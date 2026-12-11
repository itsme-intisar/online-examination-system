document.addEventListener("DOMContentLoaded", function () {

    const dashboardLink = document.getElementById("dashboardLink");

    const token =
        localStorage.getItem("token") ||
        sessionStorage.getItem("token");

    const savedUser =
        localStorage.getItem("user") ||
        sessionStorage.getItem("user");

    // Check authentication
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

    // Only Admin and Teacher can access Question Bank
    if (!["admin", "teacher"].includes(user.role)) {
        window.location.href = "login.html";
        return;
    }

    // Role-based dashboard navigation
    if (user.role === "admin") {
        dashboardLink.href = "admin-dashboard.html";
    } else {
        dashboardLink.href = "teacher-dashboard.html";
    }

    // Logout helper
    function logout() {
        localStorage.removeItem("token");
        localStorage.removeItem("user");

        sessionStorage.removeItem("token");
        sessionStorage.removeItem("user");

        window.location.href = "login.html";
    }

});