
"use strict";

/* VERIFY ETHIOPIA — Investigation Workspace */

const STORAGE_KEY = "verifyEthiopiaReports_v1";
const MAX_REPORTS = 30;

const $ = (id) => document.getElementById(id);

let latestResearch = [];
let latestQuery = "";
let currentVerdict = "Unverified";
let currentController = null;

const VERDICTS = [
  "Unverified",
  "Misleading",
  "Out of context",
  "Verified",
  "Disputed"
];

/* ---------- Notifications ---------- */

function notify(message) {
  const toast = $("toast");

  if (!toast) {
    console.log(message);
    return;
  }

  toast.textContent = message;
  toast.classList.add("show");

  clearTimeout(notify.timer);

  notify.timer = setTimeout(() => {
    toast.classList.remove("show");
  }, 3000);
}

/* ---------- Create additional controls ---------- */

function createInvestigationControls() {
  const sourceInput = $("url");

  if (sourceInput && ! $("source-tools")) {
    const tools = document.createElement("div");
    tools.id = "source-tools";
    tools.className = "source-tools";

    const domain = document.createElement("p");
    domain.id = "source-domain";
    domain.textContent = "Source domain: Not detected";

    const links = document.createElement("div");
    links.id = "source-check-links";
    links.className = "research-links";

    tools.append(domain, links);

    sourceInput.insertAdjacentElement("afterend", tools);

    sourceInput.addEventListener("input", updateSourceTools);
    sourceInput.addEventListener("change", updateSourceTools);
  }

  const anchor =
    $("notes") || $("context") || $("url");

  if (anchor && !$("verdict")) {
    const wrapper = document.createElement("div");
    wrapper.id = "verdict-wrapper";
    wrapper.className = "verdict-wrapper";

    const label = document.createElement("label");
    label.htmlFor = "verdict";
    label.textContent = "Investigation verdict / status";

    const select = document.createElement("select");
    select.id = "verdict";
    select.name = "verdict";

    VERDICTS.forEach((value) => {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = value;
      select.appendChild(option);
    });

    const hint = document.createElement("p");
    hint.className = "form-hint";
    hint.textContent =
      "Choose your assessment after examining the evidence. This is not an automatic verdict.";

    wrapper.append(label, select, hint);
    anchor.insertAdjacentElement("afterend", wrapper);

    select.addEventListener("change", () => {
      currentVerdict = select.value;
    });
  }
}

/* ---------- Source domain checker ---------- */

function getDomain(value) {
  try {
    let input = value.trim();

    if (!input) return null;

    if (!/^https?:\/\//i.test(input)) {
      input = "https://" + input;
    }

    const parsed = new URL(input);

    if (
      parsed.protocol !== "https:" &&
      parsed.protocol !== "http:"
    ) {
      return null;
    }

    return {
      hostname: parsed.hostname.replace(/^www\./, ""),
      url: parsed.origin
    };
  } catch {
    return null;
  }
}

function updateSourceTools() {
  const input = $("url");
  const domainLabel = $("source-domain");
  const links = $("source-check-links");

  if (!input || !domainLabel || !links) return;

  links.replaceChildren();

  const source = getDomain(input.value);

  if (!source) {
    domainLabel.textContent = "Source domain: Not detected";
    return;
  }

  domainLabel.textContent =
    "Source domain: " + source.hostname;

  const destinations = [
    {
      label: "Search this domain",
      url: "https://www.google.com/search?q=" +
        encodeURIComponent("site:" + source.hostname)
    },
    {
      label: "Check domain registration",
      url: "https://lookup.icann.org/en/lookup?name=" +
        encodeURIComponent(source.hostname)
    },
    {
      label: "Check archived pages",
      url: "https://web.archive.org/web/*/" +
        encodeURIComponent(source.url)
    }
  ];

  destinations.forEach((item) => {
    const link = document.createElement("a");
    link.href = item.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = item.label + " ↗";
    links.appendChild(link);
  });
}

/* ---------- Case information ---------- */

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
    verdict: $("verdict")?.value || currentVerdict,
    checks: getChecks(),
    researchQuery: latestQuery,
    researchResults: latestResearch,
    updatedAt: new Date().toISOString()
  };
}

/* ---------- Progress ---------- */

function updateProgress() {
  const boxes = Array.from(
    document.querySelectorAll(
      '#checklist input[type="checkbox"]'
    )
  );

  const total = boxes.length;
  const completed = boxes.filter(
    (box) => box.checked
  ).length;

  const percentage = total
    ? Math.round(completed / total * 100)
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
        ? "Review all findings before reaching a conclusion."
        : "Complete the remaining verification steps and document your evidence.";
  }

  if ($("check-message")) {
    $("check-message").textContent =
      `${total - completed} verification steps remaining.`;
  }
}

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
      data.claim ? data.verdict : "Not started";
  }
}

function resetChecks() {
  document.querySelectorAll(
    '#checklist input[type="checkbox"]'
  ).forEach((box) => {
    box.checked = false;
  });

  updateProgress();
  notify("Checklist reset.");
}

/* ---------- Search query preparation ---------- */

function makeSearchQuery(text) {
  const stopWords = new Set([
    "the", "a", "an", "is", "are", "was", "were",
    "of", "in", "on", "at", "to", "for", "and",
    "or", "but", "with", "by", "from", "that",
    "this", "it", "as", "has", "have", "had",
    "about", "what", "when", "where", "who",
    "how", "why", "do", "does", "did"
  ]);

  const words = text
    .replace(/https?:\/\/\S+/gi, " ")
    .replace(/["“”‘’]/g, " ")
    .replace(/[^\p{L}\p{N}\s'-]/gu, " ")
    .split(/\s+/)
    .filter(Boolean)
    .filter((word) =>
      !stopWords.has(word.toLowerCase())
    );

  return words.slice(0, 12).join(" ").slice(0, 180);
}

/* ---------- Search fallback links ---------- */

function addFallbackLinks(query) {
  const container = $("research-results");
  if (!container) return;

  const box = document.createElement("div");
  box.className = "research-fallback";

  const heading = document.createElement("h3");
  heading.textContent = "Continue your investigation";

  const description = document.createElement("p");
  description.textContent =
    "The automatic news search did not return usable results. Try these external searches using your query.";

  box.append(heading, description);

  const destinations = [
    {
      name: "Search Google News",
      url: "https://news.google.com/search?q=" +
        encodeURIComponent(query)
    },
    {
      name: "Search Google",
      url: "https://www.google.com/search?q=" +
        encodeURIComponent(query)
    },
    {
      name: "Search Google Fact Check Explorer",
      url: "https://toolbox.google.com/factcheck/explorer/search/" +
        encodeURIComponent(query)
    }
  ];

  destinations.forEach((item) => {
    const link = document.createElement("a");
    link.href = item.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = item.name + " ↗";
    box.appendChild(link);
  });

  container.appendChild(box);
}

/* ---------- Display news results ---------- */

function showResearchMessage(message, className) {
  const container = $("research-results");
  if (!container) return;

  container.replaceChildren();

  const box = document.createElement("div");
  box.className = className || "research-empty";
  box.textContent = message;

  container.appendChild(box);
}

function safeArticleUrl(value) {
  try {
    const parsed = new URL(value);

    if (
      parsed.protocol === "https:" ||
      parsed.protocol === "http:"
    ) {
      return parsed.href;
    }
  } catch {
    return null;
  }

  return null;
}

function displayArticles(articles) {
  const container = $("research-results");
  if (!container) return;

  container.replaceChildren();

  const warning = document.createElement("div");
  warning.className = "research-warning";
  warning.textContent =
    "These are related news reports, not proof of truth. Examine the original sources and compare their evidence independently.";

  container.appendChild(warning);

  articles.forEach((article, index) => {
    const card = document.createElement("article");
    card.className = "research-result";

    const heading = document.createElement("h3");
    heading.textContent =
      article.title || "Untitled article";

    const metadata = document.createElement("p");
    metadata.className = "research-meta";

    metadata.textContent = [
      article.domain,
      article.language,
      article.sourcecountry,
      article.seendate
    ].filter(Boolean).join(" • ");

    const link = document.createElement("a");
    const safeUrl = safeArticleUrl(article.url);

    if (safeUrl) {
      link.href = safeUrl;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = "Read original article ↗";
    } else {
      link.textContent = "Article link unavailable";
    }

    const number = document.createElement("p");
    number.className = "research-meta";
    number.textContent = `Result ${index + 1}`;

    card.append(heading, metadata, link, number);
    container.appendChild(card);
  });
}

/* ---------- GDELT online news search ---------- */

async function searchNews() {
  const rawText =
    $("research-query")?.value.trim() ||
    $("claim")?.value.trim() ||
    "";

  const status = $("research-status");

  if (!rawText) {
    notify("Enter a claim or headline first.");
    return;
  }

  const query = makeSearchQuery(rawText);

  if (query.length < 3) {
    notify("Enter more useful search keywords.");
    return;
  }

  latestQuery = query;
  latestResearch = [];

  if (currentController) {
    currentController.abort();
  }

  currentController = new AbortController();

  const timeout = setTimeout(() => {
    currentController?.abort();
  }, 15000);

  if (status) {
    status.textContent = "Searching news sources...";
  }

  showResearchMessage(
    "Searching monitored news sources...",
    "research-loading"
  );

  const params = new URLSearchParams({
    query,
    mode: "ArtList",
    format: "json",
    maxrecords: "10",
    timespan: "3m",
    sort: "DateDesc"
  });

  const endpoint =
    "https://api.gdeltproject.org/api/v2/doc/doc?" +
    params.toString();

  try {
    const response = await fetch(endpoint, {
      signal: currentController.signal
    });

    if (response.status === 429) {
      throw new Error(
        "RATE_LIMIT: The news service is receiving too many requests."
      );
    }

    if (!response.ok) {
      throw new Error(
        `HTTP_ERROR: The news service returned status ${response.status}.`
      );
    }

    const text = await response.text();

    let data;

    try {
      data = JSON.parse(text);
    } catch {
      throw new Error(
        "RESPONSE_ERROR: The news service returned invalid data."
      );
    }

    const articles = Array.isArray(data.articles)
      ? data.articles
      : [];

    latestResearch = articles.slice(0, 10).map(
      (article) => ({
        title: article.title || "",
        url: article.url || "",
        domain: article.domain || "",
        language: article.language || "",
        sourcecountry: article.sourcecountry || "",
        seendate: article.seendate || ""
      })
    );

    if (latestResearch.length) {
      displayArticles(latestResearch);

      if (status) {
        status.textContent =
          `${latestResearch.length} articles found. Review each source independently.`;
      }
    } else {
      showResearchMessage(
        "GDELT returned no matching articles. Try the alternative searches below."
      );

      addFallbackLinks(query);

      if (status) {
        status.textContent =
          "No matching articles found. Alternative searches are available.";
      }
    }

  } catch (error) {
    if (error.name === "AbortError") {
      showResearchMessage(
        "The news search timed out or was cancelled. Use the alternative searches below."
      );

      if (status) {
        status.textContent = "Search timed out or was cancelled.";
      }
    } else {
      console.error("GDELT search error:", error);

      let reason = "Network or service error.";

      if (error.message.startsWith("RATE_LIMIT:")) {
        reason = "The service is rate-limiting requests.";
      } else if (error.message.startsWith("HTTP_ERROR:")) {
        reason = error.message.replace("HTTP_ERROR: ", "");
      } else if (error.message.startsWith("RESPONSE_ERROR:")) {
        reason = "The service returned an unexpected response.";
      } else if (error instanceof TypeError) {
        reason = "A network or browser connection error occurred.";
      }

      showResearchMessage(
        reason + " Use the alternative searches below."
      );

      addFallbackLinks(query);

      if (status) {
        status.textContent = "GDELT search unavailable: " + reason;
      }
    }
  } finally {
    clearTimeout(timeout);
    currentController = null;
  }
}

/* ---------- Saved reports ---------- */

function getReports() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    const reports = saved ? JSON.parse(saved) : [];
    return Array.isArray(reports) ? reports : [];
  } catch {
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
  return window.crypto?.randomUUID
    ? window.crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function saveReport() {
  const data = getCase();

  if (!data.claim) {
    notify("Enter a claim before saving.");
    return;
  }

  const reports = getReports();

  reports.unshift({
    ...data,
    id: createId(),
    savedAt: new Date().toISOString()
  });

  try {
    storeReports(reports.slice(0, MAX_REPORTS));
    renderSavedReports();
    notify("Investigation report saved.");
  } catch (error) {
    notify("Could not save the report. Storage may be full.");
  }
}

function renderSavedReports() {
  const container = $("saved-list");
  if (!container) return;

  const reports = getReports();

  if ($("saved-count")) {
    $("saved-count").textContent = String(reports.length);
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
    title.textContent = report.claim || "Untitled investigation";

    const date = document.createElement("p");
    date.textContent = report.savedAt
      ? new Date(report.savedAt).toLocaleString()
      : "Date unavailable";

    const verdict = document.createElement("p");
    verdict.textContent =
      "Status: " + (report.verdict || "Unverified");

    const open = document.createElement("button");
    open.type = "button";
    open.textContent = "Open report";
    open.addEventListener("click", () => loadReport(report.id));

    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = "Delete";
    remove.addEventListener("click", () => deleteReport(report.id));

    card.append(title, date, verdict, open, remove);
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

  const checks = report.checks || [];

  document.querySelectorAll(
    '#checklist input[type="checkbox"]'
  ).forEach((box, index) => {
    box.checked = Boolean(checks[index]?.checked);
  });

  currentVerdict = VERDICTS.includes(report.verdict)
    ? report.verdict
    : "Unverified";

  if ($("verdict")) {
    $("verdict").value = currentVerdict;
  }

  latestQuery = report.researchQuery || "";
  latestResearch = report.researchResults || [];

  if ($("research-query")) {
    $("research-query").value = latestQuery;
  }

  if (latestResearch.length) {
    displayArticles(latestResearch);
  } else {
    showResearchMessage("No saved research results in this report.");
  }

  updateSourceTools();
  updateProgress();
  updateSummary();

  notify("Report loaded.");
  $("workspace")?.scrollIntoView({ behavior: "smooth" });
}

function deleteReport(id) {
  storeReports(
    getReports().filter((report) => report.id !== id)
  );

  renderSavedReports();
  notify("Report deleted.");
}

/* ---------- Export report ---------- */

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

SOURCE LINK
${report.url || "Not provided"}

DATE
${report.date || "Not provided"}

CONTEXT
${report.context || "Not provided"}

INVESTIGATOR NOTES
${report.notes || "No notes added"}

INVESTIGATOR'S VERDICT / STATUS
${report.verdict || "Unverified"}

VERIFICATION CHECKLIST
${checks || "No checklist data"}

ONLINE RESEARCH QUERY
${report.researchQuery || "No search performed"}

RELATED NEWS ARTICLES
${articles || "No articles saved"}

IMPORTANT
This report is an investigation workspace.
Related news coverage is not proof that a claim is true or false.
The investigator must independently examine sources and evidence.

Generated by Verify Ethiopia.
  `.trim();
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

  setTimeout(() => URL.revokeObjectURL(url), 1000);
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

/* ---------- Initialize ---------- */

document.addEventListener("DOMContentLoaded", () => {
  createInvestigationControls();

  $("case-form")?.addEventListener("submit", (event) => {
    event.preventDefault();
  });

  document.querySelectorAll(
    '#checklist input[type="checkbox"]'
  ).forEach((box) => {
    box.addEventListener("change", updateProgress);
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

  $("verdict")?.addEventListener("change", updateSummary);

  $("reset-checks")?.addEventListener("click", resetChecks);
  $("save-report")?.addEventListener("click", saveReport);
  $("export-report")?.addEventListener("click", exportReport);
  $("search-news")?.addEventListener("click", searchNews);

  $("research-query")?.addEventListener("keydown", (event) => {
    if (
      event.key === "Enter" &&
      (event.ctrlKey || event.metaKey)
    ) {
      event.preventDefault();
      searchNews();
    }
  });

  updateSourceTools();
  updateProgress();
  updateSummary();
  renderSavedReports();

  console.log("Verify Ethiopia investigation workspace ready.");
});
