
"use strict";

/* =====================================
   VERIFY ETHIOPIA
   Digital Journalism Investigation
===================================== */

const STORAGE_KEY = "verifyEthiopiaReports_v1";
const MAX_REPORTS = 30;

const $ = (id) => document.getElementById(id);

let latestResearch = [];
let latestQuery = "";
let currentSearchController = null;

/* =====================================
   NOTIFICATIONS
===================================== */

function notify(message) {
  const toast = $("toast");

  if (!toast) {
    alert(message);
    return;
  }

  toast.textContent = message;
  toast.classList.add("show");

  clearTimeout(notify.timer);

  notify.timer = setTimeout(() => {
    toast.classList.remove("show");
  }, 3000);
}

/* =====================================
   CASE INFORMATION
===================================== */

function getChecks() {
  return Array.from(
    document.querySelectorAll(
      '#checklist input[type="checkbox"]'
    )
  ).map((checkbox) => ({
    label:
      checkbox.closest("label")?.textContent.trim() ||
      checkbox.value ||
      "Verification step",
    checked: checkbox.checked
  }));
}

function getCase() {
  return {
    claim: $("claim")?.value.trim() || "",
    source: $("source")?.value.trim() || "",
    date: $("date")?.value || "",
    url: $("url")?.value.trim() || "",
    context: $("context")?.value || "",
    notes: $("notes")?.value.trim() || "",
    checks: getChecks(),
    researchQuery: latestQuery,
    researchResults: latestResearch,
    updatedAt: new Date().toISOString()
  };
}

/* =====================================
   CHECKLIST PROGRESS
===================================== */

function updateProgress() {
  const checkboxes = Array.from(
    document.querySelectorAll(
      '#checklist input[type="checkbox"]'
    )
  );

  const total = checkboxes.length;
  const completed = checkboxes.filter(
    (checkbox) => checkbox.checked
  ).length;

  const percentage = total
    ? Math.round((completed / total) * 100)
    : 0;

  if ($("check-total")) {
    $("check-total").textContent =
      `${completed}/${total}`;
  }

  if ($("progress-label")) {
    $("progress-label").textContent =
      `${percentage}% completed`;
  }

  if ($("progress-bar")) {
    $("progress-bar").style.width =
      `${percentage}%`;
  }

  if ($("progress-track")) {
    $("progress-track").setAttribute(
      "aria-valuenow",
      String(percentage)
    );
  }

  if ($("summary-progress")) {
    $("summary-progress").textContent =
      `${percentage}%`;
  }

  if ($("next-title")) {
    $("next-title").textContent =
      completed === total
        ? "Checklist completed"
        : "Continue checking the evidence";
  }

  if ($("next-description")) {
    $("next-description").textContent =
      completed === total
        ? "All checklist steps are marked. Review your findings before reaching a conclusion."
        : "Complete the remaining verification steps and document your evidence.";
  }

  if ($("check-message")) {
    $("check-message").textContent =
      `${total - completed} verification steps remaining.`;
  }
}

/* =====================================
   LIVE INVESTIGATION SUMMARY
===================================== */

function updateSummary() {
  const data = getCase();

  if ($("summary-claim")) {
    $("summary-claim").textContent =
      data.claim || "No claim entered";
  }

  if ($("summary-source")) {
    $("summary-source").textContent =
      data.source || "Not provided";
  }

  if ($("summary-date")) {
    $("summary-date").textContent =
      data.date || "Not provided";
  }

  if ($("summary-status")) {
    $("summary-status").textContent =
      data.claim ? "Under investigation" : "Not started";
  }
}

/* =====================================
   RESET CHECKLIST
===================================== */

function resetChecks() {
  document.querySelectorAll(
    '#checklist input[type="checkbox"]'
  ).forEach((checkbox) => {
    checkbox.checked = false;
  });

  updateProgress();
  notify("Checklist reset.");
}

/* =====================================
   ONLINE NEWS SEARCH
===================================== */

function makeSearchQuery(text) {
  const cleaned = text
    .replace(/https?:\/\/\S+/gi, "")
    .replace(/[^\p{L}\p{N}\s'-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (cleaned.length <= 180) {
    return cleaned;
  }

  return cleaned
    .split(" ")
    .slice(0, 14)
    .join(" ");
}

function showResearchMessage(message, className) {
  const results = $("research-results");
  if (!results) return;

  results.replaceChildren();

  const box = document.createElement("div");
  box.className = className || "research-empty";
  box.textContent = message;

  results.appendChild(box);
}

function safeArticleUrl(value) {
  try {
    const url = new URL(value);

    if (
      url.protocol === "https:" ||
      url.protocol === "http:"
    ) {
      return url.href;
    }
  } catch (error) {
    return null;
  }

  return null;
}

function displayArticles(articles) {
  const container = $("research-results");
  if (!container) return;

  container.replaceChildren();

  if (!articles.length) {
    showResearchMessage(
      "No matching articles were found. Try shorter keywords or different wording."
    );
    return;
  }

  const warning = document.createElement("div");
  warning.className = "research-warning";
  warning.textContent =
    "Important: These are related news articles, not verified evidence. Read the original reports, examine their sources and independently cross-check their claims.";

  container.appendChild(warning);

  articles.forEach((article, index) => {
    const card = document.createElement("article");
    card.className = "research-result";

    const heading = document.createElement("h3");
    heading.textContent =
      article.title || "Untitled article";

    const metadata = document.createElement("p");
    metadata.className = "research-meta";

    const details = [
      article.domain,
      article.language,
      article.sourcecountry,
      article.seendate
    ].filter(Boolean);

    metadata.textContent =
      details.join(" • ") || "Source details unavailable";

    const link = safeArticleUrl(article.url);

    const linkElement = document.createElement("a");

    if (link) {
      linkElement.href = link;
      linkElement.target = "_blank";
      linkElement.rel = "noopener noreferrer";
      linkElement.textContent = "Read original article ↗";
    } else {
      linkElement.textContent = "Article link unavailable";
    }

    const number = document.createElement("p");
    number.className = "research-meta";
    number.textContent = `Result ${index + 1}`;

    card.append(heading, metadata, linkElement, number);
    container.appendChild(card);
  });
}

async function searchNews() {
  const input = $("research-query");
  const status = $("research-status");

  const rawText = input?.value.trim() ||
    $("claim")?.value.trim() ||
    "";

  if (!rawText) {
    notify("Enter a claim or news headline first.");
    return;
  }

  const query = makeSearchQuery(rawText);

  if (query.length < 3) {
    notify("Please enter more useful search terms.");
    return;
  }

  latestQuery = query;
  latestResearch = [];

  if (currentSearchController) {
    currentSearchController.abort();
  }

  currentSearchController = new AbortController();

  if (status) {
    status.textContent =
      `Searching news coverage for: ${query}`;
  }

  showResearchMessage(
    "Searching monitored news sources...",
    "research-loading"
  );

  const parameters = new URLSearchParams({
    query: query,
    mode: "ArtList",
    format: "json",
    maxrecords: "10",
    timespan: "3m",
    sort: "DateDesc"
  });

  const apiUrl =
    "https://api.gdeltproject.org/api/v2/doc/doc?" +
    parameters.toString();

  try {
    const response = await fetch(apiUrl, {
      method: "GET",
      signal: currentSearchController.signal
    });

    if (!response.ok) {
      throw new Error(
        `News search service returned ${response.status}.`
      );
    }

    const responseText = await response.text();

    let data;

    try {
      data = JSON.parse(responseText);
    } catch (error) {
      throw new Error(
        "The news service returned an unexpected response. Try again later."
      );
    }

    const articles = Array.isArray(data.articles)
      ? data.articles
      : [];

    latestResearch = articles.slice(0, 10).map((article) => ({
      title: article.title || "",
      url: article.url || "",
      domain: article.domain || "",
      language: article.language || "",
      sourcecountry: article.sourcecountry || "",
      seendate: article.seendate || ""
    }));

    displayArticles(latestResearch);

    if (status) {
      status.textContent =
        `${latestResearch.length} matching articles found. Review each source independently.`;
    }

    if (!latestResearch.length) {
      if (status) {
        status.textContent =
          "No matching articles were returned.";
      }
    }

  } catch (error) {
    if (error.name === "AbortError") return;

    console.error("News search error:", error);

    showResearchMessage(
      "The news search could not be completed. The service may be temporarily unavailable or limiting requests. Try again later, or use the external verification resources below."
    );

    if (status) {
      status.textContent = "News search unavailable.";
    }

  } finally {
    currentSearchController = null;
  }
}

/* =====================================
   SAVED REPORTS
===================================== */

function getReports() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    const reports = stored ? JSON.parse(stored) : [];

    return Array.isArray(reports) ? reports : [];
  } catch (error) {
    return [];
  }
}

function storeReports(reports) {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify(reports)
  );
}

function createId() {
  if (window.crypto?.randomUUID) {
    return window.crypto.randomUUID();
  }

  return `${Date.now()}-${Math.random()
    .toString(36).slice(2)}`;
}

function saveReport() {
  const data = getCase();

  if (!data.claim) {
    notify("Enter a news claim before saving.");
    return;
  }

  const reports = getReports();

  const report = {
    ...data,
    id: createId(),
    savedAt: new Date().toISOString()
  };

  reports.unshift(report);

  storeReports(reports.slice(0, MAX_REPORTS));

  renderSavedReports();
  notify("Investigation report saved.");
}

function escapeText(value) {
  return String(value ?? "");
}

function renderSavedReports() {
  const container = $("saved-list");
  if (!container) return;

  const reports = getReports();

  if ($("saved-count")) {
    $("saved-count").textContent =
      String(reports.length);
  }

  container.replaceChildren();

  if (!reports.length) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    empty.textContent = "No saved reports yet.";
    container.appendChild(empty);
    return;
  }

  reports.forEach((report) => {
    const card = document.createElement("div");
    card.className = "saved-report";

    const title = document.createElement("h3");
    title.textContent =
      escapeText(report.claim || "Untitled investigation");

    const date = document.createElement("p");
    date.textContent =
      report.savedAt
        ? new Date(report.savedAt).toLocaleString()
        : "Date unavailable";

    const openButton = document.createElement("button");
    openButton.type = "button";
    openButton.textContent = "Open report";
    openButton.addEventListener("click", () => {
      loadReport(report.id);
    });

    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.textContent = "Delete";
    deleteButton.addEventListener("click", () => {
      deleteReport(report.id);
    });

    card.append(title, date, openButton, deleteButton);
    container.appendChild(card);
  });
}

function loadReport(id) {
  const report = getReports().find(
    (item) => item.id === id
  );

  if (!report) return;

  if ($("claim")) $("claim").value = report.claim || "";
  if ($("source")) $("source").value = report.source || "";
  if ($("date")) $("date").value = report.date || "";
  if ($("url")) $("url").value = report.url || "";
  if ($("context")) $("context").value = report.context || "";
  if ($("notes")) $("notes").value = report.notes || "";

  const savedChecks = report.checks || [];

  document.querySelectorAll(
    '#checklist input[type="checkbox"]'
  ).forEach((checkbox, index) => {
    checkbox.checked = Boolean(
      savedChecks[index]?.checked
    );
  });

  latestQuery = report.researchQuery || "";
  latestResearch = report.researchResults || [];

  if ($("research-query")) {
    $("research-query").value = latestQuery;
  }

  if (latestResearch.length) {
    displayArticles(latestResearch);
  } else {
    showResearchMessage(
      "No saved online research results in this report."
    );
  }

  updateProgress();
  updateSummary();

  notify("Report loaded.");
  $("workspace")?.scrollIntoView({ behavior: "smooth" });
}

function deleteReport(id) {
  const reports = getReports().filter(
    (report) => report.id !== id
  );

  storeReports(reports);
  renderSavedReports();
  notify("Report deleted.");
}

/* =====================================
   EXPORT REPORT
===================================== */

function reportText(report) {
  const checks = (report.checks || [])
    .map((item) =>
      `${item.checked ? "[x]" : "[ ]"} ${item.label}`
    )
    .join("\n");

  const articles = (report.researchResults || [])
    .map((article, index) =>
      `${index + 1}. ${article.title}\n` +
      `Source: ${article.domain}\n` +
      `Link: ${article.url}\n`
    )
    .join("\n");

  return `
VERIFY ETHIOPIA
DIGITAL JOURNALISM INVESTIGATION REPORT

CLAIM
${report.claim || "Not provided"}

ORIGINAL SOURCE
${report.source || "Not provided"}

DATE
${report.date || "Not provided"}

ORIGINAL LINK
${report.url || "Not provided"}

CONTEXT
${report.context || "Not provided"}

INVESTIGATOR NOTES
${report.notes || "No notes added"}

VERIFICATION CHECKLIST
${checks || "No checklist data"}

ONLINE RESEARCH QUERY
${report.researchQuery || "No search performed"}

RELATED NEWS ARTICLES
${articles || "No research articles saved"}

IMPORTANT
Related news articles are not proof that a claim is true or false.
Each source and piece of evidence must be independently examined.

Generated by Verify Ethiopia.
  `.trim();
}

function exportReport() {
  const report = getCase();

  if (!report.claim) {
    notify("Enter a claim before exporting.");
    return;
  }

  downloadText(
    reportText(report),
    "verify-ethiopia-investigation.txt"
  );

  notify("Report exported.");
}

function downloadText(content, filename) {
  const blob = new Blob(
    [content],
    { type: "text/plain;charset=utf-8" }
  );

  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = url;
  link.download = filename;

  document.body.appendChild(link);
  link.click();
  link.remove();

  URL.revokeObjectURL(url);
}

/* =====================================
   INITIALIZE WEBSITE
===================================== */

document.addEventListener("DOMContentLoaded", () => {
  const form = $("case-form");

  if (form) {
    form.addEventListener("submit", (event) => {
      event.preventDefault();
    });
  }

  document.querySelectorAll(
    '#checklist input[type="checkbox"]'
  ).forEach((checkbox) => {
    checkbox.addEventListener("change", updateProgress);
  });

  [
    "claim",
    "source",
    "date",
    "url",
    "context",
    "notes"
  ].forEach((id) => {
    $(id)?.addEventListener("input", updateSummary);
    $(id)?.addEventListener("change", updateSummary);
  });

  $("reset-checks")?.addEventListener(
    "click",
    resetChecks
  );

  $("save-report")?.addEventListener(
    "click",
    saveReport
  );

  $("export-report")?.addEventListener(
    "click",
    exportReport
  );

  $("search-news")?.addEventListener(
    "click",
    searchNews
  );

  $("research-query")?.addEventListener(
    "keydown",
    (event) => {
      if (
        event.key === "Enter" &&
        (event.ctrlKey || event.metaKey)
      ) {
        event.preventDefault();
        searchNews();
      }
    }
  );

  updateProgress();
  updateSummary();
  renderSavedReports();

  console.log("Verify Ethiopia initialized.");
});
