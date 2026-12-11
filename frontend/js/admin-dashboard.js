
const API_URL = "https://online-examination-backend-819n.onrender.com/api";

document.addEventListener("DOMContentLoaded", function () {
    const adminName = document.getElementById("adminName");
    const logoutButton = document.getElementById("logoutButton");

    const studentCount = document.getElementById("studentCount");
    const teacherCount = document.getElementById("teacherCount");
    const totalUserCount = document.getElementById("totalUserCount");

    const usersTableBody = document.getElementById("usersTableBody");
    const userSearch = document.getElementById("userSearch");
    const roleFilter = document.getElementById("roleFilter");
    const userMessage = document.getElementById("userMessage");
    const userResultCount = document.getElementById("userResultCount");
    const refreshUsersButton = document.getElementById("refreshUsersButton");

    // Student registration settings
    const registeredStudentSetting = document.getElementById("registeredStudentSetting");
    const maximumStudentSetting = document.getElementById("maximumStudentSetting");
    const availableStudentSetting = document.getElementById("availableStudentSetting");

    const registrationSettingsForm = document.getElementById("registrationSettingsForm");
    const maxStudentsInput = document.getElementById("maxStudentsInput");
    const registrationOpenInput = document.getElementById("registrationOpenInput");

    const saveRegistrationSettingsButton =
        document.getElementById("saveRegistrationSettingsButton");

    const refreshRegistrationSettingsButton =
        document.getElementById("refreshRegistrationSettingsButton");

    const registrationSettingsMessage =
        document.getElementById("registrationSettingsMessage");

    // Teacher registration settings
    const registeredTeacherSetting = document.getElementById("registeredTeacherSetting");
    const maximumTeacherSetting = document.getElementById("maximumTeacherSetting");
    const availableTeacherSetting = document.getElementById("availableTeacherSetting");

    const teacherRegistrationSettingsForm =
        document.getElementById("teacherRegistrationSettingsForm");

    const maxTeachersInput = document.getElementById("maxTeachersInput");
    const teacherRegistrationOpenInput =
        document.getElementById("teacherRegistrationOpenInput");

    const saveTeacherRegistrationSettingsButton =
        document.getElementById("saveTeacherRegistrationSettingsButton");

    const refreshTeacherRegistrationSettingsButton =
        document.getElementById("refreshTeacherRegistrationSettingsButton");

    const teacherRegistrationSettingsMessage =
        document.getElementById("teacherRegistrationSettingsMessage");

    let allUsers = [];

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

    let currentUser;

    try {
        currentUser = JSON.parse(savedUser);
    } catch (error) {
        logout();
        return;
    }

    if (currentUser.role !== "admin") {
        alert("Access denied. Admin permission is required.");
        window.location.href = "login.html";
        return;
    }

    adminName.textContent = currentUser.name || "Administrator";

    function logout() {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        sessionStorage.removeItem("token");
        sessionStorage.removeItem("user");

        window.location.href = "login.html";
    }

    logoutButton.addEventListener("click", logout);

    function showMessage(element, message, type = "danger") {
        element.textContent = message;
        element.className = `mt-3 alert alert-${type}`;
    }

    function clearMessage(element) {
        element.textContent = "";
        element.className = "mt-3";
    }

    function formatDate(date) {
        if (!date) return "N/A";

        return new Date(date).toLocaleDateString("en-GB", {
            day: "2-digit",
            month: "short",
            year: "numeric",
        });
    }

    // Display users and account management buttons
    function displayUsers(users) {
        usersTableBody.innerHTML = "";

        if (users.length === 0) {
            usersTableBody.innerHTML = `
                <tr>
                    <td colspan="7" class="text-center text-muted py-4">
                        No users found.
                    </td>
                </tr>
            `;

            userResultCount.textContent = "Showing 0 users";
            return;
        }

        users.forEach((user) => {
            const row = document.createElement("tr");

            const nameCell = document.createElement("td");
            nameCell.textContent = user.name || "N/A";

            const studentIdCell = document.createElement("td");
            studentIdCell.textContent = user.studentId || "-";

            const emailCell = document.createElement("td");
            emailCell.textContent = user.email || "N/A";

            const roleCell = document.createElement("td");
            roleCell.textContent =
                user.role.charAt(0).toUpperCase() + user.role.slice(1);

            const dateCell = document.createElement("td");
            dateCell.textContent = formatDate(user.createdAt);

            const isActive = user.isActive !== false;

            const statusCell = document.createElement("td");
            const statusBadge = document.createElement("span");

            statusBadge.className = isActive
                ? "badge bg-success"
                : "badge bg-danger";

            statusBadge.textContent = isActive ? "Active" : "Deactivated";

            statusCell.appendChild(statusBadge);

            const actionsCell = document.createElement("td");

            const statusButton = document.createElement("button");

            statusButton.type = "button";
            statusButton.className = isActive
                ? "btn btn-sm btn-warning me-2 mb-1"
                : "btn btn-sm btn-success me-2 mb-1";

            statusButton.textContent = isActive
                ? "Deactivate"
                : "Activate";

            statusButton.addEventListener("click", function () {
                changeUserStatus(user._id, !isActive);
            });

            const deleteButton = document.createElement("button");

            deleteButton.type = "button";
            deleteButton.className = "btn btn-sm btn-danger mb-1";
            deleteButton.textContent = "Delete";

            deleteButton.addEventListener("click", function () {
                deleteUser(user);
            });

            actionsCell.appendChild(statusButton);
            actionsCell.appendChild(deleteButton);

            row.appendChild(nameCell);
            row.appendChild(studentIdCell);
            row.appendChild(emailCell);
            row.appendChild(roleCell);
            row.appendChild(dateCell);
            row.appendChild(statusCell);
            row.appendChild(actionsCell);

            usersTableBody.appendChild(row);
        });

        userResultCount.textContent =
            `Showing ${users.length} user${users.length === 1 ? "" : "s"}`;
    }

    function updateStatistics(users) {
        const students = users.filter(user => user.role === "student");
        const teachers = users.filter(user => user.role === "teacher");

        studentCount.textContent = students.length;
        teacherCount.textContent = teachers.length;
        totalUserCount.textContent = users.length;
    }

    function filterUsers() {
        const searchText = userSearch.value.trim().toLowerCase();
        const selectedRole = roleFilter.value;

        const filteredUsers = allUsers.filter((user) => {
            const matchesRole =
                selectedRole === "all" || user.role === selectedRole;

            const matchesSearch =
                (user.name || "").toLowerCase().includes(searchText) ||
                (user.email || "").toLowerCase().includes(searchText) ||
                (user.studentId || "").toLowerCase().includes(searchText);

            return matchesRole && matchesSearch;
        });

        displayUsers(filteredUsers);
    }

    // Update registration settings display
    function updateRegistrationSettingsDisplay(settings) {
        registeredStudentSetting.textContent = settings.registeredStudents;
        maximumStudentSetting.textContent = settings.maxStudents;
        availableStudentSetting.textContent = settings.availableSeats;

        maxStudentsInput.value = settings.maxStudents;
        registrationOpenInput.checked = settings.studentRegistrationOpen;

        registeredTeacherSetting.textContent = settings.registeredTeachers;
        maximumTeacherSetting.textContent = settings.maxTeachers;
        availableTeacherSetting.textContent = settings.availableTeacherSeats;

        maxTeachersInput.value = settings.maxTeachers;
        teacherRegistrationOpenInput.checked = settings.teacherRegistrationOpen;
    }

    // Load registration settings
    async function loadRegistrationSettings() {
        refreshRegistrationSettingsButton.disabled = true;
        refreshTeacherRegistrationSettingsButton.disabled = true;

        refreshRegistrationSettingsButton.textContent = "Loading...";
        refreshTeacherRegistrationSettingsButton.textContent = "Loading...";

        clearMessage(registrationSettingsMessage);
        clearMessage(teacherRegistrationSettingsMessage);

        try {
            const response = await fetch(`${API_URL}/admin/settings`, {
                method: "GET",
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });

            const data = await response.json();

            if (response.status === 401 || response.status === 403) {
                logout();
                return;
            }

            if (!response.ok || !data.success) {
                throw new Error(
                    data.message || "Could not load registration settings."
                );
            }

            const settings = data.settings;

            updateRegistrationSettingsDisplay(settings);

            showMessage(
                registrationSettingsMessage,
                settings.studentRegistrationOpen
                    ? "Public student registration is currently open."
                    : "Public student registration is currently closed.",
                "info"
            );

            showMessage(
                teacherRegistrationSettingsMessage,
                settings.teacherRegistrationOpen
                    ? "Public teacher registration is currently open."
                    : "Public teacher registration is currently closed.",
                "info"
            );

        } catch (error) {
            console.error("Registration settings error:", error);

            showMessage(
                registrationSettingsMessage,
                error.message || "Unable to load registration settings."
            );

            showMessage(
                teacherRegistrationSettingsMessage,
                error.message || "Unable to load registration settings."
            );

        } finally {
            refreshRegistrationSettingsButton.disabled = false;
            refreshTeacherRegistrationSettingsButton.disabled = false;

            refreshRegistrationSettingsButton.textContent = "Refresh Settings";
            refreshTeacherRegistrationSettingsButton.textContent = "Refresh Settings";
        }
    }

    // Save student registration settings
    registrationSettingsForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        const maxStudents = Number(maxStudentsInput.value);
        const studentRegistrationOpen = registrationOpenInput.checked;

        if (!Number.isSafeInteger(maxStudents) || maxStudents < 0) {
            showMessage(
                registrationSettingsMessage,
                "Please enter a valid non-negative whole number."
            );
            return;
        }

        saveRegistrationSettingsButton.disabled = true;
        saveRegistrationSettingsButton.textContent = "Saving...";

        try {
            const response = await fetch(`${API_URL}/admin/settings`, {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({
                    maxStudents,
                    studentRegistrationOpen,
                }),
            });

            const data = await response.json();

            if (response.status === 401 || response.status === 403) {
                logout();
                return;
            }

            if (!response.ok || !data.success) {
                throw new Error(
                    data.message || "Could not save student registration settings."
                );
            }

            updateRegistrationSettingsDisplay(data.settings);

            showMessage(
                registrationSettingsMessage,
                data.message || "Student registration settings saved successfully.",
                "success"
            );

        } catch (error) {
            console.error("Save student settings error:", error);

            showMessage(
                registrationSettingsMessage,
                error.message || "Unable to save student registration settings."
            );

        } finally {
            saveRegistrationSettingsButton.disabled = false;
            saveRegistrationSettingsButton.textContent = "Save Student Settings";
        }
    });

    // Save teacher registration settings
    teacherRegistrationSettingsForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        const maxTeachers = Number(maxTeachersInput.value);
        const teacherRegistrationOpen = teacherRegistrationOpenInput.checked;

        if (!Number.isSafeInteger(maxTeachers) || maxTeachers < 0) {
            showMessage(
                teacherRegistrationSettingsMessage,
                "Please enter a valid non-negative whole number."
            );
            return;
        }

        saveTeacherRegistrationSettingsButton.disabled = true;
        saveTeacherRegistrationSettingsButton.textContent = "Saving...";

        try {
            const response = await fetch(`${API_URL}/admin/settings`, {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({
                    maxTeachers,
                    teacherRegistrationOpen,
                }),
            });

            const data = await response.json();

            if (response.status === 401 || response.status === 403) {
                logout();
                return;
            }

            if (!response.ok || !data.success) {
                throw new Error(
                    data.message || "Could not save teacher registration settings."
                );
            }

            updateRegistrationSettingsDisplay(data.settings);

            showMessage(
                teacherRegistrationSettingsMessage,
                data.message || "Teacher registration settings saved successfully.",
                "success"
            );

        } catch (error) {
            console.error("Save teacher settings error:", error);

            showMessage(
                teacherRegistrationSettingsMessage,
                error.message || "Unable to save teacher registration settings."
            );

        } finally {
            saveTeacherRegistrationSettingsButton.disabled = false;
            saveTeacherRegistrationSettingsButton.textContent = "Save Teacher Settings";
        }
    });

    // Activate or deactivate a user
    async function changeUserStatus(userId, isActive) {
        const action = isActive ? "activate" : "deactivate";

        const confirmed = confirm(
            `Are you sure you want to ${action} this account?`
        );

        if (!confirmed) return;

        try {
            const response = await fetch(
                `${API_URL}/admin/users/${userId}/status`,
                {
                    method: "PATCH",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`,
                    },
                    body: JSON.stringify({ isActive }),
                }
            );

            const data = await response.json();

            if (response.status === 401 || response.status === 403) {
                logout();
                return;
            }

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Could not update account status.");
            }

            showMessage(userMessage, data.message, "success");

            await loadUsers();

        } catch (error) {
            console.error("Account status error:", error);

            showMessage(
                userMessage,
                error.message || "Unable to update account status."
            );
        }
    }

    // Delete a user account
    async function deleteUser(user) {
        const confirmed = confirm(
            `PERMANENTLY DELETE this ${user.role} account?\n\n` +
            `Name: ${user.name}\n` +
            `Email: ${user.email}\n\n` +
            "Accounts with examination records cannot be deleted.\n\n" +
            "This action cannot be undone."
        );

        if (!confirmed) return;

        try {
            const response = await fetch(
                `${API_URL}/admin/users/${user._id}`,
                {
                    method: "DELETE",
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            const data = await response.json();

            if (response.status === 401 || response.status === 403) {
                logout();
                return;
            }

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Could not delete account.");
            }

            showMessage(userMessage, data.message, "success");

            await loadUsers();
            await loadRegistrationSettings();

        } catch (error) {
            console.error("Delete user error:", error);

            showMessage(
                userMessage,
                error.message || "Unable to delete account."
            );
        }
    }

    // Load users
    async function loadUsers() {
        refreshUsersButton.disabled = true;
        refreshUsersButton.textContent = "Loading...";

        clearMessage(userMessage);

        usersTableBody.innerHTML = `
            <tr>
                <td colspan="7" class="text-center text-muted py-4">
                    Loading registered users...
                </td>
            </tr>
        `;

        try {
            const response = await fetch(`${API_URL}/admin/users`, {
                method: "GET",
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });

            const data = await response.json();

            if (response.status === 401 || response.status === 403) {
                logout();
                return;
            }

            if (!response.ok || !data.success) {
                throw new Error(
                    data.message || "Failed to load registered users."
                );
            }

            allUsers = data.users || [];

            updateStatistics(allUsers);
            filterUsers();

            showMessage(
                userMessage,
                "User information loaded successfully.",
                "success"
            );

        } catch (error) {
            console.error("Admin dashboard error:", error);

            usersTableBody.innerHTML = `
                <tr>
                    <td colspan="7" class="text-center text-danger py-4">
                        Unable to load users. Please try again.
                    </td>
                </tr>
            `;

            userResultCount.textContent = "Unable to load users";

            showMessage(
                userMessage,
                error.message || "Unable to connect to the server."
            );

        } finally {
            refreshUsersButton.disabled = false;
            refreshUsersButton.textContent = "Refresh Users";
        }
    }

    // Event listeners
    userSearch.addEventListener("input", filterUsers);
    roleFilter.addEventListener("change", filterUsers);

    refreshUsersButton.addEventListener("click", loadUsers);

    refreshRegistrationSettingsButton.addEventListener(
        "click",
        loadRegistrationSettings
    );

    refreshTeacherRegistrationSettingsButton.addEventListener(
        "click",
        loadRegistrationSettings
    );

    // Initial dashboard loading
    loadUsers();
    loadRegistrationSettings();
});
