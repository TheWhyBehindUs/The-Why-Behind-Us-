const API = "https://twbu-editorial-api.the-why-behind-us-000.workers.dev/api/publications/";
const header = document.getElementById("paper-header");
const body = document.getElementById("paper-body");
function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
}
function inlineMarkdown(value) {
  let safe = escapeHTML(value);
  safe = safe.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
  safe = safe.replace(/(^|[^*])\*(?!\s)(.+?)(?<!\s)\*/g, "$1<em>$2</em>");
  return safe;
}
function renderMarkdown(markdown) {
  const lines = String(markdown || "").replace(/\r/g, "").split("\n");
  const output = [];
  let paragraph = [];
  let inQuote = false;
  const flush = () => {
    if (paragraph.length) output.push("<p>" + inlineMarkdown(paragraph.join(" ")) + "</p>");
    paragraph = [];
  };
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) { flush(); inQuote = false; continue; }
    if (/^\*\*CASE STATUS:\s*SOLVED\*\*$/i.test(trimmed)) {
      flush(); output.push('<div class="case-status">CASE STATUS: SOLVED</div>'); continue;
    }
    if (trimmed.startsWith("## ")) { flush(); output.push("<h2>"+inlineMarkdown(trimmed.slice(3))+"</h2>"); continue; }
    if (trimmed.startsWith("> ")) { flush(); output.push("<blockquote>"+inlineMarkdown(trimmed.slice(2))+"</blockquote>"); continue; }
    if (/^\[← Explore more papers\]$/.test(trimmed)) {
      flush(); output.push('<p><a href="index.html#papers">← Explore more papers</a></p>'); continue;
    }
    paragraph.push(trimmed);
  }
  flush();
  return output.join("\n");
}
function showError(message) {
  header.innerHTML = '<p class="paper-kicker">THE PAPERS</p><h1 class="paper-title">Publication unavailable</h1>';
  body.innerHTML = '<p class="paper-error">'+escapeHTML(message)+'</p><p><a href="index.html#papers">← Return to The Papers</a></p>';
}
async function loadPublication() {
  const slug = new URLSearchParams(window.location.search).get("slug");
  if (!slug || !/^[a-z0-9-]+$/i.test(slug)) { showError("This publication link is not valid."); return; }
  try {
    const response = await fetch(API + encodeURIComponent(slug), {credentials:"omit"});
    if (!response.ok) throw new Error(response.status === 404 ? "This publication may have been unpublished or removed." : "Please try again later.");
    const data = await response.json();
    const paper = data.publication;
    document.title = paper.title + " | THE WHY BEHIND US";
    header.innerHTML = '<p class="paper-kicker">THE PAPERS</p><h1 class="paper-title">'+escapeHTML(paper.title)+'</h1><p class="paper-deck">'+escapeHTML(paper.deck || "")+'</p><div class="paper-meta"><span>'+escapeHTML(paper.category || "Publication")+'</span><span>·</span><span>'+escapeHTML(paper.publishedAt ? new Date(paper.publishedAt).toLocaleDateString("en-IN",{month:"long",year:"numeric"}) : "")+'</span></div>';
    body.innerHTML = renderMarkdown(paper.body);
  } catch (error) { showError(error.message || "The publication could not be loaded."); }
}
loadPublication();
