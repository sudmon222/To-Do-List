const inputBox = document.getElementById("input-box");
const daysBox = document.getElementById("days-box");
const addTaskButton = document.getElementById("add-task-btn");
const listContainer = document.getElementById("list-container");
const filterButtons = document.querySelectorAll(".filter-btn");
const clearCompletedButton = document.getElementById("clear-completed");
const themeToggleButton = document.getElementById("theme-toggle");
const themeIcon = document.getElementById("theme-icon");
const themeLabel = document.getElementById("theme-label");
const totalTasks = document.getElementById("tasks-total");
const remainingTasks = document.getElementById("tasks-remaining");
const completedTasks = document.getElementById("tasks-completed");
const progressText = document.getElementById("progress-text");
const progressFill = document.getElementById("progress-fill");
const emptyState = document.getElementById("empty-state");
const todayDate = document.getElementById("today-date");
const reminderPanel = document.getElementById("reminder-panel");
const reminderSummary = document.getElementById("reminder-summary");
const reminderList = document.getElementById("reminder-list");

const TASKS_STORAGE_KEY = "todo-tasks-v3";
const PREVIOUS_TASKS_STORAGE_KEY = "todo-tasks-v2";
const THEME_STORAGE_KEY = "todo-theme-v1";
const DEFAULT_DUE_DAYS = 1;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

let tasks = loadTasks();
let currentFilter = "all";
let hasShownOpeningReminder = false;

function formatTodayDate() {
    const formatter = new Intl.DateTimeFormat("en-US", {
        weekday: "long",
        month: "long",
        day: "numeric",
        year: "numeric"
    });

    todayDate.textContent = formatter.format(new Date());
}

function formatShortDate(date) {
    return new Intl.DateTimeFormat("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric"
    }).format(date);
}

function startOfDay(dateValue) {
    const date = new Date(dateValue);
    date.setHours(0, 0, 0, 0);
    return date;
}

function createTask(taskText, dueInDays) {
    return {
        id: `${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
        text: taskText,
        completed: false,
        dueInDays,
        createdAt: new Date().toISOString()
    };
}

function normalizeTask(task) {
    const createdAt = Number.isNaN(new Date(task.createdAt).getTime())
        ? new Date().toISOString()
        : task.createdAt;
    const parsedDays = parseInt(task.dueInDays, 10);

    return {
        id: task.id || `${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
        text: typeof task.text === "string" ? task.text : "",
        completed: Boolean(task.completed),
        dueInDays: Number.isInteger(parsedDays) && parsedDays > 0 ? parsedDays : DEFAULT_DUE_DAYS,
        createdAt
    };
}

function addTask() {
    const trimmedValue = inputBox.value.trim();
    const parsedDays = parseInt(daysBox.value, 10);

    if (trimmedValue === "") {
        alert("Please write a task before adding it.");
        inputBox.focus();
        return;
    }

    if (!Number.isInteger(parsedDays) || parsedDays < 1) {
        alert("Please enter a valid number of days.");
        daysBox.focus();
        return;
    }

    tasks.unshift(createTask(trimmedValue, parsedDays));
    inputBox.value = "";
    daysBox.value = DEFAULT_DUE_DAYS;
    saveTasks();
    renderTasks();
    inputBox.focus();
}

function toggleTask(taskId) {
    tasks = tasks.map((task) => {
        if (task.id === taskId) {
            return {
                ...task,
                completed: !task.completed
            };
        }

        return task;
    });

    saveTasks();
    renderTasks();
}

function deleteTask(taskId) {
    tasks = tasks.filter((task) => task.id !== taskId);
    saveTasks();
    renderTasks();
}

function clearCompletedTasks() {
    tasks = tasks.filter((task) => !task.completed);
    saveTasks();
    renderTasks();
}

function getFilteredTasks() {
    if (currentFilter === "active") {
        return tasks.filter((task) => !task.completed);
    }

    if (currentFilter === "completed") {
        return tasks.filter((task) => task.completed);
    }

    return tasks;
}

function getTaskDueDate(task) {
    const dueDate = startOfDay(task.createdAt);
    dueDate.setDate(dueDate.getDate() + task.dueInDays);
    return dueDate;
}

function getDaysUntilDue(task) {
    const today = startOfDay(new Date());
    const dueDate = getTaskDueDate(task);
    return Math.round((dueDate.getTime() - today.getTime()) / MS_PER_DAY);
}

function getDueState(task) {
    if (task.completed) {
        return {
            cardClass: "completed",
            badgeClass: "completed",
            label: "Completed",
            metaText: `Finished task - Deadline was ${formatShortDate(getTaskDueDate(task))}`
        };
    }

    const daysUntilDue = getDaysUntilDue(task);
    const dueDateText = formatShortDate(getTaskDueDate(task));

    if (daysUntilDue < 0) {
        const overdueDays = Math.abs(daysUntilDue);

        return {
            cardClass: "overdue",
            badgeClass: "overdue",
            label: overdueDays === 1 ? "Overdue by 1 day" : `Overdue by ${overdueDays} days`,
            metaText: `Deadline was ${dueDateText}`
        };
    }

    if (daysUntilDue === 0) {
        return {
            cardClass: "due-soon",
            badgeClass: "due-soon",
            label: "Due today",
            metaText: `Deadline is ${dueDateText}`
        };
    }

    if (daysUntilDue === 1) {
        return {
            cardClass: "due-soon",
            badgeClass: "due-soon",
            label: "Due tomorrow",
            metaText: `Deadline is ${dueDateText}`
        };
    }

    return {
        cardClass: "",
        badgeClass: "normal",
        label: `Due in ${daysUntilDue} days`,
        metaText: `Deadline is ${dueDateText}`
    };
}

function getSortedActiveTasks() {
    return tasks
        .filter((task) => !task.completed)
        .sort((firstTask, secondTask) => getDaysUntilDue(firstTask) - getDaysUntilDue(secondTask));
}

function updateStats() {
    const completedCount = tasks.filter((task) => task.completed).length;
    const remainingCount = tasks.length - completedCount;
    const progressPercent = tasks.length === 0 ? 0 : (completedCount / tasks.length) * 100;

    totalTasks.textContent = tasks.length;
    remainingTasks.textContent = remainingCount;
    completedTasks.textContent = completedCount;
    progressText.textContent = remainingCount === 1 ? "1 task left" : `${remainingCount} tasks left`;
    progressFill.style.width = `${progressPercent}%`;
    clearCompletedButton.disabled = completedCount === 0;
}

function updateReminders() {
    const activeTasks = getSortedActiveTasks();

    reminderList.innerHTML = "";

    if (activeTasks.length === 0) {
        reminderPanel.classList.add("hidden");
        reminderSummary.textContent = "No reminders right now.";
        return;
    }

    const overdueCount = activeTasks.filter((task) => getDaysUntilDue(task) < 0).length;
    const dueTodayCount = activeTasks.filter((task) => getDaysUntilDue(task) === 0).length;
    const dueSoonCount = activeTasks.filter((task) => getDaysUntilDue(task) === 1).length;
    const reminderTasks = activeTasks.slice(0, 3);

    reminderPanel.classList.remove("hidden");

    if (overdueCount > 0 || dueTodayCount > 0 || dueSoonCount > 0) {
        reminderSummary.textContent =
            `${overdueCount} overdue, ${dueTodayCount} due today, ${dueSoonCount} due tomorrow.`;
    } else {
        const nextTask = reminderTasks[0];
        reminderSummary.textContent = `${nextTask.text} is next up with ${getDueState(nextTask).label.toLowerCase()}.`;
    }

    reminderTasks.forEach((task) => {
        const reminderItem = document.createElement("li");
        const dueState = getDueState(task);

        reminderItem.textContent = `${task.text} - ${dueState.label} (${dueState.metaText})`;
        reminderList.appendChild(reminderItem);
    });
}

function renderTasks() {
    const filteredTasks = getFilteredTasks();

    listContainer.innerHTML = "";

    filteredTasks.forEach((task) => {
        const dueState = getDueState(task);
        const item = document.createElement("li");
        item.className = `task-item ${task.completed ? "completed" : ""} ${dueState.cardClass}`.trim();

        const checkButton = document.createElement("button");
        checkButton.className = "task-check";
        checkButton.type = "button";
        checkButton.setAttribute("aria-label", task.completed ? "Mark task as active" : "Mark task as completed");
        checkButton.dataset.action = "toggle";
        checkButton.dataset.id = task.id;

        const content = document.createElement("div");
        content.className = "task-content";

        const text = document.createElement("p");
        text.className = "task-text";
        text.textContent = task.text;

        const meta = document.createElement("span");
        meta.className = "task-meta";
        meta.textContent = dueState.metaText;

        const statusBadge = document.createElement("span");
        statusBadge.className = `task-status-badge ${dueState.badgeClass}`;
        statusBadge.textContent = dueState.label;

        const deleteButton = document.createElement("button");
        deleteButton.className = "task-delete";
        deleteButton.type = "button";
        deleteButton.textContent = "\u00d7";
        deleteButton.setAttribute("aria-label", "Delete task");
        deleteButton.dataset.action = "delete";
        deleteButton.dataset.id = task.id;

        content.appendChild(text);
        content.appendChild(meta);
        content.appendChild(statusBadge);
        item.appendChild(checkButton);
        item.appendChild(content);
        item.appendChild(deleteButton);
        listContainer.appendChild(item);
    });

    updateStats();
    updateFilterState();
    updateReminders();
    emptyState.textContent = getEmptyStateMessage(filteredTasks.length);
    emptyState.classList.toggle("visible", filteredTasks.length === 0);
}

function getEmptyStateMessage(filteredTaskCount) {
    if (filteredTaskCount > 0) {
        return "";
    }

    if (tasks.length === 0) {
        return "No tasks here yet. Add one to get started.";
    }

    if (currentFilter === "active") {
        return "No active tasks left. You're all caught up.";
    }

    if (currentFilter === "completed") {
        return "No completed tasks yet. Finish a task to see it here.";
    }

    return "No tasks match this view right now.";
}

function updateFilterState() {
    filterButtons.forEach((button) => {
        button.classList.toggle("active", button.dataset.filter === currentFilter);
    });
}

function saveTasks() {
    localStorage.setItem(TASKS_STORAGE_KEY, JSON.stringify(tasks));
}

function loadTasks() {
    const savedTasks = localStorage.getItem(TASKS_STORAGE_KEY);
    const previousTasks = localStorage.getItem(PREVIOUS_TASKS_STORAGE_KEY);

    if (savedTasks) {
        try {
            const parsedTasks = JSON.parse(savedTasks);

            if (Array.isArray(parsedTasks)) {
                return parsedTasks.map(normalizeTask).filter((task) => task.text !== "");
            }
        } catch (error) {
            console.error("Unable to parse saved tasks.", error);
        }
    }

    if (previousTasks) {
        try {
            const parsedPreviousTasks = JSON.parse(previousTasks);

            if (Array.isArray(parsedPreviousTasks)) {
                return parsedPreviousTasks.map(normalizeTask).filter((task) => task.text !== "");
            }
        } catch (error) {
            console.error("Unable to parse previous tasks.", error);
        }
    }

    return migrateLegacyTasks();
}

function migrateLegacyTasks() {
    const legacyMarkup = localStorage.getItem("data");

    if (!legacyMarkup) {
        return [];
    }

    const tempContainer = document.createElement("div");
    tempContainer.innerHTML = legacyMarkup;

    return Array.from(tempContainer.querySelectorAll("li"))
        .map((item) => {
            const deleteControl = item.querySelector("span");

            if (deleteControl) {
                deleteControl.remove();
            }

            return normalizeTask({
                id: `${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
                text: item.textContent.trim(),
                completed: item.classList.contains("checked"),
                dueInDays: DEFAULT_DUE_DAYS,
                createdAt: new Date().toISOString()
            });
        })
        .filter((task) => task.text !== "");
}

function applyTheme(themeName) {
    const isDarkTheme = themeName === "dark";

    document.body.classList.toggle("dark-theme", isDarkTheme);
    themeIcon.innerHTML = isDarkTheme ? "&#9728;" : "&#9789;";
    themeLabel.textContent = isDarkTheme ? "Day" : "Night";
    themeToggleButton.setAttribute(
        "aria-label",
        isDarkTheme ? "Switch to day mode" : "Switch to night mode"
    );
    localStorage.setItem(THEME_STORAGE_KEY, themeName);
}

function initializeTheme() {
    const savedTheme = localStorage.getItem(THEME_STORAGE_KEY) || "light";
    applyTheme(savedTheme);
}

function handleListClick(event) {
    const actionButton = event.target.closest("button[data-action]");

    if (!actionButton) {
        return;
    }

    const { action, id } = actionButton.dataset;

    if (action === "toggle") {
        toggleTask(id);
    }

    if (action === "delete") {
        deleteTask(id);
    }
}

function handleFilterClick(event) {
    const selectedButton = event.target.closest(".filter-btn");

    if (!selectedButton) {
        return;
    }

    currentFilter = selectedButton.dataset.filter;
    renderTasks();
}

function showOpeningReminder() {
    if (hasShownOpeningReminder) {
        return;
    }

    const urgentTasks = getSortedActiveTasks().filter((task) => getDaysUntilDue(task) <= 1).slice(0, 3);

    if (urgentTasks.length > 0) {
        const reminderMessage = urgentTasks
            .map((task) => `${task.text} (${getDueState(task).label.toLowerCase()})`)
            .join(", ");

        alert(`Reminder: ${reminderMessage}`);
    }

    hasShownOpeningReminder = true;
}

addTaskButton.addEventListener("click", addTask);
inputBox.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
        addTask();
    }
});
daysBox.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
        addTask();
    }
});
listContainer.addEventListener("click", handleListClick);
document.querySelector(".filters").addEventListener("click", handleFilterClick);
clearCompletedButton.addEventListener("click", clearCompletedTasks);
themeToggleButton.addEventListener("click", () => {
    const nextTheme = document.body.classList.contains("dark-theme") ? "light" : "dark";
    applyTheme(nextTheme);
});

formatTodayDate();
initializeTheme();
saveTasks();
renderTasks();
showOpeningReminder();
