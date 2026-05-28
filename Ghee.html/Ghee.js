let articles = [];

const byId = (id) => document.getElementById(id);

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "\"": "&quot;",
    "'": "&#039;"
  })[char]);
}

async function loadArticles() {
  const response = await fetch("/api/articles");
  const data = await response.json();
  articles = data.articles || [];
  renderArticleList();
}

function renderArticleList() {
  byId("article-list").innerHTML = articles.map((article) => `
    <article class="mini-article" data-open-article="${escapeHtml(article.id)}">
      <span class="badge">${escapeHtml(article.category)}</span>
      <h3>${escapeHtml(article.title)}</h3>
      <p>${escapeHtml(article.summary)}</p>
    </article>
  `).join("");
}

function openArticle(id) {
  const article = articles.find((item) => item.id === id) || articles[0];
  if (!article) return;
  const detail = byId("article-detail");
  detail.innerHTML = `
    <button class="btn" id="close-detail" style="float:right">Close</button>
    <span class="badge">${escapeHtml(article.category)}</span>
    <h2 style="font-size:34px">${escapeHtml(article.title)}</h2>
    <p style="color:var(--muted);line-height:1.7">${escapeHtml(article.summary)}</p>
    <p style="line-height:1.8">${escapeHtml(article.body)}</p>
  `;
  detail.classList.add("open");
  byId("close-detail").addEventListener("click", () => detail.classList.remove("open"));
}

document.addEventListener("click", (event) => {
  const scrollTarget = event.target.closest("[data-scroll]");
  if (scrollTarget) {
    document.querySelector(scrollTarget.dataset.scroll)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  const articleTarget = event.target.closest("[data-open-article]");
  if (articleTarget) openArticle(articleTarget.dataset.openArticle);
});

byId("ask-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  byId("ai-answer").textContent = "Thinking with the AI desk...";
  byId("ai-sources").textContent = "";
  const response = await fetch("/api/ask", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ question: byId("question").value })
  });
  const data = await response.json();
  byId("ai-answer").textContent = data.answer || data.error || "No answer returned.";
  byId("ai-sources").textContent = data.sources?.length ? `Sources: ${data.sources.join(" / ")}` : "";
});

byId("article-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  byId("upload-status").textContent = "Uploading...";
  const response = await fetch("/api/articles", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      title: byId("article-title").value,
      category: byId("article-category").value,
      summary: byId("article-summary").value,
      body: byId("article-body").value
    })
  });
  const data = await response.json();
  if (!data.ok) {
    byId("upload-status").textContent = data.error || "Upload failed.";
    return;
  }
  byId("upload-status").textContent = "Article uploaded to the local backend.";
  event.target.reset();
  await loadArticles();
});

loadArticles();