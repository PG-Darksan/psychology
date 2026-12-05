/* ==========================================================================
   心理学アトラス（Psychology Atlas）— Application Controller
   ========================================================================== */

(function () {
  "use strict";

  const DATA = window.PSYCH_DATA || {};
  const CATEGORIES = DATA.CATEGORIES || [];
  const TAGS = DATA.TAGS || [];
  const TERMS = [...(DATA.TERMS_PART1 || []), ...(DATA.TERMS_PART2 || [])];
  const SCHOOLS = DATA.SCHOOLS || [];
  const TIMELINE = DATA.TIMELINE || [];
  const MYTHS = DATA.MYTHS || [];
  const SCENARIOS = DATA.SCENARIOS || [];
  const QUIZ = DATA.QUIZ || [];

  const CAT_MAP = new Map(CATEGORIES.map((c) => [c.id, c]));
  const TERM_MAP = new Map(TERMS.map((t) => [t.id, t]));

  const STORAGE_THEME = "psych_atlas_theme_v1";
  const STORAGE_SAVED = "psych_atlas_saved_v1";
  const STORAGE_LEARNED = "psych_atlas_learned_v1";

  const REP_META = {
    high: { label: "再現性が高い", cls: "rep-high" },
    mid: { label: "条件依存・議論あり", cls: "rep-mid" },
    caution: { label: "再検証・解釈注意", cls: "rep-caution" }
  };

  const KANA_GROUPS = [
    { key: "あ", label: "あ行", chars: "あいうえお" },
    { key: "か", label: "か行", chars: "かきくけこがぎぐげご" },
    { key: "さ", label: "さ行", chars: "さしすせそざじずぜぞ" },
    { key: "た", label: "た行", chars: "たちつてとだぢづでど" },
    { key: "な", label: "な行", chars: "なにぬねの" },
    { key: "は", label: "は行", chars: "はひふへほばびぶべぼぱぴぷぺぽ" },
    { key: "ま", label: "ま行", chars: "まみむめも" },
    { key: "や", label: "や行", chars: "やゆよ" },
    { key: "ら", label: "ら行", chars: "らりるれろ" },
    { key: "わ", label: "わ行", chars: "わをん" }
  ];

  const state = {
    query: "",
    category: "all",
    tag: "all",
    collection: "all", // all | saved | learned
    sort: "default", // default | kana | year | en
    view: "cards", // cards | index
    visibleCount: 24,
    saved: loadSet(STORAGE_SAVED),
    learned: loadSet(STORAGE_LEARNED),
    activeModalId: null
  };

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function loadSet(key) {
    try {
      const parsed = JSON.parse(localStorage.getItem(key) || "[]");
      return new Set(Array.isArray(parsed) ? parsed : []);
    } catch (_) {
      return new Set();
    }
  }

  function saveSet(key, setObj) {
    try {
      localStorage.setItem(key, JSON.stringify(Array.from(setObj)));
    } catch (_) {}
  }

  let toastTimer = null;
  function showToast(msg) {
    const el = $("#toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("is-visible");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("is-visible"), 2400);
  }

  /* ------------------------------------------------------------------------
     Theme & Navigation
     ------------------------------------------------------------------------ */
  function initTheme() {
    const btn = $("#theme-toggle");
    const saved = localStorage.getItem(STORAGE_THEME);
    const prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
    const initial = saved || (prefersDark ? "dark" : "light");

    function applyTheme(theme) {
      document.documentElement.setAttribute("data-theme", theme);
      if (btn) {
        btn.setAttribute("aria-label", theme === "dark" ? "ライトテーマに切り替え" : "ダークテーマに切り替え");
        btn.innerHTML =
          theme === "dark"
            ? '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32 1.41-1.41"/></svg>'
            : '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3a7 7 0 0 0 9.79 9.79z"/></svg>';
      }
      if (window.PSYCH_LABS && typeof window.PSYCH_LABS.redrawAll === "function") {
        window.PSYCH_LABS.redrawAll();
      }
    }

    applyTheme(initial);

    if (btn) {
      btn.addEventListener("click", () => {
        const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
        try {
          localStorage.setItem(STORAGE_THEME, next);
        } catch (_) {}
        applyTheme(next);
      });
    }
  }

  function initMobileNav() {
    const btn = $("#mobile-menu-btn");
    const nav = $("#primary-nav");
    if (!btn || !nav) return;
    btn.addEventListener("click", () => {
      const open = nav.classList.toggle("is-open");
      btn.setAttribute("aria-expanded", open ? "true" : "false");
    });
    nav.querySelectorAll("a").forEach((a) => {
      a.addEventListener("click", () => {
        nav.classList.remove("is-open");
        btn.setAttribute("aria-expanded", "false");
      });
    });
  }

  /* ------------------------------------------------------------------------
     Domain Quick Strip & Hero Stats
     ------------------------------------------------------------------------ */
  function renderDomainStrip() {
    const heroTotalEl = $("#hero-total-terms");
    if (heroTotalEl) heroTotalEl.textContent = String(TERMS.length);

    const container = $("#domain-strip");
    if (!container) return;

    const counts = {};
    TERMS.forEach((t) => {
      counts[t.category] = (counts[t.category] || 0) + 1;
    });

    container.innerHTML = CATEGORIES.map(
      (cat) => `
      <button type="button" class="domain-tile${state.category === cat.id ? " is-active" : ""}" data-domain-jump="${cat.id}" style="--tile-color:${cat.colorVar};">
        <span class="domain-tile-num">${cat.num}</span>
        <span class="domain-tile-name">${escapeHtml(cat.short)}</span>
        <span class="domain-tile-count">${counts[cat.id] || 0} 項目</span>
      </button>
    `
    ).join("");

    container.querySelectorAll("[data-domain-jump]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-domain-jump");
        state.category = state.category === id ? "all" : id;
        state.visibleCount = 36;
        renderAllEncyclopediaUI();
        const target = $("#encyclopedia");
        if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });
  }

  /* ------------------------------------------------------------------------
     Encyclopedia Filter / Sort / Render
     ------------------------------------------------------------------------ */
  function getFilteredTerms() {
    const q = state.query.trim().toLowerCase();
    let list = TERMS.filter((t) => {
      if (state.category !== "all" && t.category !== state.category) return false;
      if (state.tag !== "all" && !(t.tags || []).includes(state.tag)) return false;
      if (state.collection === "saved" && !state.saved.has(t.id)) return false;
      if (state.collection === "learned" && !state.learned.has(t.id)) return false;
      if (q) {
        const hay = `${t.title} ${t.kana} ${t.en} ${t.origin} ${t.summary} ${t.everyday} ${t.mechanism}`.toLowerCase();
        return hay.includes(q);
      }
      return true;
    });

    if (state.sort === "kana") {
      list = [...list].sort((a, b) => a.kana.localeCompare(b.kana, "ja"));
    } else if (state.sort === "year") {
      list = [...list].sort((a, b) => (a.year || 9999) - (b.year || 9999));
    } else if (state.sort === "en") {
      list = [...list].sort((a, b) => a.en.localeCompare(b.en, "en"));
    }
    return list;
  }

  function renderFilterChips() {
    const catRow = $("#cat-filter-row");
    const tagRow = $("#tag-filter-row");

    if (catRow) {
      const catCounts = {};
      TERMS.forEach((t) => (catCounts[t.category] = (catCounts[t.category] || 0) + 1));

      catRow.innerHTML =
        `<span class="filter-label">領域：</span>` +
        `<button type="button" class="chip${state.category === "all" ? " is-active" : ""}" data-cat="all">すべて <span class="chip-count">${TERMS.length}</span></button>` +
        CATEGORIES.map(
          (c) =>
            `<button type="button" class="chip${state.category === c.id ? " is-active" : ""}" data-cat="${c.id}">${escapeHtml(c.short)} <span class="chip-count">${catCounts[c.id] || 0}</span></button>`
        ).join("");

      catRow.querySelectorAll("[data-cat]").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.category = btn.getAttribute("data-cat");
          state.visibleCount = 36;
          renderAllEncyclopediaUI();
        });
      });
    }

    if (tagRow) {
      tagRow.innerHTML =
        `<span class="filter-label">テーマ：</span>` +
        `<button type="button" class="chip${state.tag === "all" && state.collection === "all" ? " is-active" : ""}" data-tag="all">すべて</button>` +
        TAGS.map(
          (tg) =>
            `<button type="button" class="chip${state.tag === tg.id ? " is-active" : ""}" data-tag="${tg.id}">${escapeHtml(tg.label)}</button>`
        ).join("") +
        `<button type="button" class="chip${state.collection === "saved" ? " is-active" : ""}" data-col="saved">★ 保存済み <span class="chip-count">${state.saved.size}</span></button>` +
        `<button type="button" class="chip${state.collection === "learned" ? " is-active" : ""}" data-col="learned">✓ 学習済み <span class="chip-count">${state.learned.size}</span></button>`;

      tagRow.querySelectorAll("[data-tag]").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.tag = btn.getAttribute("data-tag");
          if (state.tag === "all") state.collection = "all";
          state.visibleCount = 36;
          renderAllEncyclopediaUI();
        });
      });

      tagRow.querySelectorAll("[data-col]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const col = btn.getAttribute("data-col");
          state.collection = state.collection === col ? "all" : col;
          state.visibleCount = 36;
          renderAllEncyclopediaUI();
        });
      });
    }
  }

  function updateProgressUI() {
    const learnedNum = state.learned.size;
    const pct = TERMS.length ? Math.round((learnedNum / TERMS.length) * 100) : 0;
    const textEl = $("#learned-progress-text");
    const fillEl = $("#learned-progress-fill");
    if (textEl) textEl.textContent = `${learnedNum} / ${TERMS.length} 学習済み (${pct}%)`;
    if (fillEl) fillEl.style.width = `${pct}%`;
  }

  function renderEncyclopediaList() {
    const resultsWrap = $("#encyclopedia-results");
    const countEl = $("#result-count-label");
    const loadMoreWrap = $("#load-more-wrap");
    const loadMoreBtn = $("#load-more-btn");
    const showAllBtn = $("#show-all-btn");

    if (!resultsWrap) return;

    const list = getFilteredTerms();
    if (countEl) {
      countEl.innerHTML = `<strong>${list.length}</strong> / ${TERMS.length} 項目を表示中`;
    }
    updateProgressUI();

    if (list.length === 0) {
      resultsWrap.innerHTML = `
        <div class="empty-state">
          <p>条件に一致する心理学現象・用語が見つかりませんでした。</p>
          <button type="button" class="btn btn-secondary btn-sm" id="reset-filters-btn">絞り込みをリセット</button>
        </div>
      `;
      if (loadMoreWrap) loadMoreWrap.hidden = true;
      const resetBtn = $("#reset-filters-btn");
      if (resetBtn) {
        resetBtn.addEventListener("click", resetFilters);
      }
      return;
    }

    if (state.view === "index") {
      // Compact Fifty-Sound Index View (always shows all filtered items grouped by kana)
      if (loadMoreWrap) loadMoreWrap.hidden = true;
      const sorted = [...list].sort((a, b) => a.kana.localeCompare(b.kana, "ja"));
      const grouped = new Map();
      KANA_GROUPS.forEach((g) => grouped.set(g.key, []));
      grouped.set("他", []);

      sorted.forEach((term) => {
        const ch = (term.kana || "").charAt(0);
        const match = KANA_GROUPS.find((g) => g.chars.includes(ch));
        grouped.get(match ? match.key : "他").push(term);
      });

      const activeGroups = KANA_GROUPS.filter((g) => grouped.get(g.key).length > 0);
      const jumpBar = `
        <div class="kana-jump-bar" aria-label="五十音ジャンプ">
          ${activeGroups.map((g) => `<button type="button" class="kana-jump-btn" data-kana-jump="${g.key}">${g.label}</button>`).join("")}
        </div>
      `;

      const groupsHtml = activeGroups
        .map((g) => {
          const items = grouped.get(g.key);
          return `
            <div class="index-group" id="kana-group-${g.key}">
              <h3 class="index-group-head">${g.label}（${items.length}）</h3>
              <div class="index-list">
                ${items
                  .map((t) => {
                    const cat = CAT_MAP.get(t.category);
                    return `
                    <button type="button" class="index-row" data-open-term="${t.id}" style="--row-accent:${cat ? cat.colorVar : "var(--accent-primary)"};">
                      <span class="index-row-main">
                        <span class="index-row-title">${escapeHtml(t.title)}</span>
                        <span class="index-row-en">${escapeHtml(t.en)}</span>
                      </span>
                      <span class="index-row-cat">${escapeHtml(cat ? cat.short : "")}</span>
                    </button>
                  `;
                  })
                  .join("")}
              </div>
            </div>
          `;
        })
        .join("");

      resultsWrap.innerHTML = jumpBar + groupsHtml;

      resultsWrap.querySelectorAll("[data-kana-jump]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const el = document.getElementById(`kana-group-${btn.getAttribute("data-kana-jump")}`);
          if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
        });
      });
    } else {
      // Editorial Card Grid View
      const slice = list.slice(0, state.visibleCount);
      resultsWrap.innerHTML = `
        <div class="term-grid">
          ${slice
            .map((t) => {
              const cat = CAT_MAP.get(t.category);
              const rep = REP_META[t.replication] || REP_META.high;
              const isSaved = state.saved.has(t.id);
              const isLearned = state.learned.has(t.id);
              return `
              <article class="term-card${isLearned ? " is-learned" : ""}" tabindex="0" role="button" data-open-term="${t.id}" style="--card-accent:${cat ? cat.colorVar : "var(--accent-primary)"};">
                <div class="term-card-top">
                  <span class="term-cat-label">${escapeHtml(cat ? cat.short : "")}</span>
                  <span class="term-card-flags">
                    ${isSaved ? '<span class="flag-icon is-saved" title="保存済み">★</span>' : ""}
                    ${isLearned ? '<span class="flag-icon is-learned" title="学習済み">✓ 済</span>' : ""}
                  </span>
                </div>
                <h3 class="term-title">${escapeHtml(t.title)}</h3>
                <p class="term-en">${escapeHtml(t.en)}</p>
                <p class="term-summary">${escapeHtml(t.summary)}</p>
                <div class="term-card-foot">
                  <span class="term-origin">${escapeHtml(t.origin)}</span>
                  <span class="rep-badge ${rep.cls}">${rep.label}</span>
                </div>
              </article>
            `;
            })
            .join("")}
        </div>
      `;

      const remaining = list.length - slice.length;
      if (loadMoreWrap) {
        loadMoreWrap.hidden = remaining <= 0;
        if (loadMoreBtn) loadMoreBtn.textContent = `さらに表示する（残り ${remaining} 項目）`;
        if (showAllBtn) showAllBtn.textContent = `全 ${list.length} 項目を一括表示`;
      }
    }

    resultsWrap.querySelectorAll("[data-open-term]").forEach((el) => {
      el.addEventListener("click", () => openTermModal(el.getAttribute("data-open-term")));
      el.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          openTermModal(el.getAttribute("data-open-term"));
        }
      });
    });
  }

  function renderAllEncyclopediaUI() {
    renderDomainStrip();
    renderFilterChips();
    renderEncyclopediaList();
  }

  function resetFilters() {
    state.query = "";
    state.category = "all";
    state.tag = "all";
    state.collection = "all";
    state.visibleCount = 24;
    const s1 = $("#enc-search-input");
    const s2 = $("#hero-search-input");
    if (s1) s1.value = "";
    if (s2) s2.value = "";
    updateClearBtn();
    renderAllEncyclopediaUI();
  }

  function updateClearBtn() {
    const clearBtn = $("#enc-search-clear");
    if (clearBtn) clearBtn.hidden = !state.query;
  }

  function initEncyclopediaControls() {
    const heroForm = $("#hero-search-form");
    const heroInput = $("#hero-search-input");
    const encInput = $("#enc-search-input");
    const clearBtn = $("#enc-search-clear");
    const sortSel = $("#enc-sort-select");
    const viewBtns = $$("[data-view-mode]");
    const randomBtn = $("#random-term-btn");
    const loadMoreBtn = $("#load-more-btn");
    const showAllBtn = $("#show-all-btn");

    if (heroForm && heroInput) {
      heroForm.addEventListener("submit", (e) => {
        e.preventDefault();
        state.query = heroInput.value;
        state.category = "all";
        state.tag = "all";
        state.collection = "all";
        if (encInput) encInput.value = state.query;
        updateClearBtn();
        renderAllEncyclopediaUI();
        const target = $("#encyclopedia");
        if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }

    if (encInput) {
      encInput.addEventListener("input", () => {
        state.query = encInput.value;
        if (heroInput) heroInput.value = state.query;
        state.visibleCount = 36;
        updateClearBtn();
        renderEncyclopediaList();
      });
    }

    if (clearBtn) {
      clearBtn.addEventListener("click", () => {
        state.query = "";
        if (encInput) encInput.value = "";
        if (heroInput) heroInput.value = "";
        updateClearBtn();
        renderEncyclopediaList();
        if (encInput) encInput.focus();
      });
    }

    if (sortSel) {
      sortSel.addEventListener("change", () => {
        state.sort = sortSel.value;
        renderEncyclopediaList();
      });
    }

    viewBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        state.view = btn.getAttribute("data-view-mode");
        viewBtns.forEach((b) => b.classList.toggle("is-active", b === btn));
        renderEncyclopediaList();
      });
    });

    if (randomBtn) {
      randomBtn.addEventListener("click", () => {
        const pool = getFilteredTerms();
        const source = pool.length ? pool : TERMS;
        const pick = source[Math.floor(Math.random() * source.length)];
        if (pick) openTermModal(pick.id);
      });
    }

    if (loadMoreBtn) {
      loadMoreBtn.addEventListener("click", () => {
        state.visibleCount += 24;
        renderEncyclopediaList();
      });
    }

    if (showAllBtn) {
      showAllBtn.addEventListener("click", () => {
        state.visibleCount = TERMS.length;
        renderEncyclopediaList();
      });
    }
  }

  /* ------------------------------------------------------------------------
     Editorial Detail Modal (with Deep Link & Related-Term Navigation)
     ------------------------------------------------------------------------ */
  function openTermModal(id) {
    const term = TERM_MAP.get(id);
    if (!term) return;

    state.activeModalId = id;
    const backdrop = $("#term-modal-backdrop");
    const cat = CAT_MAP.get(term.category);
    const rep = REP_META[term.replication] || REP_META.high;

    $("#modal-cat-badge").textContent = cat ? `${cat.num} · ${cat.name}` : "";
    $("#modal-cat-badge").style.color = cat ? cat.colorVar : "";
    const repEl = $("#modal-rep-badge");
    repEl.className = `rep-badge ${rep.cls}`;
    repEl.textContent = rep.label;

    $("#modal-title").textContent = term.title;
    $("#modal-subtitle").textContent = `${term.kana} ｜ ${term.en} ｜ ${term.origin}`;
    $("#modal-summary").textContent = term.summary;
    $("#modal-mechanism").textContent = term.mechanism;
    $("#modal-experiment").textContent = term.experiment;
    $("#modal-everyday").textContent = term.everyday;
    $("#modal-countermeasure").textContent = term.countermeasure;

    // Related terms chips
    const relWrap = $("#modal-related");
    const relatedTerms = (term.related || []).map((rid) => TERM_MAP.get(rid)).filter(Boolean);
    relWrap.innerHTML = relatedTerms.length
      ? relatedTerms
          .map((rt) => `<button type="button" class="inline-term-btn" data-jump-related="${rt.id}">${escapeHtml(rt.title)} →</button>`)
          .join("")
      : '<span style="font-size:13px;color:var(--ink-muted);">関連項目なし</span>';

    relWrap.querySelectorAll("[data-jump-related]").forEach((btn) => {
      btn.addEventListener("click", () => openTermModal(btn.getAttribute("data-jump-related")));
    });

    updateModalButtons();

    backdrop.hidden = false;
    document.body.style.overflow = "hidden";
    const bodyEl = backdrop.querySelector(".modal-body");
    if (bodyEl) bodyEl.scrollTop = 0;

    // Update URL hash quietly for sharing/deep-link
    try {
      window.history.replaceState(null, "", `#term=${encodeURIComponent(id)}`);
    } catch (_) {}
  }

  function updateModalButtons() {
    const id = state.activeModalId;
    if (!id) return;
    const saveBtn = $("#modal-save-btn");
    const learnBtn = $("#modal-learn-btn");
    const isSaved = state.saved.has(id);
    const isLearned = state.learned.has(id);

    if (saveBtn) {
      saveBtn.textContent = isSaved ? "★ 保存済み" : "☆ 後で読むに保存";
      saveBtn.classList.toggle("btn-terracotta", isSaved);
      saveBtn.classList.toggle("btn-secondary", !isSaved);
    }
    if (learnBtn) {
      learnBtn.textContent = isLearned ? "✓ 学習済み" : "学習済みにチェック";
      learnBtn.classList.toggle("btn-primary", isLearned);
      learnBtn.classList.toggle("btn-secondary", !isLearned);
    }
  }

  function closeTermModal() {
    const backdrop = $("#term-modal-backdrop");
    if (!backdrop || backdrop.hidden) return;
    backdrop.hidden = true;
    document.body.style.overflow = "";
    state.activeModalId = null;
    try {
      if (window.location.hash.startsWith("#term=")) {
        window.history.replaceState(null, "", window.location.pathname + window.location.search);
      }
    } catch (_) {}
  }

  function initModal() {
    const backdrop = $("#term-modal-backdrop");
    const closeBtn = $("#modal-close-btn");
    const saveBtn = $("#modal-save-btn");
    const learnBtn = $("#modal-learn-btn");
    const copyBtn = $("#modal-copy-link-btn");

    if (closeBtn) closeBtn.addEventListener("click", closeTermModal);
    if (backdrop) {
      backdrop.addEventListener("click", (e) => {
        if (e.target === backdrop) closeTermModal();
      });
    }
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeTermModal();
    });

    if (saveBtn) {
      saveBtn.addEventListener("click", () => {
        const id = state.activeModalId;
        if (!id) return;
        if (state.saved.has(id)) {
          state.saved.delete(id);
          showToast("保存リストから外しました");
        } else {
          state.saved.add(id);
          showToast("「後で読む」に保存しました");
        }
        saveSet(STORAGE_SAVED, state.saved);
        updateModalButtons();
        renderFilterChips();
        renderEncyclopediaList();
      });
    }

    if (learnBtn) {
      learnBtn.addEventListener("click", () => {
        const id = state.activeModalId;
        if (!id) return;
        if (state.learned.has(id)) {
          state.learned.delete(id);
          showToast("学習済みチェックを外しました");
        } else {
          state.learned.add(id);
          showToast("学習済みに記録しました");
        }
        saveSet(STORAGE_LEARNED, state.learned);
        updateModalButtons();
        renderFilterChips();
        renderEncyclopediaList();
      });
    }

    if (copyBtn) {
      copyBtn.addEventListener("click", () => {
        const url = window.location.href;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard
            .writeText(url)
            .then(() => showToast("この項目の共有リンクをコピーしました"))
            .catch(() => showToast("リンクのコピーに失敗しました"));
        } else {
          showToast("URLバーからリンクをコピーしてください");
        }
      });
    }

    // Check URL hash on load
    if (window.location.hash.startsWith("#term=")) {
      const targetId = decodeURIComponent(window.location.hash.slice("#term=".length));
      if (TERM_MAP.has(targetId)) {
        openTermModal(targetId);
      }
    }
  }

  /* ------------------------------------------------------------------------
     Render Scenarios, Schools, Timeline, Myths
     ------------------------------------------------------------------------ */
  function renderStaticCollections() {
    // Scenarios
    const scenGrid = $("#scenario-grid");
    if (scenGrid) {
      scenGrid.innerHTML = SCENARIOS.map(
        (s) => `
        <article class="scenario-card">
          <span class="scenario-kicker">${escapeHtml(s.kicker)}</span>
          <h3>${escapeHtml(s.title)}</h3>
          <p>${escapeHtml(s.desc)}</p>
          <div class="scenario-links">
            ${s.terms
              .map((tid) => {
                const t = TERM_MAP.get(tid);
                return t ? `<button type="button" class="inline-term-btn" data-open-term="${t.id}">${escapeHtml(t.title)}</button>` : "";
              })
              .join("")}
          </div>
        </article>
      `
      ).join("");

      scenGrid.querySelectorAll("[data-open-term]").forEach((btn) => {
        btn.addEventListener("click", () => openTermModal(btn.getAttribute("data-open-term")));
      });
    }

    // Schools
    const schGrid = $("#schools-grid");
    if (schGrid) {
      schGrid.innerHTML = SCHOOLS.map(
        (sc) => `
        <article class="school-card">
          <div class="school-era">${escapeHtml(sc.era)}</div>
          <h3>${escapeHtml(sc.name)}</h3>
          <p class="school-figures">主要研究者：${escapeHtml(sc.figures)}</p>
          <p>${escapeHtml(sc.desc)}</p>
        </article>
      `
      ).join("");
    }

    // Timeline
    const tlEl = $("#timeline-list");
    if (tlEl) {
      tlEl.innerHTML = TIMELINE.map(
        (item) => `
        <div class="timeline-item">
          <span class="timeline-year">${escapeHtml(item.year)}</span>
          <h3 class="timeline-title">${escapeHtml(item.title)}</h3>
          <p class="timeline-desc">${escapeHtml(item.desc)}</p>
        </div>
      `
      ).join("");
    }

    // Myths
    const mythGrid = $("#myths-grid");
    if (mythGrid) {
      mythGrid.innerHTML = MYTHS.map(
        (m) => `
        <article class="myth-card">
          <span class="myth-tag">${escapeHtml(m.tag)}</span>
          <h3>${escapeHtml(m.myth)}</h3>
          <p class="myth-fact">${escapeHtml(m.fact)}</p>
          <div class="myth-takeaway"><strong>科学的ポイント：</strong>${escapeHtml(m.takeaway)}</div>
        </article>
      `
      ).join("");
    }
  }

  /* ------------------------------------------------------------------------
     Interactive 15-Question Quiz
     ------------------------------------------------------------------------ */
  function initQuiz() {
    const qMeta = $("#quiz-meta");
    const qScore = $("#quiz-score");
    const qText = $("#quiz-question");
    const qOpts = $("#quiz-options");
    const qFeedback = $("#quiz-feedback");
    const nextBtn = $("#quiz-next-btn");
    const restartBtn = $("#quiz-restart-btn");
    const openTermBtn = $("#quiz-open-term-btn");

    if (!qText || !QUIZ.length) return;

    let idx = 0;
    let score = 0;
    let answered = false;

    function renderQuestion() {
      if (idx >= QUIZ.length) {
        const pct = Math.round((score / QUIZ.length) * 100);
        qMeta.textContent = `全 ${QUIZ.length} 問完了`;
        qScore.textContent = `スコア ${score} / ${QUIZ.length}（${pct}%）`;
        qText.textContent =
          pct >= 80
            ? "素晴らしい理解度です！心理学の基礎から応用までしっかり把握されています。"
            : pct >= 55
            ? "よくできました！間違えた項目の詳細解説も事典でチェックしてみてください。"
            : "お疲れさまでした！事典や体験ラボで気になる現象に触れてから再挑戦してみましょう。";
        qOpts.innerHTML = "";
        qFeedback.hidden = true;
        nextBtn.hidden = true;
        openTermBtn.hidden = true;
        restartBtn.hidden = false;
        return;
      }

      answered = false;
      const item = QUIZ[idx];
      const cat = CAT_MAP.get(item.category);
      qMeta.textContent = `第 ${idx + 1} 問 / 全 ${QUIZ.length} 問 ｜ ${cat ? cat.short : ""}`;
      qScore.textContent = `正解数 ${score}`;
      qText.textContent = item.q;
      qFeedback.hidden = true;
      nextBtn.hidden = true;
      openTermBtn.hidden = true;
      restartBtn.hidden = true;

      qOpts.innerHTML = item.options
        .map((opt, i) => `<button type="button" class="quiz-option" data-opt="${i}">${String.fromCharCode(65 + i)}. ${escapeHtml(opt)}</button>`)
        .join("");

      qOpts.querySelectorAll("[data-opt]").forEach((btn) => {
        btn.addEventListener("click", () => {
          if (answered) return;
          answered = true;
          const picked = parseInt(btn.getAttribute("data-opt"), 10);
          const ok = picked === item.answer;
          if (ok) score += 1;

          qOpts.querySelectorAll("[data-opt]").forEach((b, i) => {
            b.disabled = true;
            if (i === item.answer) b.classList.add("is-correct");
            else if (i === picked && !ok) b.classList.add("is-wrong");
          });

          qScore.textContent = `正解数 ${score}`;
          qFeedback.hidden = false;
          qFeedback.innerHTML = `<strong>${ok ? "正解！" : "不正解"}</strong> — ${escapeHtml(item.explanation)}`;
          nextBtn.hidden = false;
          nextBtn.textContent = idx === QUIZ.length - 1 ? "結果を見る" : "次の問題へ →";
          if (item.termId && TERM_MAP.has(item.termId)) {
            openTermBtn.hidden = false;
            openTermBtn.setAttribute("data-tid", item.termId);
          }
        });
      });
    }

    nextBtn.addEventListener("click", () => {
      idx += 1;
      renderQuestion();
    });

    restartBtn.addEventListener("click", () => {
      idx = 0;
      score = 0;
      renderQuestion();
    });

    openTermBtn.addEventListener("click", () => {
      const tid = openTermBtn.getAttribute("data-tid");
      if (tid) openTermModal(tid);
    });

    renderQuestion();
  }

  /* ------------------------------------------------------------------------
     Boot
     ------------------------------------------------------------------------ */
  function init() {
    initTheme();
    initMobileNav();
    initEncyclopediaControls();
    renderAllEncyclopediaUI();
    renderStaticCollections();
    initModal();
    initQuiz();
    if (window.PSYCH_LABS && typeof window.PSYCH_LABS.init === "function") {
      window.PSYCH_LABS.init();
    }
    if (typeof window.initPsychologyVisitorCounter === "function") {
      window.initPsychologyVisitorCounter();
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
