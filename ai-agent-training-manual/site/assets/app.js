(function () {
  const chapters = window.BOOK_DATA || [];
  function initialChapter() {
    const h = new URLSearchParams(location.hash.slice(1)).get("c");
    if (h !== null && chapters[Number(h)]) return Number(h);
    return Number(localStorage.getItem("agentBook.current") || 0);
  }
  const state = {
    current: initialChapter(),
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
    globalProgress: document.getElementById("globalProgress"),
    search: document.getElementById("searchInput"),
    prev: document.getElementById("prevChapter"),
    next: document.getElementById("nextChapter"),
    prevTitle: document.getElementById("prevTitle"),
    nextTitle: document.getElementById("nextTitle"),
    theme: document.getElementById("themeToggle"),
    inc: document.getElementById("increaseFont"),
    dec: document.getElementById("decreaseFont"),
    menu: document.getElementById("menuButton"),
    sidebar: document.getElementById("sidebar"),
    scrim: document.getElementById("scrim"),
    toTop: document.getElementById("toTop"),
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
    out = out.replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, "$1<em>$2</em>");
    out = out.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
    return out;
  }

  function slugify(text) {
    return text
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, "-")
      .replace(/^-+|-+$/g, "");
  }

  // —— 把标题文本归类成 callout 主题 ——
  function calloutKind(title) {
    const t = title.replace(/^[\d.\s]+/, "");
    if (/练习/.test(t)) return { cls: "practice", icon: "✎", label: "动手练习" };
    if (/复盘|检查清单|清单/.test(t)) return { cls: "review", icon: "✓", label: "复盘清单" };
    if (/延伸阅读|参考|资料来源|延伸/.test(t)) return { cls: "reading", icon: "↗", label: "延伸阅读" };
    if (/类比|比喻|想象/.test(t)) return { cls: "analogy", icon: "✦", label: "一个类比" };
    return null;
  }

  function langLabel(raw) {
    const map = {
      text: "Plain", txt: "Plain", "": "Plain",
      bash: "Bash", sh: "Shell", shell: "Shell", zsh: "Shell",
      js: "JavaScript", javascript: "JavaScript", ts: "TypeScript",
      json: "JSON", py: "Python", python: "Python", md: "Markdown",
      markdown: "Markdown", yaml: "YAML", yml: "YAML", html: "HTML",
      css: "CSS", sql: "SQL", diff: "Diff",
    };
    return map[raw.toLowerCase()] ?? raw.toUpperCase();
  }

  function renderMarkdown(md) {
    const lines = md.split(/\r?\n/);
    let html = "";
    let inCode = false;
    let codeLang = "";
    let code = [];
    let list = null;
    let table = [];
    let h1done = false;
    let firstPara = true;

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
      const fence = line.match(/^```\s*([\w-]*)\s*$/);
      if (fence) {
        closeList();
        closeTable();
        if (inCode) {
          const lang = langLabel(codeLang);
          html += `<div class="code-block"><div class="code-bar"><span class="code-dots"><i></i><i></i><i></i></span><span class="code-lang">${lang}</span><button class="code-copy" type="button">复制</button></div><pre><code>${escapeHtml(code.join("\n"))}</code></pre></div>`;
          code = [];
          inCode = false;
        } else {
          inCode = true;
          codeLang = fence[1] || "";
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

        if (level === 1) {
          // 章标题：拆出 kicker（第 X 章 / 导言 / 附录…）
          const m = text.match(/^((?:第\s*\d+\s*章|导言|结语|附录\s*[A-Z])\s*)(.*)$/);
          if (m && m[2].trim()) {
            html += `<span class="chapter-kicker">${inline(m[1].trim())}</span>`;
            html += `<h1 id="${id}">${inline(m[2].trim())}</h1>`;
          } else {
            html += `<h1 id="${id}">${inline(text)}</h1>`;
          }
          h1done = true;
          return;
        }
        html += `<h${level} id="${id}">${inline(text)}</h${level}>`;
        return;
      }

      if (/^([-*_])\1{2,}$/.test(line.trim())) {
        closeList();
        html += "<hr />";
        return;
      }

      if (/^>\s?/.test(line)) {
        closeList();
        html += `<blockquote><p>${inline(line.replace(/^>\s?/, ""))}</p></blockquote>`;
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
      const unordered = line.match(/^[-*]\s+(.+)$/);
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
      // 首段加 lede（首字下沉）类
      if (h1done && firstPara) {
        html += `<p class="lede">${inline(line)}</p>`;
        firstPara = false;
      } else {
        html += `<p>${inline(line)}</p>`;
      }
    });
    closeList();
    closeTable();
    return html;
  }

  // —— 渲染后：把特定 h2/h3 区块包成 callout ——
  function enhanceCallouts(root) {
    const heads = [...root.querySelectorAll("h2, h3")];
    heads.forEach((head) => {
      // 已被包进上层 callout 的标题不再二次包裹
      if (!head.isConnected || head.closest(".callout")) return;
      const kind = calloutKind(head.textContent);
      if (!kind) return;
      // 只把「延伸阅读 / 类比」这类轻量区块卡片化，练习/复盘整段包裹
      const wrap = document.createElement("section");
      wrap.className = `callout callout--${kind.cls}`;
      const headHtml = document.createElement("div");
      headHtml.className = "callout-head";
      headHtml.innerHTML = `<span class="callout-icon">${kind.icon}</span><span>${kind.label}</span>`;
      const stopTags = new Set(["H1", "H2"]);
      const collected = [];
      let node = head.nextElementSibling;
      while (node && !(stopTags.has(node.tagName) || (node.tagName === "H3" && head.tagName === "H3"))) {
        const next = node.nextElementSibling;
        collected.push(node);
        node = next;
      }
      // 保留原标题文字作为正文小标题
      const inner = document.createElement(head.tagName === "H2" ? "h3" : "h4");
      inner.innerHTML = head.innerHTML;
      inner.style.marginTop = "0";
      wrap.appendChild(headHtml);
      wrap.appendChild(inner);
      collected.forEach((n) => wrap.appendChild(n));
      head.replaceWith(wrap);
    });
  }

  function bindCopyButtons(root) {
    root.querySelectorAll(".code-copy").forEach((btn) => {
      btn.addEventListener("click", () => {
        const code = btn.closest(".code-block").querySelector("code");
        navigator.clipboard?.writeText(code.textContent).then(() => {
          btn.textContent = "已复制";
          btn.classList.add("copied");
          setTimeout(() => {
            btn.textContent = "复制";
            btn.classList.remove("copied");
          }, 1600);
        });
      });
    });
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
              <strong>${c.title.replace(/^第\s*\d+\s*章\s*/, "").replace(/^(导言|结语|附录\s*[A-Z])\s*/, "")}</strong>
            </button>`;
          })
          .join("");
        return `<section class="toc-group"><p>${part}</p>${links}</section>`;
      })
      .join("");
    const activeLink = els.toc.querySelector(".toc-link.active");
    if (activeLink) activeLink.scrollIntoView({ block: "nearest" });
  }

  let headingEls = [];

  function renderChapter() {
    const chapter = chapters[state.current] || chapters[0];
    if (!chapter) return;
    document.documentElement.dataset.theme = state.theme;
    document.documentElement.style.setProperty("--reader-scale", state.font);
    localStorage.setItem("agentBook.current", state.current);
    history.replaceState(null, "", `#c=${state.current}`);
    localStorage.setItem("agentBook.font", state.font);
    localStorage.setItem("agentBook.theme", state.theme);

    els.part.textContent = chapter.part;
    els.count.textContent = `${String(state.current + 1).padStart(2, "0")} / ${chapters.length}`;
    els.eyebrow.textContent = chapter.eyebrow;
    els.time.textContent = `阅读约 ${chapter.minutes} 分钟`;

    els.content.classList.remove("fade-in");
    els.content.innerHTML = renderMarkdown(chapter.markdown);
    enhanceCallouts(els.content);
    bindCopyButtons(els.content);
    void els.content.offsetWidth;
    els.content.classList.add("fade-in");

    els.outline.innerHTML = chapter.headings.length
      ? chapter.headings.map((h) => `<a href="#${slugify(h)}" data-id="${slugify(h)}">${h}</a>`).join("")
      : "<span>本章没有二级小节</span>";

    headingEls = [...els.content.querySelectorAll("h2, h3")];

    // 上下章按钮
    const prevCh = chapters[state.current - 1];
    const nextCh = chapters[state.current + 1];
    els.prev.disabled = !prevCh;
    els.next.disabled = !nextCh;
    els.prevTitle.textContent = prevCh ? cleanTitle(prevCh.title) : "已是第一章";
    els.nextTitle.textContent = nextCh ? cleanTitle(nextCh.title) : "已是最后一章";

    renderToc();
    updateGlobalProgress();
    window.scrollTo({ top: 0, behavior: "smooth" });
    closeMenu();
  }

  function cleanTitle(t) {
    return t.replace(/^第\s*\d+\s*章\s*/, "").replace(/^(导言|结语|附录\s*[A-Z])\s*/, "");
  }

  function updateGlobalProgress() {
    const pct = Math.round(((state.current + 1) / chapters.length) * 100);
    els.globalProgress.textContent = `进度 ${pct}% · 第 ${state.current + 1} / ${chapters.length} 篇`;
  }

  // —— scroll-spy：高亮右栏当前小节 ——
  function syncOutline() {
    if (!headingEls.length) return;
    const offset = 120;
    let activeId = headingEls[0]?.id;
    for (const h of headingEls) {
      if (h.getBoundingClientRect().top - offset <= 0) activeId = h.id;
      else break;
    }
    els.outline.querySelectorAll("a").forEach((a) => {
      a.classList.toggle("active", a.dataset.id === activeId);
    });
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
    state.font = Math.min(1.22, +(state.font + 0.05).toFixed(2));
    renderChapter();
  });
  els.dec.addEventListener("click", () => {
    state.font = Math.max(0.88, +(state.font - 0.05).toFixed(2));
    renderChapter();
  });

  els.menu.addEventListener("click", openMenu);
  els.scrim.addEventListener("click", closeMenu);
  els.toTop.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));

  let ticking = false;
  window.addEventListener("scroll", () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      const scrollable = document.documentElement.scrollHeight - window.innerHeight;
      const pct = scrollable > 0 ? window.scrollY / scrollable : 0;
      els.progress.style.transform = `scaleX(${pct})`;
      els.toTop.classList.toggle("show", window.scrollY > 600);
      syncOutline();
      ticking = false;
    });
  });

  window.addEventListener("keydown", (event) => {
    if (event.target.tagName === "INPUT") return;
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
