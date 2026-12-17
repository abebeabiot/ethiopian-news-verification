
"use strict";

// ==========================================
// VERIFY ETHIOPIA — APPLICATION
// ==========================================

const $ = (id) => document.getElementById(id);

const STORAGE_KEY = "verifyEthiopiaReports_v1";
const MAX_REPORTS = 30;

let toastTimer;

// Main interface elements
const checklist = $("checklist");

const checkboxes = [
  ...checklist.querySelectorAll('input[type="checkbox"]')
];

const progressTrack = $("progress-track");

// Ensure the expected checklist is available
if (checkboxes.length !== 8) {
  throw new Error("Verification checklist must contain exactly 8 steps.");
}

// ==========================================
// BROWSER STORAGE
// ==========================================

function readReports() {
  try {
    const reports = JSON.parse(
      localStorage.getItem(STORAGE_KEY) || "[]"
    );

    return Array.isArray(reports) ? reports : [];
  } catch (error) {
    console.error("Could not read saved reports:", error);
    return [];
  }
}

function writeReports(reports) {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(reports)
    );

    return true;
  } catch (error) {
    console.error("Could not save reports:", error);
    notify("Browser storage is unavailable. Your report was not saved.");
    return false;
  }
}

// ==========================================
// NOTIFICATIONS
// ==========================================

function notify(message) {
  const toast = $("toast");

  toast.textContent = message;
  toast.classList.add("show");

  clearTimeout(toastTimer);

  toastTimer = setTimeout(() => {
    toast.classList.remove("show");
  }, 2600);
}

// ==========================================
// CASE INFORMATION
// ==========================================

function getCase() {
  return {
    claim: $("claim").value.trim(),
    source: $("source").value.trim(),
    date: $("date").value,
    url: $("url").value.trim(),
    context: $("context").value,
    notes: $("notes").value.trim(),

    checks: checkboxes
      .filter(box => box.checked)
      .map(box => box.value),

    updatedAt: new Date().toISOString()
  };
}

// Load a saved report into the workspace
function setCase(data) {
  $("claim").value = data.claim || "";
  $("source").value = data.source || "";
  $("date").value = data.date || "";
  $("url").value = data.url || "";
  $("context").value = data.context || "";
  $("notes").value = data.notes || "";

  const completedChecks = Array.isArray(data.checks)
    ? data.checks
    : [];

  checkboxes.forEach(box => {
    box.checked = completedChecks.includes(box.value);
  });

  updateView();
}

// ==========================================
// VERIFICATION GUIDANCE
// ==========================================

function nextStep(count) {
  const steps = [
    [
      "Start with the source.",
      "Identify where the information first appeared."
    ],
    [
      "Examine the publisher.",
      "Check who published the information and its credibility."
    ],
    [
      "Check the date and context.",
      "Confirm when and where the material originated."
    ],
    [
      "Seek independent confirmation.",
      "Look for reliable sources that independently support the claim."
    ],
    [
      "Inspect the evidence.",
      "Examine documents, records and direct evidence."
    ],
    [
      "Check the visuals.",
      "Investigate the origin and context of images or videos."
    ],
    [
      "Consult relevant expertise.",
      "Seek qualified expertise when the subject requires it."
    ],
    [
      "Record uncertainty.",
      "Document missing evidence and unresolved questions."
    ],
    [
      "Review your evidence.",
      "All checklist steps are complete. Review the evidence before reaching a conclusion."
    ]
  ];

  return steps[Math.min(count, 8)];
}

// ==========================================
// UPDATE THE INTERFACE
// ==========================================

function updateView() {
  const data = getCase();

  const count = data.checks.length;
  const total = checkboxes.length;

  const percent = Math.round((count / total) * 100);

  $("check-total").textContent = `${count} / ${total}`;

  $("progress-label").textContent = `${percent}%`;

  $("progress-bar").style.width = `${percent}%`;

  // Accessible progress indicator
  progressTrack.setAttribute("aria-valuenow", String(percent));

  // Investigation summary
  $("summary-progress").textContent =
    `Verification progress: ${percent}% (${count} of ${total} checks completed)`;

  $("summary-claim").textContent =
    data.claim || "No claim entered yet.";

  $("summary-source").textContent =
    data.source || "Source not provided";

  $("summary-date").textContent =
    data.date || "Date not provided";

  $("summary-status").textContent =
    count === 0
      ? "Not started"
      : count === total
        ? "Process reviewed"
        : "In progress";

  $("check-message").textContent =
    count === total
      ? "Review evidence before reaching a conclusion."
      : `${total - count} steps remaining`;

  const [title, description] = nextStep(count);

  $("next-title").textContent = title;
  $("next-description").textContent = description;
}

// ==========================================
// CHECKLIST EVENTS
// ==========================================

checkboxes.forEach(box => {
  box.addEventListener("change", updateView);
});

// ==========================================
// CASE FORM
// ==========================================

$("case-form").addEventListener("submit", event => {
  event.preventDefault();

  if (!$("claim").value.trim()) {
    $("claim").focus();
    notify("Add the claim or headline first.");
    return;
  }

  updateView();
  notify("Case details updated.");
});

// ==========================================
// RESET CHECKLIST
// ==========================================

$("reset-checks").addEventListener("click", () => {
  checkboxes.forEach(box => {
    box.checked = false;
  });

  updateView();
  notify("Checklist reset.");
});

// ==========================================
// REPORT EXPORT
// ==========================================

function reportText(data) {
  const completed = new Set(
    Array.isArray(data.checks) ? data.checks : []
  );

  return [
    "VERIFY ETHIOPIA — VERIFICATION RECORD",
    "=====================================",
    "",
    `Claim: ${data.claim || "Not provided"}`,
    `Source: ${data.source || "Not provided"}`,
    `Date: ${data.date || "Not provided"}`,
    `Original link: ${data.url || "Not provided"}`,
    `Information type: ${data.context || "Not provided"}`,
    "",
    "VERIFICATION CHECKLIST",
    "----------------------",

    ...checkboxes.map(box =>
      `${completed.has(box.value) ? "[x]" : "[ ]"} ${box.value}`
    ),

    "",
    `Progress: ${completed.size}/${checkboxes.length}`,
    "",
    "INVESTIGATION NOTES",
    "-------------------",
    data.notes || "No additional notes.",
    "",
    "IMPORTANT",
    "Checklist completion does not establish whether a claim is true or false.",
    "Conclusions require reliable evidence and human judgment.",
    "",
    "Generated by Verify Ethiopia."
  ].join("\n");
}

function downloadText(filename, content) {
  try {
    const blob = new Blob([content], {
      type: "text/plain;charset=utf-8"
    });

    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = objectUrl;
    link.download = filename;

    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => {
      URL.revokeObjectURL(objectUrl);
    }, 1000);

  } catch (error) {
    console.error("Export failed:", error);
    notify("Could not export the report.");
  }
}

// Export current report
$("export-report").addEventListener("click", () => {
  const data = getCase();

  if (!data.claim) {
    $("claim").focus();
    notify("Enter a claim before exporting.");
    return;
  }

  downloadText(
    "verify-ethiopia-report.txt",
    reportText(data)
  );
});

// ==========================================
// SAVE REPORT
// ==========================================

function saveReport() {
  const data = getCase();

  if (!data.claim) {
    $("claim").focus();
    notify("Enter a claim before saving.");
    return;
  }

  const reports = readReports();

  const report = {
    ...data,
    id: globalThis.crypto?.randomUUID?.() || String(Date.now())
  };

  const updatedReports = [
    report,
    ...reports
  ].slice(0, MAX_REPORTS);

  if (writeReports(updatedReports)) {
    renderReports();
    notify("Report saved in this browser.");
  }
}

$("save-report").addEventListener("click", saveReport);

// ==========================================
// DISPLAY SAVED REPORTS
// ==========================================

function renderReports() {
  const reports = readReports();
  const list = $("saved-list");

  $("saved-count").textContent =
    `${reports.length} ${reports.length === 1 ? "report" : "reports"}`;

  list.replaceChildren();

  if (reports.length === 0) {
    const empty = document.createElement("div");
    empty.className = "empty-state";

    const symbol = document.createElement("span");
    symbol.textContent = "+";

    const title = document.createElement("strong");
    title.textContent = "No reports saved yet";

    const description = document.createElement("p");
    description.textContent =
      "Complete a case and save it to build your verification record.";

    empty.append(symbol, title, description);
    list.append(empty);

    return;
  }

  reports.forEach(report => {
    const item = document.createElement("article");
    item.className = "saved-item";

    const info = document.createElement("div");

    const title = document.createElement("h3");
    title.textContent = report.claim || "Untitled report";

    const meta = document.createElement("p");

    const completed = Array.isArray(report.checks)
      ? report.checks.length
      : 0;

    const reportDate = report.updatedAt
      ? new Date(report.updatedAt).toLocaleDateString()
      : "Date unavailable";

    meta.textContent =
      `${report.source || "Source not added"} · ` +
      `${completed}/8 checks completed · ${reportDate}`;

    info.append(title, meta);

    const actions = document.createElement("div");
    actions.className = "saved-actions";

    // Open report
    const openButton = document.createElement("button");
    openButton.type = "button";
    openButton.textContent = "Open";

    openButton.addEventListener("click", () => {
      setCase(report);

      $("workspace").scrollIntoView({
        behavior: "smooth"
      });

      notify("Report loaded.");
    });

    // Export saved report
    const exportButton = document.createElement("button");
    exportButton.type = "button";
    exportButton.textContent = "Export";

    exportButton.addEventListener("click", () => {
      downloadText(
        "verify-ethiopia-report.txt",
        reportText(report)
      );
    });

    // Delete report
    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.textContent = "Delete";

    deleteButton.addEventListener("click", () => {
      const remaining = readReports().filter(
        saved => saved.id !== report.id
      );

      if (writeReports(remaining)) {
        renderReports();
        notify("Saved report deleted.");
      }
    });

    actions.append(
      openButton,
      exportButton,
      deleteButton
    );

    item.append(info, actions);
    list.append(item);
  });
}

// ==========================================
// INITIALIZE APPLICATION
// ==========================================

updateView();
renderReports();

console.log("Verify Ethiopia initialized successfully.");