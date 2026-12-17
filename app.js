/*
  ============================================================
  REDEMPTION — APPLICATION LOGIC (app.js)
  ============================================================
  JavaScript is the "brain" of our website. It handles:
    1. Saving & loading data from localStorage
    2. Adding, editing, deleting, and checking off habits
    3. Calculating percentages, weekly progress, streaks, and calendar history
    4. Updating the HTML (called "DOM manipulation")
*/

// -------------------- 1. CONSTANTS & CONFIG --------------------

const STORAGE_KEY = "redemption_habit_tracker_v1";

const CATEGORIES = [
  "Health",
  "Fitness",
  "Productivity",
  "Personal Development",
  "Spirituality"
];

// Shown only the very first time a user opens the app
const STARTER_HABITS = [
  { id: "habit_1", name: "Drink 2L of water", category: "Health" },
  { id: "habit_2", name: "30-minute workout or walk", category: "Fitness" },
  { id: "habit_3", name: "Complete top 3 daily priorities", category: "Productivity" },
  { id: "habit_4", name: "Read 15 pages of a book", category: "Personal Development" },
  { id: "habit_5", name: "10 minutes of meditation or prayer", category: "Spirituality" }
];

// -------------------- 2. APPLICATION STATE --------------------

// Main saved data (habits list + per-date history)
let appData = loadData();

// Temporary UI state (does not need to be saved)
let activeCategoryFilter = "All";
let groupByCategory = false;
let calendarViewDate = new Date(); // Tracks which month the calendar is showing
let selectedCalendarKey = getTodayKey();

// -------------------- 3. DOM ELEMENT REFERENCES --------------------
// Grabbing HTML elements once so we can update them easily later

const todayDateEl = document.getElementById("today-date");
const heroSummaryEl = document.getElementById("hero-summary");
const dailyPercentageEl = document.getElementById("daily-percentage");
const dailyProgressFillEl = document.getElementById("daily-progress-fill");
const progressTrackEl = document.querySelector(".progress-track");

const statCurrentStreakEl = document.getElementById("stat-current-streak");
const statLongestStreakEl = document.getElementById("stat-longest-streak");
const statTotalCompletedEl = document.getElementById("stat-total-completed");
const statWeeklyAverageEl = document.getElementById("stat-weekly-average");

const categoryFiltersEl = document.getElementById("category-filters");
const habitListEl = document.getElementById("habit-list");
const emptyHabitsStateEl = document.getElementById("empty-habits-state");
const toggleGroupBtn = document.getElementById("toggle-group-btn");

const weekRangeLabelEl = document.getElementById("week-range-label");
const weeklyChartEl = document.getElementById("weekly-chart");

const calendarMonthLabelEl = document.getElementById("calendar-month-label");
const calendarGridEl = document.getElementById("calendar-grid");
const calendarDayDetailEl = document.getElementById("calendar-day-detail");
const prevMonthBtn = document.getElementById("prev-month-btn");
const nextMonthBtn = document.getElementById("next-month-btn");
const todayMonthBtn = document.getElementById("today-month-btn");

// Modal elements
const habitModalEl = document.getElementById("habit-modal");
const modalTitleEl = document.getElementById("modal-title");
const habitFormEl = document.getElementById("habit-form");
const habitIdInput = document.getElementById("habit-id-input");
const habitNameInput = document.getElementById("habit-name-input");
const habitCategoryInput = document.getElementById("habit-category-input");
const openAddModalBtn = document.getElementById("open-add-modal-btn");
const emptyAddBtn = document.getElementById("empty-add-btn");
const closeModalBtn = document.getElementById("close-modal-btn");
const cancelModalBtn = document.getElementById("cancel-modal-btn");

// -------------------- 4. DATE HELPERS --------------------
// We use local calendar dates formatted as "YYYY-MM-DD" (e.g., "2026-12-17").
// Using local year/month/day prevents timezone bugs from UTC conversion.

function formatDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getTodayKey() {
  return formatDateKey(new Date());
}

function parseDateKey(dateKey) {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function addDays(date, amount) {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  copy.setDate(copy.getDate() + amount);
  return copy;
}

function formatReadableDate(date) {
  return date.toLocaleDateString("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
    year: "numeric"
  });
}

// -------------------- 5. LOCALSTORAGE PERSISTENCE --------------------
// localStorage only stores plain text strings, so we convert objects
// to text using JSON.stringify() and back to objects using JSON.parse().

function loadData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        habits: STARTER_HABITS.map((habit) => ({ ...habit })),
        history: {}
      };
    }

    const parsed = JSON.parse(raw);
    return {
      habits: Array.isArray(parsed.habits) ? parsed.habits : [],
      history: parsed.history && typeof parsed.history === "object" ? parsed.history : {}
    };
  } catch (error) {
    console.error("Failed to read data from localStorage:", error);
    return { habits: [], history: {} };
  }
}

function saveData() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(appData));
  } catch (error) {
    console.error("Failed to save data to localStorage:", error);
  }
}

// -------------------- 6. HABIT & HISTORY ACTIONS --------------------

function getTodayCompletedIds() {
  const todayKey = getTodayKey();
  const record = appData.history[todayKey];
  if (!record || !Array.isArray(record.completedIds)) {
    return [];
  }

  // Keep only IDs that still exist in today's active habits
  const validIds = new Set(appData.habits.map((h) => h.id));
  return record.completedIds.filter((id) => validIds.has(id));
}

function updateTodayRecord(completedIds) {
  const todayKey = getTodayKey();
  // IMPORTANT: Only today's key is updated. Past date keys are never touched!
  appData.history[todayKey] = {
    completedIds: completedIds,
    totalHabits: appData.habits.length
  };
}

function toggleHabitToday(habitId) {
  const currentCompleted = getTodayCompletedIds();
  const alreadyChecked = currentCompleted.includes(habitId);

  const updatedCompleted = alreadyChecked
    ? currentCompleted.filter((id) => id !== habitId)
    : [...currentCompleted, habitId];

  updateTodayRecord(updatedCompleted);
  saveData();
  renderAll();
}

function addHabit(name, category) {
  const newHabit = {
    id: `habit_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: name.trim(),
    category: category
  };

  appData.habits.push(newHabit);

  // If today already has a record, update today's total habit count
  const todayKey = getTodayKey();
  if (appData.history[todayKey]) {
    updateTodayRecord(getTodayCompletedIds());
  }

  saveData();
  renderAll();
}

function editHabit(habitId, newName, newCategory) {
  const habit = appData.habits.find((h) => h.id === habitId);
  if (!habit) return;

  habit.name = newName.trim();
  habit.category = newCategory;

  saveData();
  renderAll();
}

function deleteHabit(habitId) {
  const habit = appData.habits.find((h) => h.id === habitId);
  if (!habit) return;

  const confirmed = window.confirm(`Delete "${habit.name}"? Past history will remain preserved.`);
  if (!confirmed) return;

  appData.habits = appData.habits.filter((h) => h.id !== habitId);

  // Clean up only today's record if it exists; past dates stay intact
  const todayKey = getTodayKey();
  if (appData.history[todayKey]) {
    updateTodayRecord(getTodayCompletedIds());
  }

  saveData();
  renderAll();
}

// -------------------- 7. PROGRESS & STREAK CALCULATIONS --------------------

function getDayStats(dateKey) {
  const todayKey = getTodayKey();

  if (dateKey === todayKey) {
    const completed = getTodayCompletedIds().length;
    const total = appData.habits.length;
    const percentage = total > 0 ? Math.round((completed / total) * 100) : 0;
    return { completed, total, percentage };
  }

  const record = appData.history[dateKey];
  if (!record) {
    return { completed: 0, total: 0, percentage: 0 };
  }

  const completed = Array.isArray(record.completedIds) ? record.completedIds.length : 0;
  const total = typeof record.totalHabits === "number" ? record.totalHabits : 0;
  const percentage = total > 0 ? Math.min(100, Math.round((completed / total) * 100)) : 0;

  return { completed, total, percentage };
}

function isDayActive(dateKey) {
  return getDayStats(dateKey).completed > 0;
}

function calculateCurrentStreak() {
  const today = new Date();
  const todayKey = formatDateKey(today);
  const yesterdayKey = formatDateKey(addDays(today, -1));

  // If today has no check-ins yet, keep the streak alive from yesterday
  let cursorDate;
  if (isDayActive(todayKey)) {
    cursorDate = today;
  } else if (isDayActive(yesterdayKey)) {
    cursorDate = addDays(today, -1);
  } else {
    return 0;
  }

  let streak = 0;
  while (isDayActive(formatDateKey(cursorDate))) {
    streak += 1;
    cursorDate = addDays(cursorDate, -1);
  }

  return streak;
}

function calculateLongestStreak() {
  const activeDates = Object.keys(appData.history)
    .filter((dateKey) => isDayActive(dateKey))
    .sort(); // YYYY-MM-DD strings sort in exact calendar order

  if (activeDates.length === 0) return 0;

  let longest = 1;
  let currentRun = 1;

  for (let i = 1; i < activeDates.length; i++) {
    const prevDate = parseDateKey(activeDates[i - 1]);
    const expectedNextKey = formatDateKey(addDays(prevDate, 1));

    if (activeDates[i] === expectedNextKey) {
      currentRun += 1;
      if (currentRun > longest) {
        longest = currentRun;
      }
    } else {
      currentRun = 1;
    }
  }

  return longest;
}

function calculateTotalCompleted() {
  const todayKey = getTodayKey();
  let total = 0;

  for (const dateKey of Object.keys(appData.history)) {
    if (dateKey === todayKey) {
      total += getTodayCompletedIds().length;
    } else {
      const record = appData.history[dateKey];
      if (record && Array.isArray(record.completedIds)) {
        total += record.completedIds.length;
      }
    }
  }

  return total;
}

function getCurrentWeekDates() {
  const today = new Date();
  const jsDay = today.getDay(); // 0 = Sunday, 1 = Monday, ..., 6 = Saturday
  const offsetFromMonday = jsDay === 0 ? 6 : jsDay - 1;
  const monday = addDays(today, -offsetFromMonday);

  const week = [];
  for (let i = 0; i < 7; i++) {
    week.push(addDays(monday, i));
  }
  return week;
}

// -------------------- 8. RENDER FUNCTIONS (UPDATING THE UI) --------------------

function renderAll() {
  renderHeaderAndHero();
  renderStats();
  renderCategoryFilters();
  renderHabitList();
  renderWeeklyChart();
  renderCalendar();
}

function renderHeaderAndHero() {
  const today = new Date();
  const todayKey = getTodayKey();
  todayDateEl.textContent = formatReadableDate(today);

  const { completed, total, percentage } = getDayStats(todayKey);
  heroSummaryEl.textContent = `${completed} of ${total} ${total === 1 ? "habit" : "habits"} completed`;
  dailyPercentageEl.textContent = `${percentage}%`;
  dailyProgressFillEl.style.width = `${percentage}%`;
  progressTrackEl.setAttribute("aria-valuenow", String(percentage));
}

function renderStats() {
  const currentStreak = calculateCurrentStreak();
  const longestStreak = calculateLongestStreak();
  const totalCompleted = calculateTotalCompleted();

  // Weekly average from Monday up to today
  const todayKey = getTodayKey();
  const weekDates = getCurrentWeekDates();
  let pctSum = 0;
  let daysElapsed = 0;

  for (const date of weekDates) {
    const key = formatDateKey(date);
    if (key <= todayKey) {
      pctSum += getDayStats(key).percentage;
      daysElapsed += 1;
    }
  }
  const weeklyAverage = daysElapsed > 0 ? Math.round(pctSum / daysElapsed) : 0;

  statCurrentStreakEl.textContent = `${currentStreak} ${currentStreak === 1 ? "day" : "days"}`;
  statLongestStreakEl.textContent = `${longestStreak} ${longestStreak === 1 ? "day" : "days"}`;
  statTotalCompletedEl.textContent = String(totalCompleted);
  statWeeklyAverageEl.textContent = `${weeklyAverage}%`;
}

function renderCategoryFilters() {
  const filterOptions = ["All", ...CATEGORIES];
  categoryFiltersEl.innerHTML = "";

  for (const category of filterOptions) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `filter-pill${activeCategoryFilter === category ? " active" : ""}`;
    button.textContent = category;
    button.setAttribute("role", "tab");
    button.setAttribute("aria-selected", String(activeCategoryFilter === category));

    button.addEventListener("click", () => {
      activeCategoryFilter = category;
      renderCategoryFilters();
      renderHabitList();
    });

    categoryFiltersEl.appendChild(button);
  }
}

function getCategoryBadgeClass(category) {
  return `cat-${category.toLowerCase().replace(/\s+/g, "-")}`;
}

function createHabitElement(habit, isCompleted) {
  const li = document.createElement("li");
  li.className = `habit-item${isCompleted ? " completed" : ""}`;

  const leftWrap = document.createElement("div");
  leftWrap.className = "habit-left";

  const checkboxWrap = document.createElement("span");
  checkboxWrap.className = "habit-checkbox-wrap";

  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.className = "habit-checkbox";
  checkbox.checked = isCompleted;
  checkbox.id = `check_${habit.id}`;
  checkbox.setAttribute("aria-label", `Mark ${habit.name} as completed`);
  checkbox.addEventListener("change", () => toggleHabitToday(habit.id));

  checkboxWrap.appendChild(checkbox);

  const infoWrap = document.createElement("div");
  infoWrap.className = "habit-info";

  const label = document.createElement("label");
  label.className = "habit-name";
  label.htmlFor = checkbox.id;
  label.textContent = habit.name;

  const badge = document.createElement("span");
  badge.className = `category-badge ${getCategoryBadgeClass(habit.category)}`;
  badge.textContent = habit.category;

  infoWrap.appendChild(label);
  infoWrap.appendChild(badge);

  leftWrap.appendChild(checkboxWrap);
  leftWrap.appendChild(infoWrap);

  const actionsWrap = document.createElement("div");
  actionsWrap.className = "habit-actions";

  // Edit button
  const editBtn = document.createElement("button");
  editBtn.type = "button";
  editBtn.className = "habit-action-btn edit";
  editBtn.title = "Edit habit";
  editBtn.setAttribute("aria-label", `Edit ${habit.name}`);
  editBtn.innerHTML = `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
      <path d="M12 20h9" stroke-linecap="round" />
      <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" stroke-linejoin="round" />
    </svg>
  `;
  editBtn.addEventListener("click", () => openEditModal(habit));

  // Delete button
  const deleteBtn = document.createElement("button");
  deleteBtn.type = "button";
  deleteBtn.className = "habit-action-btn delete";
  deleteBtn.title = "Delete habit";
  deleteBtn.setAttribute("aria-label", `Delete ${habit.name}`);
  deleteBtn.innerHTML = `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
      <path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6" stroke-linecap="round" stroke-linejoin="round" />
    </svg>
  `;
  deleteBtn.addEventListener("click", () => deleteHabit(habit.id));

  actionsWrap.appendChild(editBtn);
  actionsWrap.appendChild(deleteBtn);

  li.appendChild(leftWrap);
  li.appendChild(actionsWrap);

  return li;
}

function renderHabitList() {
  const completedIds = getTodayCompletedIds();
  const filteredHabits =
    activeCategoryFilter === "All"
      ? appData.habits
      : appData.habits.filter((h) => h.category === activeCategoryFilter);

  habitListEl.innerHTML = "";

  if (filteredHabits.length === 0) {
    emptyHabitsStateEl.classList.remove("hidden");
    return;
  }

  emptyHabitsStateEl.classList.add("hidden");

  if (groupByCategory && activeCategoryFilter === "All") {
    for (const category of CATEGORIES) {
      const habitsInCategory = filteredHabits.filter((h) => h.category === category);
      if (habitsInCategory.length === 0) continue;

      const heading = document.createElement("li");
      heading.className = "category-group-heading";
      heading.textContent = category;
      habitListEl.appendChild(heading);

      for (const habit of habitsInCategory) {
        habitListEl.appendChild(createHabitElement(habit, completedIds.includes(habit.id)));
      }
    }
  } else {
    for (const habit of filteredHabits) {
      habitListEl.appendChild(createHabitElement(habit, completedIds.includes(habit.id)));
    }
  }
}

function renderWeeklyChart() {
  const weekDates = getCurrentWeekDates();
  const todayKey = getTodayKey();
  const dayNames = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

  const startLabel = weekDates[0].toLocaleDateString("en-US", { month: "short", day: "numeric" });
  const endLabel = weekDates[6].toLocaleDateString("en-US", { month: "short", day: "numeric" });
  weekRangeLabelEl.textContent = `${startLabel} – ${endLabel}`;

  weeklyChartEl.innerHTML = "";

  weekDates.forEach((date, index) => {
    const key = formatDateKey(date);
    const { percentage } = getDayStats(key);
    const isToday = key === todayKey;

    const col = document.createElement("div");
    col.className = `week-day-col${isToday ? " is-today" : ""}`;

    const pctEl = document.createElement("span");
    pctEl.className = "week-pct";
    pctEl.textContent = `${percentage}%`;

    const track = document.createElement("div");
    track.className = "week-bar-track";
    track.title = `${dayNames[index]} (${key}): ${percentage}%`;

    const fill = document.createElement("div");
    fill.className = `week-bar-fill${percentage > 0 ? " has-progress" : ""}`;
    fill.style.height = `${percentage}%`;

    track.appendChild(fill);

    const dayLabel = document.createElement("span");
    dayLabel.className = "week-day-label";
    dayLabel.textContent = dayNames[index];

    col.appendChild(pctEl);
    col.appendChild(track);
    col.appendChild(dayLabel);

    weeklyChartEl.appendChild(col);
  });
}

function getCalendarHeatLevel(percentage) {
  if (percentage === 0) return "level-0";
  if (percentage < 50) return "level-1";
  if (percentage < 100) return "level-2";
  return "level-3";
}

function renderCalendar() {
  const year = calendarViewDate.getFullYear();
  const month = calendarViewDate.getMonth();
  const todayKey = getTodayKey();

  calendarMonthLabelEl.textContent = new Date(year, month, 1).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric"
  });

  // Calculate blank spaces before day 1 so weeks start on Monday
  const firstDayOfWeek = new Date(year, month, 1).getDay(); // 0 = Sun..6 = Sat
  const leadingBlanks = firstDayOfWeek === 0 ? 6 : firstDayOfWeek - 1;
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  calendarGridEl.innerHTML = "";

  for (let i = 0; i < leadingBlanks; i++) {
    const blankCell = document.createElement("div");
    blankCell.className = "calendar-cell empty";
    blankCell.setAttribute("aria-hidden", "true");
    calendarGridEl.appendChild(blankCell);
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const dateObj = new Date(year, month, day);
    const dateKey = formatDateKey(dateObj);
    const { completed, total, percentage } = getDayStats(dateKey);

    const cell = document.createElement("button");
    cell.type = "button";
    cell.textContent = String(day);
    cell.className = `calendar-cell ${getCalendarHeatLevel(percentage)}`;

    if (dateKey === todayKey) cell.classList.add("is-today");
    if (dateKey === selectedCalendarKey) cell.classList.add("is-selected");
    if (dateKey > todayKey) cell.classList.add("is-future");

    cell.setAttribute("aria-label", `${dateKey}: ${completed} of ${total} habits (${percentage}%)`);
    cell.addEventListener("click", () => {
      selectedCalendarKey = dateKey;
      renderCalendar();
    });

    calendarGridEl.appendChild(cell);
  }

  renderCalendarDayDetail();
}

function renderCalendarDayDetail() {
  const { completed, total, percentage } = getDayStats(selectedCalendarKey);
  const readable = formatReadableDate(parseDateKey(selectedCalendarKey));
  const todayKey = getTodayKey();

  if (selectedCalendarKey > todayKey) {
    calendarDayDetailEl.textContent = `${readable} — Upcoming date`;
    return;
  }

  if (total === 0 && completed === 0) {
    calendarDayDetailEl.textContent = `${readable} — No recorded habits on this date.`;
    return;
  }

  calendarDayDetailEl.textContent = `${readable} — ${completed} of ${total} habits completed (${percentage}%)`;
}

// -------------------- 9. MODAL CONTROLS --------------------

function populateCategorySelect() {
  habitCategoryInput.innerHTML = "";
  for (const category of CATEGORIES) {
    const option = document.createElement("option");
    option.value = category;
    option.textContent = category;
    habitCategoryInput.appendChild(option);
  }
}

function openAddModal() {
  modalTitleEl.textContent = "Add New Habit";
  habitIdInput.value = "";
  habitNameInput.value = "";
  habitCategoryInput.value =
    activeCategoryFilter !== "All" ? activeCategoryFilter : CATEGORIES[0];

  habitModalEl.classList.remove("hidden");
  habitNameInput.focus();
}

function openEditModal(habit) {
  modalTitleEl.textContent = "Edit Habit";
  habitIdInput.value = habit.id;
  habitNameInput.value = habit.name;
  habitCategoryInput.value = habit.category;

  habitModalEl.classList.remove("hidden");
  habitNameInput.focus();
}

function closeModal() {
  habitModalEl.classList.add("hidden");
  habitFormEl.reset();
}

// -------------------- 10. EVENT LISTENERS & STARTUP --------------------

openAddModalBtn.addEventListener("click", openAddModal);
emptyAddBtn.addEventListener("click", openAddModal);
closeModalBtn.addEventListener("click", closeModal);
cancelModalBtn.addEventListener("click", closeModal);

// Close modal when clicking the dark backdrop outside the card
habitModalEl.addEventListener("click", (event) => {
  if (event.target === habitModalEl) {
    closeModal();
  }
});

// Close modal when pressing Escape
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !habitModalEl.classList.contains("hidden")) {
    closeModal();
  }
});

// Handle Add / Edit form submission
habitFormEl.addEventListener("submit", (event) => {
  event.preventDefault(); // Prevent the page from reloading on form submit

  const name = habitNameInput.value.trim();
  const category = habitCategoryInput.value;
  const editingId = habitIdInput.value;

  if (!name) return;

  if (editingId) {
    editHabit(editingId, name, category);
  } else {
    addHabit(name, category);
  }

  closeModal();
});

// Toggle grouped vs flat habit list
toggleGroupBtn.addEventListener("click", () => {
  groupByCategory = !groupByCategory;
  toggleGroupBtn.classList.toggle("active", groupByCategory);
  renderHabitList();
});

// Calendar navigation buttons
prevMonthBtn.addEventListener("click", () => {
  calendarViewDate = new Date(
    calendarViewDate.getFullYear(),
    calendarViewDate.getMonth() - 1,
    1
  );
  renderCalendar();
});

nextMonthBtn.addEventListener("click", () => {
  calendarViewDate = new Date(
    calendarViewDate.getFullYear(),
    calendarViewDate.getMonth() + 1,
    1
  );
  renderCalendar();
});

todayMonthBtn.addEventListener("click", () => {
  calendarViewDate = new Date();
  selectedCalendarKey = getTodayKey();
  renderCalendar();
});

// Refresh UI when returning to the tab (in case midnight passed!)
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) {
    renderAll();
  }
});

// Register Service Worker for offline support & Android installability
if ("serviceWorker" in navigator && window.location.protocol.startsWith("http")) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch((err) => {
      console.log("Service worker registration skipped:", err);
    });
  });
}

// Initialize the app on page load
populateCategorySelect();
renderAll();
