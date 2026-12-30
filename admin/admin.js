const views = {
  library: document.getElementById("library-view"),
  editor: document.getElementById("editor-view")
};
const crumb = document.getElementById("crumb");

function showView(name) {
  Object.entries(views).forEach(([key, element]) => {
    element.classList.toggle("hidden", key !== name);
  });
  document.querySelectorAll("[data-view]").forEach(button => {
    button.classList.toggle("active", button.dataset.view === name);
  });
  crumb.textContent = name === "editor" ? "New publication" : "Publications";
  window.scrollTo({ top: 0, behavior: "smooth" });
}

document.querySelectorAll("[data-view]").forEach(button => {
  button.addEventListener("click", () => showView(button.dataset.view));
});
document.querySelectorAll("[data-open-editor]").forEach(button => {
  button.addEventListener("click", () => showView("editor"));
});

const body = document.getElementById("body");
const count = document.getElementById("word-count");
body.addEventListener("input", () => {
  const words = body.value.trim() ? body.value.trim().split(/\s+/).length : 0;
  count.textContent = words + (words === 1 ? " word" : " words");
});
