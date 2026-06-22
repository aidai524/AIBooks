(function () {
  const chapters = window.BOOK_DATA || [];
  const state = {
    current: Number(localStorage.getItem("agentBook.current") || 0),
    font: Number(localStorage.getItem("agentBook.font") || 1),
    theme: localStorage.getItem("agentBook.theme") || "light",
    query: "",
  };

  const els = {
    toc: document.getElementById("toc"),
    content: document.getElementById("content"),
    outline: document.getElementById("outlineList"),
    part: document.getElementById("chapterPart"),
    count: document.getElementById("chapterCount"),
    eyebrow: document.getElementById("chapterEyebrow"),
    time: document.getElementById("readingTime"),
    progress: document.getElementById("progress"),
    search: document.getElementById("searchInput"),
    prev: document.getElementById("prevChapter"),
    next: document.getElementById("nextChapter"),
    theme: document.getElementById("themeToggle"),
    inc: document.getElementById("increaseFont"),
    dec: document.getElementById("decreaseFont"),
    menu: document.getElementById("menuButton"),
    sidebar: document.getElementById("sidebar"),
    scrim: document.getElementById("scrim"),
  };

  function escapeHtml(text) {
    return text
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function inline(text) {
    let out = escapeHtml(text);
    out = out.replace(/`([^`]+)`/g, "<code>$1</code>");
    out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    out = out.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>');
    return out;
  }

  function slugify(text) {
    return text
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, "-")
      .replace(/^-+|-+$/g, "");
  }

  function renderMarkdown(md) {
    const lines = md.split(/\r?\n/);
    let html = "";
    let inCode = false;
    let code = [];
    let list = null;
    let table = [];

    function closeList() {
      if (list) {
        html += `</${list}>`;
        list = null;
      }
    }

    function closeTable() {
      if (!table.length) return;
      const [head, , ...rows] = table;
      const cells = head.split("|").slice(1, -1).map((c) => `<th>${inline(c.trim())}</th>`).join("");
      html += `<div class="table-wrap"><table><thead><tr>${cells}</tr></thead><tbody>`;
      rows.forEach((row) => {
        const tds = row.split("|").slice(1, -1).map((c) => `<td>${inline(c.trim())}</td>`).join("");
        html += `<tr>${tds}</tr>`;
      });
      html += "</tbody></table></div>";
      table = [];
    }

    lines.forEach((line) => {
      if (line.startsWith("```")) {
        closeList();
        closeTable();
        if (inCode) {
          html += `<pre><code>${escapeHtml(code.join("\n"))}</code></pre>`;
          code = [];
          inCode = false;
        } else {
          inCode = true;
        }
        return;
      }
      if (inCode) {
        code.push(line);
        return;
      }

      if (/^\|.+\|$/.test(line)) {
        closeList();
        table.push(line);
        return;
      }
      closeTable();

      if (!line.trim()) {
        closeList();
        return;
      }
      const h = line.match(/^(#{1,4})\s+(.+)$/);
      if (h) {
        closeList();
        const level = h[1].length;
        const text = h[2].trim();
        const id = slugify(text);
        html += `<h${level} id="${id}">${inline(text)}</h${level}>`;
        return;
      }
      if (/^>\s?/.test(line)) {
        closeList();
        html += `<blockquote>${inline(line.replace(/^>\s?/, ""))}</blockquote>`;
        return;
      }
      const ordered = line.match(/^\d+\.\s+(.+)$/);
      if (ordered) {
        if (list !== "ol") {
          closeList();
          list = "ol";
          html += "<ol>";
        }
        html += `<li>${inline(ordered[1])}</li>`;
        return;
      }
      const unordered = line.match(/^-\s+(.+)$/);
      if (unordered) {
        if (list !== "ul") {
          closeList();
          list = "ul";
          html += "<ul>";
        }
        html += `<li>${inline(unordered[1])}</li>`;
        return;
      }
      closeList();
      html += `<p>${inline(line)}</p>`;
    });
    closeList();
    closeTable();
    return html;
  }

  function groupedChapters(list) {
    return list.reduce((acc, chapter) => {
      (acc[chapter.part] ||= []).push(chapter);
      return acc;
    }, {});
  }

  function renderToc() {
    const q = state.query.trim().toLowerCase();
    const filtered = q
      ? chapters.filter((c) => `${c.title} ${c.part} ${c.markdown}`.toLowerCase().includes(q))
      : chapters;
    const groups = groupedChapters(filtered);
    if (!filtered.length) {
      els.toc.innerHTML = `<div class="toc-empty">没有找到匹配章节。可以换一个关键词，比如 Agent、上下文、MCP 或例程。</div>`;
      return;
    }
    els.toc.innerHTML = Object.entries(groups)
      .map(([part, items]) => {
        const links = items
          .map((c) => {
            const active = c.index === state.current ? "active" : "";
            return `<button class="toc-link ${active}" data-index="${c.index}">
              <span>${c.eyebrow}</span>
              <strong>${c.title.replace(/^第\s*\d+\s*章\s*/, "")}</strong>
            </button>`;
          })
          .join("");
        return `<section class="toc-group"><p>${part}</p>${links}</section>`;
      })
      .join("");
  }

  function renderChapter() {
    const chapter = chapters[state.current] || chapters[0];
    if (!chapter) return;
    document.documentElement.dataset.theme = state.theme;
    document.documentElement.style.setProperty("--reader-scale", state.font);
    localStorage.setItem("agentBook.current", state.current);
    localStorage.setItem("agentBook.font", state.font);
    localStorage.setItem("agentBook.theme", state.theme);

    els.part.textContent = chapter.part;
    els.count.textContent = `${String(state.current + 1).padStart(2, "0")} / ${chapters.length}`;
    els.eyebrow.textContent = chapter.eyebrow;
    els.time.textContent = `阅读约 ${chapter.minutes} 分钟`;
    els.content.innerHTML = renderMarkdown(chapter.markdown);
    els.outline.innerHTML = chapter.headings.length
      ? chapter.headings
          .map((h) => `<a href="#${slugify(h)}">${h}</a>`)
          .join("")
      : "<span>本章没有二级小节</span>";
    els.prev.disabled = state.current === 0;
    els.next.disabled = state.current === chapters.length - 1;
    renderToc();
    window.scrollTo({ top: 0, behavior: "smooth" });
    closeMenu();
  }

  function openMenu() {
    document.body.classList.add("menu-open");
  }

  function closeMenu() {
    document.body.classList.remove("menu-open");
  }

  els.toc.addEventListener("click", (event) => {
    const button = event.target.closest("[data-index]");
    if (!button) return;
    state.current = Number(button.dataset.index);
    renderChapter();
  });

  els.search.addEventListener("input", (event) => {
    state.query = event.target.value;
    renderToc();
  });

  els.prev.addEventListener("click", () => {
    if (state.current > 0) {
      state.current -= 1;
      renderChapter();
    }
  });

  els.next.addEventListener("click", () => {
    if (state.current < chapters.length - 1) {
      state.current += 1;
      renderChapter();
    }
  });

  els.theme.addEventListener("click", () => {
    state.theme = state.theme === "dark" ? "light" : "dark";
    renderChapter();
  });

  els.inc.addEventListener("click", () => {
    state.font = Math.min(1.18, +(state.font + 0.04).toFixed(2));
    renderChapter();
  });

  els.dec.addEventListener("click", () => {
    state.font = Math.max(0.9, +(state.font - 0.04).toFixed(2));
    renderChapter();
  });

  els.menu.addEventListener("click", openMenu);
  els.scrim.addEventListener("click", closeMenu);

  window.addEventListener("scroll", () => {
    const scrollable = document.documentElement.scrollHeight - window.innerHeight;
    const pct = scrollable > 0 ? window.scrollY / scrollable : 0;
    els.progress.style.transform = `scaleX(${pct})`;
  });

  window.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft" && state.current > 0) {
      state.current -= 1;
      renderChapter();
    }
    if (event.key === "ArrowRight" && state.current < chapters.length - 1) {
      state.current += 1;
      renderChapter();
    }
    if (event.key === "Escape") closeMenu();
  });

  renderChapter();
})();
