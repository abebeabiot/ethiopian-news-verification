"use strict";

/* =====================================================
   VERIFY ETHIOPIA — Investigation Workspace (build 2.0)
   Works with index.html and style.css from the same build.
===================================================== */

const BUILD = "2.0";
const STORAGE_KEY = "verifyEthiopiaReports_v1"; // unchanged, so old saved reports still open
const MAX_REPORTS = 30;

/* Optional: if the browser blocks GDELT directly, deploy the free proxy in
   gdelt-proxy-worker.js (Cloudflare Workers) and paste its address here, e.g.
   "https://verify-gdelt.yourname.workers.dev". Leave "" to call GDELT directly. */
const SEARCH_PROXY = "";

const GDELT_URL = "https://api.gdeltproject.org/api/v2/doc/doc";
const WIKI_URL = "https://en.wikipedia.org/w/api.php";
const SEARCH_TIMEOUT_MS = 40000;
const GDELT_PAUSE_MS = 5500; // GDELT allows roughly one request every 5 seconds

const VERDICTS = ["Unverified", "Misleading", "Out of context", "Verified", "Disputed"];

const EVIDENCE_FIELDS = [
  { key: "supporting",    id: "ev-supporting",    label: "Supporting evidence" },
  { key: "contradicting", id: "ev-contradicting", label: "Contradicting evidence" },
  { key: "originals",     id: "ev-originals",     label: "Original sources found" },
  { key: "missing",       id: "ev-missing",       label: "Missing evidence" },
  { key: "background",    id: "ev-background",    label: "Context and background" },
  { key: "crosscheck",    id: "ev-crosscheck",    label: "Cross-checking results" }
];

const $ = (id) => document.getElementById(id);

let latestResearch = [];    // related news articles (related coverage, NOT verification)
let latestBackground = [];  // encyclopedia background entries
let latestQuery = "";
let currentController = null;

/* ---------- Small helpers ---------- */

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function extLink(href, text) {
  const a = el("a", "", text);
  a.href = href;
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  return a;
}

function safeUrl(value) {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.href : null;
  } catch {
    return null;
  }
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function notify(message) {
  const toast = $("toast");
  if (!toast) { console.log(message); return; }
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(notify.timer);
  notify.timer = setTimeout(() => toast.classList.remove("show"), 3200);
}

/* ---------- Source investigation ---------- */

function getDomain(value) {
  try {
    let input = (value || "").trim();
    if (!input) return null;
    if (!/^https?:\/\//i.test(input)) input = "https://" + input;
    const parsed = new URL(input);
    if (!/^https?:$/.test(parsed.protocol)) return null;
    if (!parsed.hostname.includes(".")) return null;
    return { hostname: parsed.hostname.replace(/^www\./, ""), origin: parsed.origin, href: parsed.href };
  } catch {
    return null;
  }
}

function updateSourceTools() {
  const input = $("url");
  const label = $("source-domain");
  const links = $("source-check-links");
  if (!input || !label || !links) return;

  links.replaceChildren();
  const source = getDomain(input.value);

  if (!source) {
    label.textContent = "Source domain: Not detected";
    return;
  }

  label.textContent = "Source domain: " + source.hostname;
  const enc = encodeURIComponent;

  [
    ["Search pages from this domain",
      "https://www.google.com/search?q=" + enc("site:" + source.hostname)],
    ["Search for fact-checks or criticism of this source",
      "https://www.google.com/search?q=" + enc('"' + source.hostname + '" fact check OR misinformation OR credibility')],
    ["Look up domain registration (ICANN)",
      "https://lookup.icann.org/en/lookup?name=" + enc(source.hostname)],
    ["Check archived copies (Wayback Machine)",
      "https://web.archive.org/web/*/" + source.href]
  ].forEach(([text, href]) => links.appendChild(extLink(href, text + " ↗")));
}

/* ---------- Case data ---------- */

function checkboxes() {
  return Array.from(document.querySelectorAll('#checklist input[type="checkbox"]'));
}

function getChecks() {
  return checkboxes().map((box) => ({
    label: box.value || "Verification step",
    checked: box.checked
  }));
}

function getEvidence() {
  const evidence = {};
  EVIDENCE_FIELDS.forEach((f) => { evidence[f.key] = $(f.id)?.value.trim() || ""; });
  return evidence;
}

function getCase() {
  return {
    claim: $("claim")?.value.trim() || "",
    source: $("source")?.value.trim() || "",
    date: $("date")?.value || "",
    url: $("url")?.value.trim() || "",
    context: $("context")?.value || "",
    notes: $("notes")?.value.trim() || "",
    evidence: getEvidence(),
    verdict: $("verdict")?.value || "Unverified",
    verdictReason: $("verdict-reason")?.value.trim() || "",
    checks: getChecks(),
    researchQuery: latestQuery,
    researchResults: latestResearch,
    backgroundResults: latestBackground,
    updatedAt: new Date().toISOString()
  };
}

/* ---------- Progress and summary ---------- */

function updateProgress() {
  const boxes = checkboxes();
  const total = boxes.length;
  const done = boxes.filter((b) => b.checked).length;
  const pct = total ? Math.round((done / total) * 100) : 0;

  if ($("check-total")) $("check-total").textContent = `${done} / ${total}`;
  if ($("progress-label")) $("progress-label").textContent = `${pct}%`;
  if ($("progress-bar")) $("progress-bar").style.width = `${pct}%`;
  if ($("progress-track")) $("progress-track").setAttribute("aria-valuenow", String(pct));

  if ($("summary-progress")) {
    $("summary-progress").textContent =
      `Verification progress: ${pct}% (${done} of ${total} checks completed)`;
  }

  const next = boxes.find((b) => !b.checked);
  const nextLabel = next?.closest("label");

  if ($("next-title")) {
    $("next-title").textContent = next
      ? "Next: " + (nextLabel?.querySelector("strong")?.textContent || "continue checking")
      : "Checklist completed";
  }

  if ($("next-description")) {
    $("next-description").textContent = next
      ? nextLabel?.querySelector("small")?.textContent || ""
      : "Review all findings before reaching a conclusion.";
  }

  if ($("check-message")) {
    const left = total - done;
    $("check-message").textContent =
      done === 0 ? "No checks completed yet."
      : left === 0 ? "All checks completed."
      : `${done} completed, ${left} remaining.`;
  }
}

function updateSummary() {
  const data = getCase();

  if ($("summary-claim")) $("summary-claim").textContent = data.claim || "No claim entered yet";
  if ($("summary-source")) $("summary-source").textContent = data.source || "Not provided";
  if ($("summary-date")) $("summary-date").textContent = data.date || "Not provided";

  if ($("summary-status")) {
    $("summary-status").textContent = data.claim ? data.verdict : "Not assessed";
  }

  if ($("summary-research")) {
    const n = latestResearch.length;
    $("summary-research").textContent = n
      ? `Research: ${n} related ${n === 1 ? "article" : "articles"} recorded (related coverage, not proof).`
      : "Research: no related articles recorded.";
  }

  if ($("summary-evidence")) {
    const filled = EVIDENCE_FIELDS.filter((f) => data.evidence[f.key]).length;
    $("summary-evidence").textContent =
      `Evidence log: ${filled} of ${EVIDENCE_FIELDS.length} sections completed.`;
  }
}

function resetChecks() {
  checkboxes().forEach((box) => { box.checked = false; });
  updateProgress();
  updateSummary();
  notify("Checklist reset.");
}

/* ---------- Search preparation ---------- */

const STOP_WORDS = new Set([
  "the", "and", "for", "are", "was", "were", "with", "from", "that", "this",
  "has", "have", "had", "about", "what", "when", "where", "who", "how", "why",
  "does", "did", "but", "not", "its", "into", "than", "then", "they", "their"
]);

function makeSearchQuery(text) {
  const words = (text || "")
    .replace(/https?:\/\/\S+/gi, " ")
    .replace(/["“”‘’]/g, " ")
    .replace(/[^\p{L}\p{N}\s-]/gu, " ")
    .split(/\s+/)
    .filter(Boolean)
    .filter((w) => w.length >= 3)             // GDELT rejects very short terms
    .filter((w) => !STOP_WORDS.has(w.toLowerCase()));

  return words.slice(0, 8).join(" ").slice(0, 160);
}

function shortenQuery(query) {
  const words = query.split(" ");
  if (words.length <= 3) return query;
  // keep the 3 longest words, in their original order
  const keep = new Set(
    [...words].sort((a, b) => b.length - a.length).slice(0, 3)
  );
  return words.filter((w) => keep.has(w)).slice(0, 3).join(" ");
}

/* ---------- Search links (always available, no API needed) ---------- */

function renderSearchLinks(text) {
  const box = $("search-links");
  if (!box) return;
  box.replaceChildren();

  const q = (text || "").replace(/\s+/g, " ").trim().slice(0, 200);
  if (!q) {
    box.appendChild(el("p", "form-hint", "These links are prepared for your claim when you search."));
    return;
  }

  const enc = encodeURIComponent;
  const google = (extra) => "https://www.google.com/search?q=" + enc(q + (extra || ""));

  [
    ["Google News", "https://news.google.com/search?q=" + enc(q)],
    ["Google Search", google("")],
    ["Google Fact Check Explorer", "https://toolbox.google.com/factcheck/explorer/search/" + enc(q)],
    ["Africa Check (via Google)", google(" site:africacheck.org")],
    ["AFP Fact Check (via Google)", google(" site:factcheck.afp.com")],
    ["Ethiopia Check (via Google)", google(' "Ethiopia Check"')]
  ].forEach(([name, href]) => box.appendChild(extLink(href, name + " ↗")));
}

/* ---------- Rendering research results ---------- */

function showResearchMessage(message, className) {
  const container = $("research-results");
  if (!container) return;
  container.replaceChildren(el("div", className || "research-empty", message));
}

function formatSeenDate(value) {
  const m = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})/.exec(value || "");
  return m ? `${m[1]}-${m[2]}-${m[3]} ${m[4]}:${m[5]} UTC` : value || "";
}

function addToCrosscheck(article) {
  const field = $("ev-crosscheck");
  if (!field) return;
  const line = `• ${article.title || "Untitled"} — ${article.domain || "unknown source"} (${article.url})`;
  field.value = field.value.trim() ? field.value.trim() + "\n" + line : line;
  updateSummary();
  notify("Added to cross-check notes. Remember: this is related coverage, not verification.");
}

function displayArticles(articles) {
  const container = $("research-results");
  if (!container) return;
  container.replaceChildren();

  container.appendChild(el(
    "div", "research-warning",
    "These are related news reports, not proof of truth. Examine the original sources and compare their evidence independently."
  ));

  articles.forEach((article, index) => {
    const card = el("article", "research-result");
    card.appendChild(el("h3", "", article.title || "Untitled article"));

    const meta = [article.domain, article.language, article.sourcecountry, formatSeenDate(article.seendate)]
      .filter(Boolean).join(" • ");
    if (meta) card.appendChild(el("p", "research-meta", meta));

    const actions = el("div", "result-actions");
    const href = safeUrl(article.url);

    if (href) actions.appendChild(extLink(href, "Read original article ↗"));
    else actions.appendChild(el("span", "research-meta", "Article link unavailable"));

    if (href) {
      const add = el("button", "", "Add to cross-check notes");
      add.type = "button";
      add.addEventListener("click", () => addToCrosscheck({ ...article, url: href }));
      actions.appendChild(add);
    }

    card.append(actions, el("p", "research-meta", `Result ${index + 1}`));
    container.appendChild(card);
  });
}

function displayBackground(items) {
  const container = $("background-results");
  if (!container) return;
  container.replaceChildren();
  if (!items.length) return;

  container.appendChild(el("h3", "research-group-title", "Background reading (encyclopedia, not news)"));

  items.forEach((item) => {
    const card = el("article", "research-result");
    card.appendChild(el("h3", "", item.title));
    if (item.snippet) card.appendChild(el("p", "", item.snippet));
    const href = safeUrl(item.url);
    const actions = el("div", "result-actions");
    if (href) actions.appendChild(extLink(href, "Open on Wikipedia ↗"));
    card.appendChild(actions);
    container.appendChild(card);
  });
}

/* ---------- Search services ---------- */

async function requestGdelt(query, signal) {
  const params = new URLSearchParams({
    query, mode: "ArtList", format: "json",
    maxrecords: "10", timespan: "3months", sort: "DateDesc"
  });
  const endpoint = (SEARCH_PROXY || GDELT_URL) + "?" + params.toString();

  for (let attempt = 0; attempt < 2; attempt++) {
    const response = await fetch(endpoint, { signal });

    if (response.status === 429) {
      if (attempt === 0) { await wait(GDELT_PAUSE_MS); continue; }
      throw new Error("RATE_LIMIT");
    }
    if (!response.ok) throw new Error("HTTP_ERROR:" + response.status);

    const text = await response.text();
    if (!text.trim()) return [];

    let data;
    try {
      data = JSON.parse(text);
    } catch {
      // GDELT replies with plain text for rejected queries.
      throw new Error("BAD_QUERY:" + text.slice(0, 140));
    }
    return Array.isArray(data.articles) ? data.articles : [];
  }
  throw new Error("RATE_LIMIT");
}

async function searchGdelt(query, signal, onStatus) {
  const attempts = [query];
  const short = shortenQuery(query);
  if (short !== query) attempts.push(short);

  let lastError = null;

  for (let i = 0; i < attempts.length; i++) {
    if (i > 0) {
      onStatus?.("Trying broader keywords...");
      await wait(GDELT_PAUSE_MS);
    }
    try {
      const articles = await requestGdelt(attempts[i], signal);
      if (articles.length) return { articles, usedQuery: attempts[i] };
      lastError = null;
    } catch (error) {
      if (error.name === "AbortError") throw error;
      lastError = error;
      // A network/CORS failure will not improve with different keywords.
      if (error?.name === "TypeError") throw error;
    }
  }

  if (lastError) throw lastError;
  return { articles: [], usedQuery: attempts[attempts.length - 1] };
}

async function searchWikipedia(query, signal) {
  const params = new URLSearchParams({
    action: "query", list: "search", srsearch: query,
    srlimit: "3", format: "json", origin: "*"
  });
  const response = await fetch(WIKI_URL + "?" + params.toString(), { signal });
  if (!response.ok) throw new Error("HTTP_ERROR:" + response.status);
  const data = await response.json();
  const rows = data?.query?.search || [];

  return rows.map((row) => ({
    title: row.title,
    snippet: new DOMParser().parseFromString(row.snippet || "", "text/html").body.textContent || "",
    url: "https://en.wikipedia.org/wiki/" + encodeURIComponent(String(row.title).replace(/ /g, "_"))
  }));
}

function describeError(error) {
  const msg = String(error?.message || "");
  if (error?.name === "AbortError") return "The search timed out or was cancelled.";
  if (msg === "RATE_LIMIT") return "The news service is limiting requests. Wait about 10 seconds and try again.";
  if (msg.startsWith("HTTP_ERROR:")) return `The news service returned status ${msg.split(":")[1]}.`;
  if (msg.startsWith("BAD_QUERY:")) return "The news service could not use these keywords. Try fewer, more specific words.";
  if (error?.name === "TypeError") return "The browser could not reach the news service (network problem or the service blocks browser requests).";
  return "An unexpected error occurred.";
}

async function searchNews() {
  const rawText = $("research-query")?.value.trim() || $("claim")?.value.trim() || "";
  const status = $("research-status");
  const button = $("search-news");

  if (!rawText) { notify("Enter a claim or headline first."); return; }

  const query = makeSearchQuery(rawText);
  if (query.length < 3) { notify("Enter more useful search keywords."); return; }

  latestQuery = query;
  latestResearch = [];
  latestBackground = [];

  // Search links never depend on any API, so they appear immediately.
  renderSearchLinks(rawText);
  displayBackground([]);

  if (currentController) currentController.abort();
  const controller = new AbortController();
  currentController = controller;
  const timeout = setTimeout(() => controller.abort(), SEARCH_TIMEOUT_MS);

  if (button) button.disabled = true;
  if (status) status.textContent = "Searching news sources...";
  showResearchMessage("Searching monitored news sources...", "research-loading");

  const setStatus = (text) => { if (status) status.textContent = text; };

  try {
    const [news, wiki] = await Promise.allSettled([
      searchGdelt(query, controller.signal, setStatus),
      searchWikipedia(query, controller.signal)
    ]);

    if (controller.signal.aborted && news.status === "rejected" && wiki.status === "rejected") {
      throw news.reason;
    }

    if (wiki.status === "fulfilled") {
      latestBackground = wiki.value;
      displayBackground(latestBackground);
    }

    if (news.status === "fulfilled" && news.value.articles.length) {
      const seen = new Set();
      latestResearch = news.value.articles
        .map((a) => ({
          title: a.title || "",
          url: a.url || "",
          domain: a.domain || "",
          language: a.language || "",
          sourcecountry: a.sourcecountry || "",
          seendate: a.seendate || ""
        }))
        .filter((a) => a.url && !seen.has(a.url) && seen.add(a.url))
        .slice(0, 10);

      displayArticles(latestResearch);
      setStatus(`${latestResearch.length} related articles found. Review each source independently.`);
    } else if (news.status === "fulfilled") {
      showResearchMessage("No matching news articles were found. Try different keywords, or use the search links below.");
      setStatus("No matching articles found. Use the search links below.");
    } else {
      const reason = describeError(news.reason);
      console.error("News search error:", news.reason);
      showResearchMessage(reason + " Use the search links below to continue your investigation.");
      setStatus("News search unavailable: " + reason);
    }
  } catch (error) {
    console.error("Search error:", error);
    const reason = describeError(error);
    showResearchMessage(reason + " Use the search links below to continue your investigation.");
    setStatus("News search unavailable: " + reason);
  } finally {
    clearTimeout(timeout);
    if (currentController === controller) currentController = null;
    if (button) button.disabled = false;
    updateSummary();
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
  localStorage.setItem(STORAGE_KEY, JSON.stringify(reports));
}

function createId() {
  return window.crypto?.randomUUID
    ? window.crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function saveReport() {
  const data = getCase();
  if (!data.claim) { notify("Enter a claim before saving."); return; }

  try {
    const reports = getReports();
    reports.unshift({ ...data, id: createId(), savedAt: new Date().toISOString() });
    storeReports(reports.slice(0, MAX_REPORTS));
    renderSavedReports();
    notify("Investigation report saved.");
  } catch {
    notify("Could not save the report. Browser storage may be full or disabled.");
  }
}

function renderSavedReports() {
  const container = $("saved-list");
  if (!container) return;

  const reports = getReports();

  if ($("saved-count")) {