
const STORAGE_KEY = "remember_reminders_v1";
const THEME_KEY = "remember_theme_v1";

let reminders = loadReminders();
let editingId = null;

const $ = (id) => document.getElementById(id);

const form = $("reminderForm");
const titleInput = $("reminderTitle");
const noteInput = $("reminderNote");
const dateInput = $("reminderDate");
const priorityInput = $("reminderPriority");
const list = $("reminderList");

// Android widget synchronization
window.syncRemindersToAndroid = function () {
  try {
    if (
      window.RememberAndroid &&
      typeof window.RememberAndroid.saveReminders === "function"
    ) {
      window.RememberAndroid.saveReminders(
        JSON.stringify(reminders)
      );
    }
  } catch (error) {
    console.error("Android widget sync failed:", error);
  }
};

function loadReminders() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");

    return Array.isArray(saved)
      ? saved.filter(item =>
          item &&
          typeof item.id === "string" &&
          typeof item.title === "string"
        )
      : [];
  } catch {
    return [];
  }
}

function saveReminders() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(reminders));

    // Update Android home-screen widget
    window.syncRemindersToAndroid();

    return true;
  } catch {
    alert("Unable to save reminders. Check your browser storage.");
    return false;
  }
}

function showForm(reminder = null) {
  form.classList.remove("hidden");
  editingId = reminder ? reminder.id : null;

  $("formTitle").textContent = reminder ? "Edit reminder" : "New reminder";
  $("saveBtn").textContent = reminder ? "Update reminder" : "Save reminder";

  titleInput.value = reminder?.title || "";
  noteInput.value = reminder?.note || "";
  dateInput.value = reminder?.date || "";
  priorityInput.value = reminder?.priority || "normal";

  titleInput.focus();
  form.scrollIntoView({ behavior: "smooth", block: "center" });
}

function hideForm() {
  form.classList.add("hidden");
  form.reset();
  editingId = null;
}

$("openForm").addEventListener("click", () => showForm());
$("emptyAddBtn").addEventListener("click", () => showForm());
$("closeForm").addEventListener("click", hideForm);

form.addEventListener("submit", (event) => {
  event.preventDefault();

  const title = titleInput.value.trim();

  if (!title) {
    titleInput.focus();
    return;
  }

  const now = new Date().toISOString();

  if (editingId) {
    const reminder = reminders.find(item => item.id === editingId);
    if (!reminder) return;

    reminder.title = title;
    reminder.note = noteInput.value.trim();
    reminder.date = dateInput.value;
    reminder.priority = priorityInput.value;
    reminder.updatedAt = now;
  } else {
    reminders.push({
      id: crypto.randomUUID(),
      title,
      note: noteInput.value.trim(),
      date: dateInput.value,
      priority: priorityInput.value,
      completed: false,
      pinned: false,
      createdAt: now
    });
  }

  if (saveReminders()) {
    hideForm();
    render();
  }
});

function toggleComplete(id) {
  const item = reminders.find(r => r.id === id);
  if (!item) return;

  item.completed = !item.completed;

  if (saveReminders()) render();
}

function togglePin(id) {
  const item = reminders.find(r => r.id === id);
  if (!item) return;

  item.pinned = !item.pinned;

  if (saveReminders()) render();
}

function editReminder(id) {
  const item = reminders.find(r => r.id === id);
  if (item) showForm(item);
}

function deleteReminder(id) {
  const item = reminders.find(r => r.id === id);
  if (!item) return;

  if (!confirm(`Delete "${item.title}"?`)) return;

  reminders = reminders.filter(r => r.id !== id);

  if (saveReminders()) render();
}

function formatDate(date) {
  if (!date) return "";

  const parts = date.split("-").map(Number);
  const parsed = new Date(parts[0], parts[1] - 1, parts[2]);

  if (Number.isNaN(parsed.getTime())) return "";

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);

  const check = new Date(parsed);
  check.setHours(0, 0, 0, 0);

  if (check.getTime() === today.getTime()) return "Today";
  if (check.getTime() === tomorrow.getTime()) return "Tomorrow";

  return parsed.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric"
  });
}

function createTag(text, extraClass = "") {
  const tag = document.createElement("span");
  tag.className = `tag ${extraClass}`.trim();
  tag.textContent = text;
  return tag;
}

function createAction(label, symbol, action, extraClass = "") {
  const button = document.createElement("button");
  button.type = "button";
  button.className = `action-btn ${extraClass}`.trim();
  button.textContent = symbol;
  button.title = label;
  button.setAttribute("aria-label", label);
  button.addEventListener("click", action);
  return button;
}

function createCard(item) {
  const card = document.createElement("article");
  card.className = `reminder-card ${item.completed ? "completed" : ""}`;

  const check = document.createElement("button");
  check.type = "button";
  check.className = `check-btn ${item.completed ? "checked" : ""}`;
  check.textContent = item.completed ? "✓" : "";
  check.title = item.completed ? "Mark pending" : "Mark completed";
  check.setAttribute("aria-label", check.title);
  check.addEventListener("click", () => toggleComplete(item.id));

  const content = document.createElement("div");
  content.className = "reminder-content";

  const heading = document.createElement("div");
  heading.className = "reminder-title";
  heading.textContent = item.title;

  content.appendChild(heading);

  if (item.note) {
    const note = document.createElement("div");
    note.className = "reminder-note";
    note.textContent = item.note;
    content.appendChild(note);
  }

  const meta = document.createElement("div");
  meta.className = "reminder-meta";

  if (item.date) {
    meta.appendChild(createTag("◷ " + formatDate(item.date)));
  }

  if (item.priority === "urgent") {
    meta.appendChild(createTag("Urgent", "urgent"));
  } else if (item.priority === "important") {
    meta.appendChild(createTag("Important", "important"));
  }

  if (item.pinned) {
    meta.appendChild(createTag("📌 Pinned"));
  }

  if (item.completed) {
    meta.appendChild(createTag("Completed"));
  }

  content.appendChild(meta);

  const actions = document.createElement("div");
  actions.className = "card-actions";

  actions.appendChild(createAction(
    item.pinned ? "Unpin" : "Pin",
    item.pinned ? "📌" : "♧",
    () => togglePin(item.id)
  ));

  actions.appendChild(createAction(
    "Edit",
    "✎",
    () => editReminder(item.id)
  ));

  actions.appendChild(createAction(
    "Delete",
    "🗑",
    () => deleteReminder(item.id),
    "delete"
  ));

  card.append(check, content, actions);

  return card;
}

function render() {
  const search = $("searchInput").value.trim().toLowerCase();
  const filter = $("filterSelect").value;

  const pending = reminders.filter(r => !r.completed).length;
  const completed = reminders.filter(r => r.completed).length;

  $("totalCount").textContent = reminders.length;
  $("pendingCount").textContent = pending;
  $("completedCount").textContent = completed;

  const filtered = reminders.filter(item => {
    const matchesSearch =
      item.title.toLowerCase().includes(search) ||
      (item.note || "").toLowerCase().includes(search);

    const matchesFilter =
      filter === "all" ||
      (filter === "pending" && !item.completed) ||
      (filter === "completed" && item.completed);

    return matchesSearch && matchesFilter;
  });

  filtered.sort((a, b) => {
    if (a.pinned !== b.pinned) return b.pinned - a.pinned;
    if (a.completed !== b.completed) return b.completed - a.completed;

    if (a.date && b.date) return a.date.localeCompare(b.date);
    if (a.date) return -1;
    if (b.date) return 1;

    return (b.createdAt || "").localeCompare(a.createdAt || "");
  });

  list.replaceChildren();

  filtered.forEach(item => list.appendChild(createCard(item)));

  $("listCount").textContent = `${filtered.length} items`;
  $("emptyState").classList.toggle("hidden", filtered.length > 0);
}

$("searchInput").addEventListener("input", render);
$("filterSelect").addEventListener("change", render);

// Theme
function applyTheme(theme) {
  document.body.classList.toggle("dark", theme === "dark");
  $("themeBtn").textContent = theme === "dark" ? "☾" : "☀";
}

const savedTheme = localStorage.getItem(THEME_KEY) || "light";
applyTheme(savedTheme);

$("themeBtn").addEventListener("click", () => {
  const newTheme = document.body.classList.contains("dark")
    ? "light"
    : "dark";

  try {
    localStorage.setItem(THEME_KEY, newTheme);
  } catch {}

  applyTheme(newTheme);
});

// Today's date
$("todayDate").textContent = new Date().toLocaleDateString("en-IN", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric"
});

// Initial render
render();

// Initial Android widget synchronization.
// This runs again after the Android bridge is available.
window.addEventListener("load", () => {
  window.syncRemindersToAndroid();
});

// Register service worker
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(error => {
      console.error("Service worker registration failed:", error);
    });
  });
}
