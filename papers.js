const PUBLICATIONS_API = "https://twbu-editorial-api.the-why-behind-us-000.workers.dev/api/publications";
const papersGrid = document.getElementById("papers-grid");
const paperSearch = document.getElementById("paper-search");
const paperFilters = document.getElementById("paper-filters");
const noPapers = document.getElementById("no-papers");
let papers = [];
let activePaperFilter = "All";

function formatDate(value) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString("en-IN", { month: "long", year: "numeric" });
}
function createPaperCard(paper) {
  const card = document.createElement("a");
  card.className = "paper-card";
  card.href = "paper.html?slug=" + encodeURIComponent(paper.slug);
  const top = document.createElement("div");
  top.className = "paper-card-top";
  const label = document.createElement("span");
  label.className = "paper-label";
  label.textContent = "CASE " + String(paper.caseNumber || 1).padStart(3, "0");
  const readTime = document.createElement("span");
  readTime.className = "paper-read-time";
  readTime.textContent = Math.max(1, Math.ceil((paper.wordCount || 0) / 200)) + " min read";
  top.append(label, readTime);
  const title = document.createElement("h3");
  title.textContent = paper.title;
  const description = document.createElement("p");
  description.className = "paper-description";
  description.textContent = paper.deck || "";
  const topics = document.createElement("div");
  topics.className = "paper-topics";
  (Array.isArray(paper.themes) ? paper.themes : []).forEach(theme => {
    const chip = document.createElement("span");
    chip.textContent = theme;
    topics.appendChild(chip);
  });
  const bottom = document.createElement("div");
  bottom.className = "paper-card-bottom";
  const meta = document.createElement("span");
  meta.textContent = [paper.category || "Publication", formatDate(paper.publishedAt)].filter(Boolean).join(" · ");
  const read = document.createElement("span");
  read.className = "read-link";
  read.textContent = "Read paper ↗";
  bottom.append(meta, read);
  card.append(top, title, description, topics, bottom);
  return card;
}
function renderPapers() {
  if (!papersGrid) return;
  const query = (paperSearch?.value || "").trim().toLowerCase();
  const filtered = papers.filter(paper => {
    const matchesCategory = activePaperFilter === "All" || paper.category === activePaperFilter;
    const searchable = [paper.title, paper.category, paper.deck, ...(Array.isArray(paper.themes) ? paper.themes : [])].join(" ").toLowerCase();
    return matchesCategory && searchable.includes(query);
  });
  papersGrid.replaceChildren(...filtered.map(createPaperCard));
  if (noPapers) noPapers.hidden = filtered.length > 0;
}
async function loadPapers() {
  if (!papersGrid) return;
  try {
    const response = await fetch(PUBLICATIONS_API, { credentials: "omit" });
    if (!response.ok) throw new Error("Could not load publications");
    const data = await response.json();
    papers = Array.isArray(data.publications) ? data.publications : [];
    renderPapers();
  } catch {
    papersGrid.innerHTML = '<p class="no-papers">The papers could not be loaded right now. Please try again shortly.</p>';
  }
}
paperSearch?.addEventListener("input", renderPapers);
paperFilters?.addEventListener("click", event => {
  const button = event.target.closest("[data-filter]");
  if (!button) return;
  activePaperFilter = button.dataset.filter;
  paperFilters.querySelectorAll(".filter-button").forEach(item => {
    const selected = item === button;
    item.classList.toggle("active", selected);
    item.setAttribute("aria-pressed", String(selected));
  });
  renderPapers();
});
loadPapers();
