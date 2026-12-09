(() => {
  const root = document.documentElement;
  root.classList.add("js");
  // --- site settings (localStorage): theme dark / light / auto, up-down colours, default language ---
  const ls = { get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } },
               set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
  const mq = window.matchMedia ? window.matchMedia("(prefers-color-scheme: light)") : null;
  const syncFavicon = () => {
    const theme = root.getAttribute("data-theme") === "light" ? "light" : "dark";
    const domain = (document.body && document.body.getAttribute("data-domain")) || "ai";
    const icon = document.querySelector('link[rel="icon"]');
    const apple = document.querySelector('link[rel="apple-touch-icon"]');
    if (icon) icon.href = "/favicon-" + domain + "-" + theme + ".svg";
    if (apple) apple.href = "/apple-touch-" + domain + "-" + theme + ".png";
  };
  const applyTheme = (pref) => {
    const t = pref === "auto" ? (mq && mq.matches ? "light" : "dark") : (pref === "light" ? "light" : "dark");
    root.setAttribute("data-theme", t);
    if (pref === "auto") root.setAttribute("data-theme-pref", "auto"); else root.removeAttribute("data-theme-pref");
    syncFavicon();
  };
  applyTheme(ls.get("pn-theme") || "dark");
  if (mq) (mq.addEventListener ? mq.addEventListener("change", () => { if ((ls.get("pn-theme") || "dark") === "auto") applyTheme("auto"); })
                               : mq.addListener(() => { if ((ls.get("pn-theme") || "dark") === "auto") applyTheme("auto"); }));
  const dlgS = document.querySelector("[data-settings-dialog]");
  const syncSettings = () => {
    if (!dlgS) return;
    const wideStored = ls.get("pn-wide");
    const cur = { "pn-theme": ls.get("pn-theme") || "dark", "pn-updown": root.getAttribute("data-updown") === "us" ? "us" : "cn",
                  "pn-lang": root.getAttribute("data-lang-mode") === "orig" ? "orig" : "zh",
                  "pn-wide": wideStored === "0" || wideStored === "1" ? wideStored : "auto" };
    dlgS.querySelectorAll("input[type=radio]").forEach((i) => { i.checked = cur[i.name] === i.value; });
  };
  document.querySelectorAll("[data-settings-open]").forEach((b) => b.addEventListener("click", () => {
    if (!dlgS) return;
    syncSettings();
    if (dlgS.showModal) dlgS.showModal(); else dlgS.setAttribute("open", "");
  }));
  if (dlgS) {
    dlgS.addEventListener("click", (e) => { if (e.target === dlgS) dlgS.close(); });  // backdrop click
    dlgS.addEventListener("change", (e) => {
      const i = e.target;
      if (!i || i.type !== "radio") return;
      ls.set(i.name, i.value);
      if (i.name === "pn-theme") applyTheme(i.value);
      else if (i.name === "pn-updown") root.setAttribute("data-updown", i.value);
      else if (i.name === "pn-lang") { root.setAttribute("data-lang-mode", i.value); document.dispatchEvent(new CustomEvent("pn-lang-change")); }
      else if (i.name === "pn-wide") relayoutWide();
    });
  }

  // language toggle for scraped news (中文 / 原文)
  const setLang = (mode) => {
    root.setAttribute("data-lang-mode", mode);
    document.querySelectorAll("[data-lang-set]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.langSet === mode ? "true" : "false"));
    document.querySelectorAll("[data-lang-toggle]").forEach((b) => {
      const t = mode === "orig" ? "当前：原文，点击切换为中文" : "当前：中文，点击切换为原文";
      b.setAttribute("aria-label", t); b.setAttribute("title", t);
    });
  };
  const wideMq = window.matchMedia ? window.matchMedia("(min-width: 1440px)") : null;
  const syncWide = () => {
    const stored = ls.get("pn-wide");
    const on = stored !== "0" && !!(wideMq && wideMq.matches);
    if (on) root.setAttribute("data-wide", "1"); else root.removeAttribute("data-wide");
  };
  const relayoutWide = () => { syncWide(); window.dispatchEvent(new Event("resize")); };
  syncWide();
  if (wideMq) (wideMq.addEventListener ? wideMq.addEventListener("change", relayoutWide) : wideMq.addListener(relayoutWide));

  setLang(root.getAttribute("data-lang-mode") === "orig" ? "orig" : "zh");
  document.addEventListener("pn-lang-change", () => setLang(root.getAttribute("data-lang-mode") === "orig" ? "orig" : "zh"));
  document.querySelectorAll("[data-lang-toggle]").forEach((b) => b.addEventListener("click", () => {
    const next = root.getAttribute("data-lang-mode") === "orig" ? "zh" : "orig";
    setLang(next);
    try { localStorage.setItem("pn-lang", next); } catch (e) {}
  }));
  document.querySelectorAll("[data-lang-set]").forEach((b) => b.addEventListener("click", () => {
    setLang(b.dataset.langSet);
    try { localStorage.setItem("pn-lang", b.dataset.langSet); } catch (e) {}
  }));

  // date picker navigation (change tracker history)
  document.querySelectorAll("[data-nav-select]").forEach((sel) => sel.addEventListener("change", () => { if (sel.value) location.href = sel.value; }));

  // keep the active nav item visible on narrow screens, without moving the page
  document.querySelectorAll(".nav a.is-active, .subnav a.is-active").forEach((a) => {
    const bar = a.closest(".nav, .subnav");
    if (!bar) return;
    const c = bar.getBoundingClientRect(), r = a.getBoundingClientRect();
    if (r.left >= c.left && r.right <= c.right) return;
    bar.scrollLeft += r.left - c.left - (c.width - r.width) / 2;
  });

  // product filters
  const grid = document.querySelector("[data-product-grid]");
  if (grid) {
    const cards = [...grid.querySelectorAll("[data-product]")];
    const blocks = [...grid.querySelectorAll("[data-cat-block]")];
    const count = document.querySelector("[data-filter-count]");
    const val = (sel) => ((document.querySelector(sel) || {}).value || "");
    const apply = () => {
      const country = val("[data-filter-country]");
      const oss = val("[data-filter-oss]");
      const q = val("[data-filter-q]").trim().toLowerCase();
      let n = 0;
      cards.forEach((card) => {
        const ok = (!country || card.dataset.country === country) && (!oss || card.dataset.oss === oss) &&
          (!q || (card.dataset.name || "").toLowerCase().includes(q));
        card.classList.toggle("hidden", !ok);
        if (ok) n++;
      });
      blocks.forEach((b) => { b.hidden = !b.querySelector("[data-product]:not(.hidden)"); });
      if (count) count.textContent = `${n} 个产品`;
    };
    document.querySelectorAll("[data-filter-country],[data-filter-oss],[data-filter-q]").forEach((el) => {
      el.addEventListener("input", apply);
      el.addEventListener("change", apply);
    });
  }

  // keyword search + category chips
  const kwQ = document.querySelector("[data-kw-q]");
  if (kwQ) {
    const kws = [...document.querySelectorAll("[data-kw]")];
    const secs = [...document.querySelectorAll("[data-kw-sec]")];
    const chips = [...document.querySelectorAll("[data-kw-cat]")];
    const count = document.querySelector("[data-kw-count]");
    const empty = document.querySelector("[data-kw-empty]");
    const map = document.querySelector(".kw-map");
    const heat = document.querySelector("#keyword-heat");
    let cat = "";
    const apply = () => {
      const q = kwQ.value.trim().toLowerCase();
      let n = 0;
      kws.forEach((el) => {
        const okCat = !cat || (cat === "added" ? el.hasAttribute("data-kw-added") : el.dataset.kwGroup === cat);
        const ok = okCat && (!q || el.dataset.search.includes(q));
        el.hidden = !ok;
        if (ok) n++;
      });
      secs.forEach((s) => { s.hidden = !s.querySelector("[data-kw]:not([hidden])"); });
      if (map) map.hidden = !!(q || cat);
      if (heat) heat.hidden = !!(q || cat);
      if (empty) empty.hidden = n > 0;
      if (count) count.textContent = q || cat ? `匹配 ${n} 个` : `共 ${kws.length} 个术语`;
    };
    chips.forEach((c) => c.addEventListener("click", () => {
      cat = c.dataset.kwCat;
      chips.forEach((x) => x.setAttribute("aria-pressed", x === c ? "true" : "false"));
      apply();
    }));
    kwQ.addEventListener("input", apply);
    document.addEventListener("keydown", (e) => {
      if (e.key === "/" && document.activeElement !== kwQ) { e.preventDefault(); kwQ.focus(); }
    });
    apply();
  }

  // tabs (X feed)
  document.querySelectorAll("[data-tabs]").forEach((tabs) => {
    const buttons = [...tabs.querySelectorAll("button[data-tab]")];
    const panels = [...document.querySelectorAll(tabs.dataset.tabs)];
    buttons.forEach((btn) => {
      btn.addEventListener("click", () => {
        buttons.forEach((b) => b.setAttribute("aria-selected", b === btn ? "true" : "false"));
        panels.forEach((p) => { p.hidden = p.id !== btn.dataset.tab; });
      });
    });
  });

  // coding stepper: click / hover-intent / arrow keys / hash
  document.querySelectorAll("[data-stepper]").forEach((stepper) => {
    const steps = [...stepper.querySelectorAll("[data-stage]")];
    const panels = [...document.querySelectorAll("[data-stage-panel]")];
    const select = (n, focus) => {
      steps.forEach((s) => {
        const on = s.dataset.stage === String(n);
        s.setAttribute("aria-selected", on ? "true" : "false");
        s.tabIndex = on ? 0 : -1;
        if (on) {
          if (focus) s.focus();
          s.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
        }
      });
      panels.forEach((p) => {
        if (p.dataset.stagePanel === String(n)) p.removeAttribute("data-inactive");
        else p.setAttribute("data-inactive", "");
      });
      history.replaceState(null, "", `#stage-${n}`);
    };
    steps.forEach((s, i) => {
      s.addEventListener("click", () => select(s.dataset.stage));
      s.addEventListener("keydown", (e) => {
        let j = null;
        if (e.key === "ArrowRight" || e.key === "ArrowDown") j = (i + 1) % steps.length;
        if (e.key === "ArrowLeft" || e.key === "ArrowUp") j = (i - 1 + steps.length) % steps.length;
        if (e.key === "Home") j = 0;
        if (e.key === "End") j = steps.length - 1;
        if (j !== null) { e.preventDefault(); select(steps[j].dataset.stage, true); }
      });
    });
    const m = location.hash.match(/^#stage-(\d+)$/);
    if (m && steps.some((s) => s.dataset.stage === m[1])) select(m[1]);
  });

  // nav dropdowns (disclosure pattern): click / Enter / Space toggles, Escape and outside click close
  const groups = [...document.querySelectorAll("[data-nav-group]")];
  const finePointer = window.matchMedia && matchMedia("(hover: hover) and (pointer: fine)").matches;
  const closeAll = (except) => groups.forEach((g) => {
    if (g === except) return;
    g.classList.remove("is-open");
    const b = g.querySelector(".nav-group-btn");
    if (b) b.setAttribute("aria-expanded", "false");
  });
  const openGroup = (g, btn) => {
    closeAll(g);
    g.classList.add("is-open");
    btn.setAttribute("aria-expanded", "true");
  };
  groups.forEach((g) => {
    const btn = g.querySelector(".nav-group-btn");
    const links = [...g.querySelectorAll(".nav-menu a")];
    const overview = g.getAttribute("data-nav-overview") || "";
    let lastTap = 0;
    if (finePointer) {
      // Desktop: hover opens dropdown; click parent goes to overview (if any).
      g.addEventListener("mouseenter", () => openGroup(g, btn));
      g.addEventListener("mouseleave", () => {
        g.classList.remove("is-open");
        btn.setAttribute("aria-expanded", "false");
      });
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (overview) { location.href = overview; return; }
        const open = !g.classList.contains("is-open");
        closeAll(g);
        g.classList.toggle("is-open", open);
        btn.setAttribute("aria-expanded", open ? "true" : "false");
      });
    } else {
      // Mobile: single tap toggles dropdown; double tap goes to overview.
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const now = Date.now();
        if (overview && now - lastTap < 450) {
          lastTap = 0;
          location.href = overview;
          return;
        }
        lastTap = now;
        const open = !g.classList.contains("is-open");
        closeAll(g);
        g.classList.toggle("is-open", open);
        btn.setAttribute("aria-expanded", open ? "true" : "false");
      });
    }
    btn.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && overview && !(e.altKey || e.metaKey || e.ctrlKey)) {
        // Enter → overview; ArrowDown still opens menu
        if (!e.shiftKey) { /* fall through if we want ArrowDown only for menu */ }
      }
      if (e.key === "ArrowDown" && links.length) {
        e.preventDefault();
        e.stopPropagation();
        openGroup(g, btn);
        links[0].focus();
      } else if (e.key === "Enter" && overview) {
        e.preventDefault();
        location.href = overview;
      }
    });
    g.addEventListener("keydown", (e) => {
      const i = links.indexOf(document.activeElement);
      if (e.key === "Escape") { closeAll(); btn.focus(); }
      else if (i >= 0 && e.key === "ArrowDown") { e.preventDefault(); links[(i + 1) % links.length].focus(); }
      else if (i >= 0 && e.key === "ArrowUp") { e.preventDefault(); (i === 0 ? btn : links[i - 1]).focus(); }
    });
    g.addEventListener("focusout", (e) => { if (!g.contains(e.relatedTarget)) { g.classList.remove("is-open"); btn.setAttribute("aria-expanded", "false"); } });
  });
  document.addEventListener("click", (e) => { if (!e.target.closest("[data-nav-group]")) closeAll(); });

  // archive tabs: 日报 / 周报 / 月报 (#daily / #weekly / #monthly)
  const archTabs = document.querySelector("[data-arch-tabs]");
  if (archTabs) {
    const tabs = [...archTabs.querySelectorAll("[data-arch-tab]")];
    const show = (id, push) => {
      if (!tabs.some((t) => t.dataset.archTab === id)) id = "daily";
      tabs.forEach((t) => { const on = t.dataset.archTab === id; t.setAttribute("aria-selected", on ? "true" : "false"); t.tabIndex = on ? 0 : -1; });
      document.querySelectorAll(".arch-panel").forEach((p) => { p.hidden = p.id !== id; });
      if (push) history.replaceState(null, "", "#" + id);
    };
    tabs.forEach((t, i) => {
      t.addEventListener("click", (e) => { e.preventDefault(); show(t.dataset.archTab, true); });
      t.addEventListener("keydown", (e) => {
        const j = e.key === "ArrowRight" ? (i + 1) % tabs.length : e.key === "ArrowLeft" ? (i - 1 + tabs.length) % tabs.length : null;
        if (j !== null) { e.preventDefault(); tabs[j].focus(); show(tabs[j].dataset.archTab, true); }
      });
    });
    show(location.hash.slice(1), false);
    window.addEventListener("hashchange", () => show(location.hash.slice(1), false));
  }

  // Beijing-time today / this week highlight for calendar blocks
  const bjDate = (d) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
  if (document.querySelector("[data-day],[data-wk]")) {
    const today = bjDate(new Date());
    const t = new Date(today + "T00:00:00Z");
    const mon = new Date(t.getTime() - ((t.getUTCDay() + 6) % 7) * 864e5).toISOString().slice(0, 10);
    document.querySelectorAll("[data-day]").forEach((el) => { el.classList.toggle("is-today", el.dataset.day === today); el.classList.toggle("is-past", el.dataset.day < today); });
    document.querySelectorAll("[data-wk]").forEach((el) => el.classList.toggle("is-this-week", el.dataset.wk === mon));
  }

  // macro calendar: views + filters
  const calBar = document.querySelector("[data-cal-toolbar]");
  if (calBar) {
    const state = { c: "", cat: "", imp: "" };
    const views = [...calBar.querySelectorAll("[data-cal-view]")];
    const evs = [...document.querySelectorAll("[data-cal-ev]")];
    const count = calBar.querySelector("[data-cal-count]");
    const rank = { high: 0, med: 1, low: 2 };
    const apply = () => {
      let n = 0;
      const seen = new Set();
      evs.forEach((el) => {
        const ok = (!state.c || el.dataset.c === state.c) && (!state.cat || el.dataset.cat === state.cat) && (!state.imp || rank[el.dataset.imp] <= rank[state.imp]);
        el.hidden = !ok;
        if (ok && el.closest('[data-view="list"]')) n++;
      });
      document.querySelectorAll('[data-view="list"] .cal-day').forEach((d) => { d.hidden = !d.querySelector("[data-cal-ev]:not([hidden])"); });
      document.querySelectorAll('[data-view="list"] .cal-week').forEach((w) => { w.hidden = !w.querySelector(".cal-day:not([hidden])"); });
      if (count) count.textContent = `${n} 项`;
    };
    calBar.querySelectorAll("[data-f]").forEach((b) => b.addEventListener("click", () => {
      state[b.dataset.f] = b.dataset.v;
      calBar.querySelectorAll(`[data-f="${b.dataset.f}"]`).forEach((x) => x.setAttribute("aria-pressed", x === b ? "true" : "false"));
      apply();
    }));
    const setView = (v) => {
      views.forEach((b) => b.setAttribute("aria-selected", b.dataset.calView === v ? "true" : "false"));
      document.querySelectorAll(".cal-view").forEach((p) => { p.hidden = p.dataset.view !== v; });
      try { localStorage.setItem("pn-cal-view", v); } catch (e) {}
    };
    views.forEach((b) => b.addEventListener("click", () => setView(b.dataset.calView)));
    let v0 = (location.hash.match(/^#view-(list|week|month)$/) || [])[1];
    try { v0 = v0 || localStorage.getItem("pn-cal-view"); } catch (e) {}
    if (v0 && views.some((b) => b.dataset.calView === v0)) setView(v0);
    apply();
    // #day-YYYY-MM-DD (from the home mini calendar): open the list view at that day
    const dm = location.hash.match(/^#day-(\d{4}-\d{2}-\d{2})$/);
    if (dm) {
      let el = document.querySelector(`[data-view="list"] .cal-day[data-day="${dm[1]}"]`);
      if (el) setView("list"); else { setView("month"); el = document.querySelector(`[data-view="month"] [data-day="${dm[1]}"]`); }
      if (el) { el.classList.add("is-target"); setTimeout(() => el.scrollIntoView({ block: "start" }), 50); }
    }
  }

  // Shared full-width time-series brush (Buffett-style), used by indicator + compare charts.
  function ensureTsBrush(wrap, canvasBox) {
    let host = wrap.querySelector("[data-ts-brush]");
    if (!host) {
      host = document.createElement("div");
      host.className = "bf-brush-wrap";
      host.setAttribute("data-ts-brush", "1");
      host.innerHTML = '<div class="bf-brush-canvas" data-ts-brush-canvas></div><p class="meta">拖动下方滑块选取时间范围（触摸可用）。</p>';
      canvasBox.insertAdjacentElement("afterend", host);
    }
    return host.querySelector("[data-ts-brush-canvas]");
  }

  function bindTsBrush(brushCanvas, opts) {
    if (!brushCanvas || brushCanvas.dataset.tsBrushBound === "1") return;
    brushCanvas.dataset.tsBrushBound = "1";
    let drag = null;
    const geom = () => {
      const BW = brushCanvas.clientWidth || 800, BH = 56, L = 8, R = 8, T = 8, B = 16;
      return { BW, BH, L, R, T, B, W: BW - L - R, H: BH - T - B };
    };
    const allTs = () => opts.getAllDates().map((d) => d.getTime()).filter((t) => !Number.isNaN(t)).sort((a, b) => a - b);
    const xOf = (t, g, t0, t1) => g.L + ((t - t0) / Math.max(1, t1 - t0)) * g.W;
    const tOf = (px, g, t0, t1) => t0 + ((px - g.L) / Math.max(1, g.W)) * (t1 - t0);
    const clientX = (ev, svg) => {
      const r = svg.getBoundingClientRect();
      const cx = (ev.touches && ev.touches[0] ? ev.touches[0].clientX : ev.clientX);
      return (cx - r.left) * (svg.viewBox.baseVal.width / r.width);
    };
    const drawBrush = () => {
      const times = allTs();
      if (times.length < 2) { brushCanvas.innerHTML = ""; return; }
      const g = geom();
      const t0 = times[0], t1 = times[times.length - 1];
      const win = opts.getWindow();
      let ws = win.start.getTime(), we = win.end.getTime();
      if (!(we > ws)) { we = t1; ws = t0; }
      ws = Math.max(t0, Math.min(ws, t1)); we = Math.max(ws, Math.min(we, t1));
      const left = xOf(ws, g, t0, t1), right = xOf(we, g, t0, t1);
      const spark = (opts.getSpark && opts.getSpark()) || [];
      let path = "";
      if (spark.length >= 2) {
        const ys = spark.map((p) => p[1]);
        let lo = Math.min.apply(null, ys), hi = Math.max.apply(null, ys);
        if (lo === hi) { lo -= 1; hi += 1; }
        path = spark.map((p, i) => {
          const x = xOf(p[0].getTime(), g, t0, t1);
          const y = g.T + (1 - (p[1] - lo) / (hi - lo)) * g.H;
          return (i ? "L" : "M") + x.toFixed(1) + "," + y.toFixed(1);
        }).join("");
      }
      const y0 = new Date(t0).getFullYear(), y1y = new Date(t1).getFullYear();
      const step = Math.max(1, Math.ceil((y1y - y0 + 1) / 6));
      let ticks = "";
      for (let yr = y0; yr <= y1y; yr += step) {
        const tt = new Date(yr, 0, 1).getTime();
        if (tt < t0 || tt > t1) continue;
        ticks += '<text x="' + xOf(tt, g, t0, t1).toFixed(1) + '" y="' + (g.BH - 2) + '" text-anchor="middle">' + yr + "</text>";
      }
      brushCanvas.innerHTML = '<svg viewBox="0 0 ' + g.BW + " " + g.BH + '" width="100%" height="' + g.BH + '" class="bf-brush-svg">'
        + '<rect class="bf-brush-track" x="' + g.L + '" y="' + g.T + '" width="' + g.W + '" height="' + g.H + '"/>'
        + (path ? '<path class="bf-brush-line" stroke="currentColor" d="' + path + '"/>' : "")
        + '<rect class="bf-brush-dim" x="' + g.L + '" y="' + g.T + '" width="' + Math.max(0, left - g.L).toFixed(1) + '" height="' + g.H + '"/>'
        + '<rect class="bf-brush-dim" x="' + right.toFixed(1) + '" y="' + g.T + '" width="' + Math.max(0, (g.L + g.W) - right).toFixed(1) + '" height="' + g.H + '"/>'
        + '<rect class="bf-brush-sel" data-ts-brush-sel="1" x="' + left.toFixed(1) + '" y="' + g.T + '" width="' + Math.max(2, right - left).toFixed(1) + '" height="' + g.H + '"/>'
        + '<rect class="bf-brush-handle" data-ts-brush-handle="start" x="' + (left - 4).toFixed(1) + '" y="' + (g.T - 2) + '" width="8" height="' + (g.H + 4) + '" rx="2"/>'
        + '<rect class="bf-brush-handle" data-ts-brush-handle="end" x="' + (right - 4).toFixed(1) + '" y="' + (g.T - 2) + '" width="8" height="' + (g.H + 4) + '" rx="2"/>'
        + '<g class="bf-brush-ticks">' + ticks + "</g></svg>";
    };
    const onMove = (ev) => {
      if (!drag) return;
      ev.preventDefault();
      const svg = brushCanvas.querySelector("svg"); if (!svg) return;
      const times = allTs(); if (times.length < 2) return;
      const g = geom(); const t0 = times[0], t1 = times[times.length - 1];
      const t = Math.max(t0, Math.min(t1, tOf(clientX(ev, svg), g, t0, t1)));
      let ws = drag.ws, we = drag.we;
      if (drag.mode === "start") ws = Math.min(t, we - 86400000);
      else if (drag.mode === "end") we = Math.max(t, ws + 86400000);
      else {
        const dt = t - drag.originT;
        ws = drag.ws0 + dt; we = drag.we0 + dt;
        if (ws < t0) { we += t0 - ws; ws = t0; }
        if (we > t1) { ws -= we - t1; we = t1; }
      }
      drag.ws = ws; drag.we = we;
      opts.setWindow(new Date(ws), new Date(we));
      drawBrush();
    };
    const onUp = () => { drag = null; };
    brushCanvas.addEventListener("pointerdown", (ev) => {
      const t = ev.target;
      if (!t || !t.getAttribute) return;
      const svg = brushCanvas.querySelector("svg"); if (!svg) return;
      const times = allTs(); if (times.length < 2) return;
      const g = geom(); const t0 = times[0], t1 = times[times.length - 1];
      const win = opts.getWindow();
      const handle = t.getAttribute("data-ts-brush-handle");
      const isSel = t.getAttribute("data-ts-brush-sel");
      const curT = tOf(clientX(ev, svg), g, t0, t1);
      if (handle === "start") drag = { mode: "start", ws: win.start.getTime(), we: win.end.getTime() };
      else if (handle === "end") drag = { mode: "end", ws: win.start.getTime(), we: win.end.getTime() };
      else if (isSel) drag = { mode: "span", originT: curT, ws0: win.start.getTime(), we0: win.end.getTime(), ws: win.start.getTime(), we: win.end.getTime() };
      else {
        drag = { mode: "end", ws: win.start.getTime(), we: win.end.getTime() };
        onMove(ev);
      }
      try { brushCanvas.setPointerCapture(ev.pointerId); } catch (e) {}
    });
    brushCanvas.addEventListener("pointermove", onMove);
    brushCanvas.addEventListener("pointerup", onUp);
    brushCanvas.addEventListener("pointercancel", onUp);
    brushCanvas._tsDrawBrush = drawBrush;
    drawBrush();
  }

  // indicator detail chart: range buttons + Buffett-style brush, plain SVG
  document.querySelectorAll("[data-ind-chart]").forEach((wrap) => {
    const box = wrap.querySelector("[data-chart-canvas]");
    let data;
    try { data = JSON.parse(wrap.querySelector("[data-chart-data]").textContent); } catch (e) { return; }
    // initial state follows the buttons marked aria-pressed (fallback: 5Y / headline / first series)
    const pr = wrap.querySelector("[data-range][aria-pressed='true']"), ps = wrap.querySelector("[data-series][aria-pressed='true']");
    const state = { range: pr ? pr.dataset.range : "5", series: ps ? ps.dataset.series : (data.series.headline ? "headline" : Object.keys(data.series)[0]), custom: null };
    const brushCanvas = ensureTsBrush(wrap, box);
    const toDate = (s) => { if (/^\d{4}$/.test(s)) return new Date(+s, 11, 31); const q = s.match(/^(\d{4})-Q(\d)$/); if (q) return new Date(+q[1], q[2] * 3 - 3, 1); return new Date(s.length === 7 ? s + "-01" : s); };
    const fmt = (v) => Math.abs(v) >= 1000 ? v.toLocaleString("en-US", { maximumFractionDigits: 0 }) : Math.abs(v) >= 100 ? v.toFixed(1) : v.toFixed(2);
    const draw = () => {
      const all = (data.series[state.series] || []).map(([d, v]) => [toDate(d), v, d]);
      if (!all.length) { box.innerHTML = "<p class='note'>暂无数据</p>"; return; }
      const end = all[all.length - 1][0];
      let pts;
      if (state.custom) pts = all.filter((p) => p[0] >= state.custom.start && p[0] <= state.custom.end);
      else pts = state.range === "max" ? all : all.filter((p) => p[0] >= new Date(end.getFullYear() - +state.range, end.getMonth(), end.getDate()));
      if (!pts.length) pts = all.slice(-2);
      const W = box.clientWidth || 800, H = 300, L = 54, R = 14, T = 14, B = 28;
      const isLog = !!((data.log || {})[state.series]) && pts.every((p) => p[1] > 0);
      const tf = (v) => isLog ? Math.log10(v) : v, inv = (v) => isLog ? Math.pow(10, v) : v;
      let lo = Math.min(...pts.map((p) => tf(p[1]))), hi = Math.max(...pts.map((p) => tf(p[1])));
      const bands = (data.bands || {})[state.series] || [];
      bands.forEach(([bv]) => { if (bv > 0 || !isLog) { lo = Math.min(lo, tf(bv)); hi = Math.max(hi, tf(bv)); } });
      if (lo === hi) { lo -= 1; hi += 1; }
      const pad = (hi - lo) * 0.06; lo -= pad; hi += pad;
      const t0 = pts[0][0].getTime(), t1 = Math.max(pts[pts.length - 1][0].getTime(), t0 + 1);
      const x = (t) => L + (t - t0) / (t1 - t0) * (W - L - R);
      const y = (v) => T + (hi - tf(v)) / (hi - lo) * (H - T - B);
      const path = pts.map((p, i) => (i ? "L" : "M") + x(p[0].getTime()).toFixed(1) + "," + y(p[1]).toFixed(1)).join("");
      let grid = "";
      for (let k = 0; k <= 4; k++) { const v = inv(lo + (hi - lo) * k / 4); grid += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${fmt(v)}</text>`; }
      bands.forEach(([bv, bl]) => { grid += `<line class="band" x1="${L}" x2="${W - R}" y1="${y(bv)}" y2="${y(bv)}"/><text class="band-t" x="${W - R - 4}" y="${y(bv) - 4}" text-anchor="end">${bl}</text>`; });
      const y0 = pts[0][0].getFullYear(), y1 = pts[pts.length - 1][0].getFullYear();
      const stepY = Math.max(1, Math.ceil((y1 - y0 + 1) / 8));
      let xl = "";
      if (y1 - y0 >= 1) { for (let yr = y0 + 1; yr <= y1; yr += stepY) { const t = new Date(yr, 0, 1).getTime(); if (t >= t0) xl += `<text x="${x(t)}" y="${H - 8}" text-anchor="middle">${yr}</text><line class="vx" x1="${x(t)}" x2="${x(t)}" y1="${T}" y2="${H - B}"/>`; } }
      else { xl = `<text x="${L}" y="${H - 8}">${pts[0][2]}</text><text x="${W - R}" y="${H - 8}" text-anchor="end">${pts[pts.length - 1][2]}</text>`; }
      const zero = !isLog && lo < 0 && hi > 0 ? `<line class="zero" x1="${L}" x2="${W - R}" y1="${y(0)}" y2="${y(0)}"/>` : "";
      const unit = (data.units || {})[state.series] || "";
      box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}"><g class="grid">${grid}${xl}</g>${zero}<path class="line" d="${path}"/><g class="hover" visibility="hidden"><line class="hx" y1="${T}" y2="${H - B}"/><circle r="4"/><text class="ht" y="${T + 12}"></text></g><rect class="hit" x="${L}" y="${T}" width="${W - L - R}" height="${H - T - B}" fill="transparent"/></svg>`;
      const svg = box.querySelector("svg"), hov = svg.querySelector(".hover"), hit = svg.querySelector(".hit");
      const move = (ev) => {
        const r = svg.getBoundingClientRect(); const px = (ev.touches ? ev.touches[0].clientX : ev.clientX) - r.left;
        const t = t0 + (px * W / r.width - L) / (W - L - R) * (t1 - t0);
        let best = 0; pts.forEach((p, i) => { if (Math.abs(p[0] - t) < Math.abs(pts[best][0] - t)) best = i; });
        const p = pts[best], cx = x(p[0].getTime()), cy = y(p[1]);
        hov.setAttribute("visibility", "visible");
        hov.querySelector("line").setAttribute("x1", cx); hov.querySelector("line").setAttribute("x2", cx);
        hov.querySelector("circle").setAttribute("cx", cx); hov.querySelector("circle").setAttribute("cy", cy);
        const tx = hov.querySelector("text"); tx.textContent = `${p[2]}  ${fmt(p[1])} ${unit}`;
        tx.setAttribute("x", cx > W / 2 ? cx - 8 : cx + 8); tx.setAttribute("text-anchor", cx > W / 2 ? "end" : "start");
      };
      hit.addEventListener("mousemove", move); hit.addEventListener("touchmove", move, { passive: true });
      hit.addEventListener("mouseleave", () => hov.setAttribute("visibility", "hidden"));
      if (brushCanvas && brushCanvas._tsDrawBrush) brushCanvas._tsDrawBrush();
    };
    bindTsBrush(brushCanvas, {
      getAllDates: () => (data.series[state.series] || []).map(([d]) => toDate(d)),
      getSpark: () => (data.series[state.series] || []).map(([d, v]) => [toDate(d), v]),
      getWindow: () => {
        const all = (data.series[state.series] || []).map(([d, v]) => [toDate(d), v]);
        if (!all.length) return { start: new Date(), end: new Date() };
        const end = all[all.length - 1][0];
        if (state.custom) return state.custom;
        if (state.range === "max") return { start: all[0][0], end };
        return { start: new Date(end.getFullYear() - +state.range, end.getMonth(), end.getDate()), end };
      },
      setWindow: (start, end) => {
        state.custom = { start, end };
        wrap.querySelectorAll("[data-range]").forEach((x) => x.setAttribute("aria-pressed", "false"));
        draw();
      }
    });
    wrap.querySelectorAll("[data-range]").forEach((b) => b.addEventListener("click", () => {
      state.range = b.dataset.range; state.custom = null; wrap.querySelectorAll("[data-range]").forEach((x) => x.setAttribute("aria-pressed", x === b ? "true" : "false")); draw();
    }));
    wrap.querySelectorAll("[data-series]").forEach((b) => b.addEventListener("click", () => {
      state.series = b.dataset.series; wrap.querySelectorAll("[data-series]").forEach((x) => x.setAttribute("aria-pressed", x === b ? "true" : "false")); draw();
    }));
    draw();
    let rt; window.addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(draw, 150); });
  });

  // cross-economy comparison chart: one indicator, many economies
  document.querySelectorAll("[data-cmp-chart]").forEach((wrap) => {
    const box = wrap.querySelector("[data-chart-canvas]");
    let data;
    try { data = JSON.parse(wrap.querySelector("[data-chart-data]").textContent); } catch (e) { return; }
    const COLORS = ["#5b9cff", "#ff6b6b", "#ffd166", "#06d6a0", "#c77dff", "#f78c40", "#4cc9f0", "#a3be8c", "#e5989b"];
    wrap.querySelectorAll(".cmp-key i").forEach((i) => { i.style.background = COLORS[+i.dataset.color % COLORS.length]; });
    const st = { ind: data.indicators[0].id, range: "20", off: new Set(), custom: null };
    const brushCanvas = ensureTsBrush(wrap, box);
    const toDate = (s) => (/^\d{4}$/.test(s) ? new Date(+s, 6, 1) : new Date(s.length === 7 ? s + "-01" : s));
    const fmt = (v) => Math.abs(v) >= 1000 ? v.toLocaleString("en-US", { maximumFractionDigits: 0 }) : v.toFixed(2);
    const draw = () => {
      const ind = data.indicators.find((x) => x.id === st.ind);
      const lines = [];
      data.economies.forEach((e, n) => {
        if (st.off.has(e.id)) return;
        const s = (ind.series[e.id] || []).map(([d, v]) => [toDate(d), v, d]);
        if (s.length) lines.push({ e, n, s });
      });
      if (!lines.length) { box.innerHTML = "<p class='note'>所选经济体没有该指标的数据</p>"; return; }
      const end = new Date(Math.max(...lines.map((l) => l.s[l.s.length - 1][0].getTime())));
      const startAll = new Date(Math.min(...lines.map((l) => l.s[0][0].getTime())));
      let from = null, to = end;
      if (st.custom) { from = st.custom.start; to = st.custom.end; }
      else if (st.range !== "max") from = new Date(end.getFullYear() - +st.range, end.getMonth(), 1);
      lines.forEach((l) => { l.p = from ? l.s.filter((x) => x[0] >= from && x[0] <= to) : l.s; });
      const all = lines.flatMap((l) => l.p);
      if (!all.length) { box.innerHTML = "<p class='note'>该时间范围内没有数据</p>"; return; }
      const W = box.clientWidth || 800, H = 340, L = 56, R = 14, T = 14, B = 28;
      let lo = Math.min(...all.map((p) => p[1])), hi = Math.max(...all.map((p) => p[1]));
      if (lo === hi) { lo -= 1; hi += 1; }
      const pad = (hi - lo) * 0.05; lo -= pad; hi += pad;
      const t0 = Math.min(...all.map((p) => p[0].getTime())), t1 = Math.max(t0 + 1, ...all.map((p) => p[0].getTime()));
      const x = (t) => L + (t - t0) / (t1 - t0) * (W - L - R), y = (v) => T + (hi - v) / (hi - lo) * (H - T - B);
      let g = "";
      for (let k = 0; k <= 4; k++) { const v = lo + (hi - lo) * k / 4; g += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${fmt(v)}</text>`; }
      const y0 = new Date(t0).getFullYear(), y1 = new Date(t1).getFullYear(), step = Math.max(1, Math.ceil((y1 - y0 + 1) / 8));
      for (let yr = y0 + 1; yr <= y1; yr += step) { const t = new Date(yr, 0, 1).getTime(); g += `<text x="${x(t)}" y="${H - 8}" text-anchor="middle">${yr}</text><line class="vx" x1="${x(t)}" x2="${x(t)}" y1="${T}" y2="${H - B}"/>`; }
      const zero = lo < 0 && hi > 0 ? `<line class="zero" x1="${L}" x2="${W - R}" y1="${y(0)}" y2="${y(0)}"/>` : "";
      const paths = lines.map((l) => `<path fill="none" stroke-width="1.8" stroke="${COLORS[l.n % COLORS.length]}" d="${l.p.map((p, i) => (i ? "L" : "M") + x(p[0].getTime()).toFixed(1) + "," + y(p[1]).toFixed(1)).join("")}"/>`).join("");
      box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}"><g class="grid">${g}</g>${zero}${paths}<g class="hover" visibility="hidden"><line class="hx" y1="${T}" y2="${H - B}"/><text class="ht" y="${T + 12}"></text></g><rect class="hit" x="${L}" y="${T}" width="${W - L - R}" height="${H - T - B}" fill="transparent"/></svg>`;
      const svg = box.querySelector("svg"), hov = svg.querySelector(".hover"), hit = svg.querySelector(".hit");
      hit.addEventListener("mousemove", (ev) => {
        const r = svg.getBoundingClientRect(), t = t0 + ((ev.clientX - r.left) * W / r.width - L) / (W - L - R) * (t1 - t0);
        const bits = lines.map((l) => { let b = l.p[0]; l.p.forEach((p) => { if (Math.abs(p[0] - t) < Math.abs(b[0] - t)) b = p; }); return [l.e.zh, b]; });
        const cx = x(t); hov.setAttribute("visibility", "visible");
        hov.querySelector("line").setAttribute("x1", cx); hov.querySelector("line").setAttribute("x2", cx);
        const tx = hov.querySelector("text"); tx.textContent = bits.map(([n, b]) => `${n} ${fmt(b[1])} (${b[2]})`).join(" · ");
        tx.setAttribute("x", L + 4); tx.setAttribute("text-anchor", "start");
      });
      hit.addEventListener("mouseleave", () => hov.setAttribute("visibility", "hidden"));
      if (brushCanvas && brushCanvas._tsDrawBrush) brushCanvas._tsDrawBrush();
    };
    bindTsBrush(brushCanvas, {
      getAllDates: () => {
        const ind = data.indicators.find((x) => x.id === st.ind);
        const out = [];
        data.economies.forEach((e) => {
          if (st.off.has(e.id)) return;
          (ind.series[e.id] || []).forEach(([d]) => out.push(toDate(d)));
        });
        return out;
      },
      getSpark: () => {
        const ind = data.indicators.find((x) => x.id === st.ind);
        for (const e of data.economies) {
          if (st.off.has(e.id)) continue;
          const s = ind.series[e.id] || [];
          if (s.length) return s.map(([d, v]) => [toDate(d), v]);
        }
        return [];
      },
      getWindow: () => {
        const ind = data.indicators.find((x) => x.id === st.ind);
        const lines = [];
        data.economies.forEach((e) => {
          if (st.off.has(e.id)) return;
          const s = (ind.series[e.id] || []).map(([d, v]) => [toDate(d), v]);
          if (s.length) lines.push(s);
        });
        if (!lines.length) return { start: new Date(), end: new Date() };
        const end = new Date(Math.max(...lines.map((s) => s[s.length - 1][0].getTime())));
        const startAll = new Date(Math.min(...lines.map((s) => s[0][0].getTime())));
        if (st.custom) return st.custom;
        if (st.range === "max") return { start: startAll, end };
        return { start: new Date(end.getFullYear() - +st.range, end.getMonth(), 1), end };
      },
      setWindow: (start, end) => {
        st.custom = { start, end };
        wrap.querySelectorAll("[data-range]").forEach((x) => x.setAttribute("aria-pressed", "false"));
        draw();
      }
    });
    wrap.querySelectorAll("[data-cmp-ind]").forEach((b) => b.addEventListener("click", () => {
      st.ind = b.dataset.cmpInd; wrap.querySelectorAll("[data-cmp-ind]").forEach((z) => z.setAttribute("aria-pressed", z === b ? "true" : "false")); draw();
    }));
    wrap.querySelectorAll("[data-range]").forEach((b) => b.addEventListener("click", () => {
      st.range = b.dataset.range; st.custom = null; wrap.querySelectorAll("[data-range]").forEach((z) => z.setAttribute("aria-pressed", z === b ? "true" : "false")); draw();
    }));
    wrap.querySelectorAll("[data-cmp-econ]").forEach((c) => c.addEventListener("change", () => { c.checked ? st.off.delete(c.dataset.cmpEcon) : st.off.add(c.dataset.cmpEcon); draw(); }));
    draw();
    let rt; window.addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(draw, 150); });
  });

  // Sticky header height changes when the nav wraps. Sections and the TOC read --header-h.
  const header = document.querySelector(".header");
  const syncHeader = () => {
    if (!header) return 0;
    const h = Math.ceil(header.getBoundingClientRect().height);
    if (h > 0) root.style.setProperty("--header-h", h + "px");
    return h;
  };
  syncHeader();
  if (header && "ResizeObserver" in window) new ResizeObserver(syncHeader).observe(header);

  // daily TOC scroll-spy
  const toc = document.querySelector(".toc");
  if (toc && "IntersectionObserver" in window) {
    const links = new Map([...toc.querySelectorAll("a[href^='#']")].map((a) => [a.getAttribute("href").slice(1), a]));
    const visible = new Set();
    const onSpy = (entries) => {
      entries.forEach((e) => { if (e.isIntersecting) visible.add(e.target.id); else visible.delete(e.target.id); });
      const first = [...links.keys()].find((id) => visible.has(id));
      if (!first) return;
      links.forEach((a, id) => a.classList.toggle("is-current", id === first));
      const cur = links.get(first);
      // Scroll only the sticky chip row. scrollIntoView here also moves the page and hitches touch scrolling.
      if (cur && getComputedStyle(toc).flexDirection === "row") {
        const c = toc.getBoundingClientRect(), r = cur.getBoundingClientRect();
        if (r.left < c.left || r.right > c.right) toc.scrollLeft += r.left - c.left - (c.width - r.width) / 2;
      }
    };
    const spyMargin = () => {
      const n = parseFloat(getComputedStyle(root).getPropertyValue("--header-h"));
      const headerH = Number.isFinite(n) ? Math.ceil(n) : 120;
      const row = getComputedStyle(toc).flexDirection === "row";
      const top = headerH + (row ? Math.ceil(toc.getBoundingClientRect().height) : 0) + 8;
      return `-${top}px 0px -55% 0px`;
    };
    let io = null;
    const watch = () => {
      if (io) io.disconnect();
      io = new IntersectionObserver(onSpy, { rootMargin: spyMargin() });
      links.forEach((_, id) => { const el = document.getElementById(id); if (el) io.observe(el); });
    };
    watch();
    let spyWidth = window.innerWidth;
    window.addEventListener("resize", () => {
      if (window.innerWidth === spyWidth) return;
      spyWidth = window.innerWidth;
      watch();
    });
  }
})();

// ===== round 13: global search, up/down color convention, back-to-top, sticky tables =====
(() => {
  const root = document.documentElement;
  const curDomain = document.body.getAttribute("data-domain") || "ai";
  const domainLabel = (id) => {
    const link = document.querySelector('.domain-switch a[data-domain="' + id + '"]');
    if (link && link.textContent.trim()) return link.textContent.trim();
    if (id === curDomain) return document.body.getAttribute("data-domain-name") || id;
    return id;
  };


  // --- back to top ---
  const top = document.querySelector("[data-back-top]");
  if (top) {
    const onScroll = () => top.classList.toggle("is-on", window.scrollY > 600);
    window.addEventListener("scroll", onScroll, { passive: true }); onScroll();
    top.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));
  }

  // --- tall tables get a bounded scroll box so the sticky header works ---
  document.querySelectorAll(".table-wrap").forEach((w) => { if (w.querySelectorAll("tbody tr").length > 14) w.classList.add("is-tall"); });

  // --- global search ---
  const dlg = document.querySelector("[data-search-dialog]");
  if (!dlg) return;
  const input = dlg.querySelector("input[type=search]");
  const out = dlg.querySelector("[data-search-results]");
  const scopeBtns = [...dlg.querySelectorAll("[data-scope]")];
  let index = null, loading = null, scope = "all", active = -1, flat = [];
  const esc = (s) => String(s || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const load = () => loading || (loading = fetch(dlg.getAttribute("data-index"), { cache: "no-cache" }).then((r) => r.json()).then((j) => {
    index = j; index.items.forEach((e) => { e._t = (e.t || "").toLowerCase(); e._s = (e.s || "").toLowerCase(); }); return j;
  }).catch(() => { out.innerHTML = '<p class="sr-empty">搜索索引加载失败，请刷新重试。</p>'; }));
  const hl = (s, terms) => {
    let h = esc(s);
    terms.forEach((t) => { if (t) h = h.replace(new RegExp(t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "ig"), (m) => `<mark>${m}</mark>`); });
    return h;
  };

  const queryIntent = (q) => {
    const t = (q || "").toLowerCase().trim();
    if (/^cve-\d{4}-\d+/.test(t)) return "vuln";
    if (/\b(cpi|ppi|pce|gdp|pmi|nfp|hicp|unrate|payrolls?)\b/.test(t) || /消费者物价|采购经理|非农|同比/.test(t)) return "indicator";
    if (/\b(nginx|openssl|clamav|openjdk|kubernetes|apache)\b/.test(t) || /漏洞|修复/.test(t)) return "vuln";
    if (/\b(chatgpt|claude|gemini|grok|deepseek|cursor|copilot|midjourney|perplexity|llama|qwen)\b/.test(t)
        || /豆包|通义|智谱|讯飞|可灵|即梦/.test(t)) return "product";
    return "general";
  };
  const intentBoost = (intent, e) => {
    const u = e.u || "";
    if (intent === "indicator") {
      if (e.k === "指标") return 90;
      if (u.indexOf("/calendar") >= 0) return 80;
    }
    if (intent === "product") {
      if (u.indexOf("/catalog/products") >= 0) return 90;
      if (e.k === "知识" && (u.indexOf("/catalog/") >= 0 || u.indexOf("/ai/catalog/") >= 0)) return 40;
    }
    if (intent === "vuln") {
      if (e.k === "漏洞" || u.indexOf("/vulns") >= 0 || u.indexOf("/alerts") >= 0) return 90;
      if (e.k === "日报条目") return 0;
    }
    return 0;
  };
    const search = (q) => {
    const terms = q.toLowerCase().split(/\s+/).filter(Boolean).map((t) => esc(t));
    const raw = q.toLowerCase().split(/\s+/).filter(Boolean);
    if (!raw.length || !index) return [[], []];
    const intent = queryIntent(q);
    const res = [];
    for (const e of index.items) {
      if (scope !== "all" && e.d !== scope) continue;
      let sc = 0, ok = true;
      for (const t of raw) {
        const ti = e._t.indexOf(t);
        if (ti === 0) sc += e._t === t ? 120 : 60;
        else if (ti > 0) sc += 35;
        else if (e._s.indexOf(t) >= 0) sc += 8;
        else { ok = false; break; }
      }
      if (!ok) continue;
      if (e.d === curDomain) sc += 4;
      sc -= Math.min(e.t.length, 60) / 30;
      sc += intentBoost(intent, e);
      res.push([sc, e]);
    }
    res.sort((a, b) => b[0] - a[0]);
    return [res.slice(0, 80).map((r) => r[1]), terms];
  };
  const render = () => {
    const q = input.value.trim();
    if (!q) { out.innerHTML = '<p class="sr-empty">输入关键词：页面、指标（如 CPI、10年期）、标的（如 NVDA、腾讯）、国家、议题、关键词、事件、日报条目。<br>快捷键 <kbd>⌘</kbd>/<kbd>Ctrl</kbd>+<kbd>K</kbd> 打开，<kbd>↑</kbd><kbd>↓</kbd> 选择，<kbd>Enter</kbd> 打开。</p>'; flat = []; return; }
    if (!index) { out.innerHTML = '<p class="sr-empty">正在加载索引…</p>'; load().then(render); return; }
    const [items, terms] = search(q);
    if (!items.length) { out.innerHTML = `<p class="sr-empty">没有找到「${esc(q)}」。试试更短的词或切换范围。</p>`; flat = []; return; }
    const groups = new Map();
    items.forEach((e) => { if (!groups.has(e.k)) groups.set(e.k, []); groups.get(e.k).push(e); });
    const order = index.types || [];
    const keys = [...groups.keys()].sort((a, b) => {
      const ba = groups.get(a)[0], bb = groups.get(b)[0];
      return items.indexOf(ba) - items.indexOf(bb) || order.indexOf(a) - order.indexOf(b);
    });
    flat = []; let html = "";
    keys.forEach((k) => {
      const list = groups.get(k).slice(0, 8);
      html += `<div class="sr-group"><p class="sr-type">${esc(k)} <span>${groups.get(k).length}</span></p><ul>`;
      list.forEach((e) => {
        const i = flat.push(e) - 1;
        html += `<li><a class="sr-item" href="${esc(e.u)}" data-i="${i}"><span class="sr-dom d-${esc(e.d)}">${esc(domainLabel(e.d))}</span><b>${hl(e.t, terms)}</b>${e.s ? `<small>${hl(e.s, terms)}</small>` : ""}</a></li>`;
      });
      html += "</ul></div>";
    });
    out.innerHTML = html; active = -1; move(0);
  };
  const move = (d) => {
    const els = out.querySelectorAll(".sr-item");
    if (!els.length) return;
    active = Math.max(0, Math.min(els.length - 1, active + d));
    els.forEach((el, i) => el.classList.toggle("is-active", i === active));
    els[active].scrollIntoView({ block: "nearest" });
  };
  const open = () => {
    if (typeof dlg.showModal === "function") { if (!dlg.open) dlg.showModal(); } else dlg.setAttribute("open", "");
    load(); setTimeout(() => { input.focus(); input.select(); }, 0); render();
  };
  const close = () => { if (dlg.open && dlg.close) dlg.close(); else dlg.removeAttribute("open"); };
  document.querySelectorAll("[data-search-open]").forEach((b) => b.addEventListener("click", open));
  dlg.querySelectorAll("[data-search-close]").forEach((b) => b.addEventListener("click", close));
  dlg.addEventListener("click", (e) => { if (e.target === dlg) close(); });
  let t; input.addEventListener("input", () => { clearTimeout(t); t = setTimeout(render, 80); });
  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") { e.preventDefault(); move(1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); move(-1); }
    else if (e.key === "Enter") { const el = out.querySelectorAll(".sr-item")[active]; if (el) { e.preventDefault(); location.href = el.getAttribute("href"); close(); } }
  });
  scopeBtns.forEach((b) => b.addEventListener("click", () => {
    scope = b.dataset.scope; scopeBtns.forEach((x) => x.setAttribute("aria-pressed", x === b ? "true" : "false")); render(); input.focus();
  }));
  out.addEventListener("click", (e) => { const a = e.target.closest(".sr-item"); if (a) close(); });
  document.addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && (e.key === "k" || e.key === "K")) { e.preventDefault(); dlg.open ? close() : open(); }
    else if (e.key === "/" && !dlg.open && !/^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || "")) { e.preventDefault(); open(); }
  });
  const q0 = new URLSearchParams(location.search).get("q");
  // The vulnerability library uses ?q= for its own filter. Don't cover that page with the site search.
  if (q0 && !document.querySelector("[data-vuln-library]")) { input.value = q0; open(); }
})();

// ===== round 16: intraday prices from justinchou/personal-news-data (same-origin /live/prices.json) =====
(() => {
  const els = document.querySelectorAll("[data-live-key]");
  const panel = document.querySelector("[data-live-panel]");
  if (!els.length && !panel) return;
  const root = document.documentElement;
  const en = () => root.getAttribute("data-lang-mode") === "orig";
  const L = (zh, e) => (en() ? e : zh);
  const GROUPS = { us_equity: ["美股", "US stocks"], hk_equity: ["港股", "Hong Kong"], cn_equity: ["A 股", "China A-shares"], futures_fx: ["期货 / 汇率", "Futures / FX"], crypto: ["加密货币", "Crypto"] };
  const CB = { btc: "BTC-USD", eth: "ETH-USD" };
  let doc = null;
  const browserCrypto = {};
  const hm = (iso) => { if (!iso) return "—"; const d = new Date(iso); if (isNaN(d)) return "—";
    const p = new Intl.DateTimeFormat("zh-CN", { timeZone: "Asia/Shanghai", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(d);
    const g = (t) => (p.find((x) => x.type === t) || {}).value;
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai" }).format(new Date()).slice(5);
    const md = `${g("month")}-${g("day")}`;
    return (md === today ? "" : md + " ") + `${g("hour")}:${g("minute")}`; };
  const bjLabel = () => L("北京时间", "Beijing time");
  const fmtNum = (v) => (v == null ? "—" : Number(v).toLocaleString("en-US", { minimumFractionDigits: v >= 1000 ? 2 : (v < 10 ? 4 : 2), maximumFractionDigits: v < 10 ? 4 : 2 }));
  const quote = (k) => browserCrypto[k] || (doc && doc.quotes && doc.quotes[k]);
  const srcInfo = (q) => { const s = ((doc && doc.sources) || {})[q.source] || {}; return { name: L(s.name || q.source, s.name_en || q.source), delay: L(s.delay || "", s.delay_en || ""), url: s.url }; };
  const render = () => {
    els.forEach((el) => {
      const q = quote(el.dataset.liveKey); if (!q) return;
      const f = el.dataset.liveField;
      if (f === "price") {
        el.textContent = fmtNum(q.price);
        let tag = el.nextElementSibling && el.nextElementSibling.classList.contains("live-tag") ? el.nextElementSibling : null;
        if (!tag) { tag = document.createElement("small"); tag.className = "live-tag"; el.after(tag); }
        tag.textContent = hm(q.quote_time);
        if (el.dataset.liveRole === "last") {
          tag.textContent = `${hm(q.quote_time)} ${L("盘中/夜盘最新", "intraday / overnight")}`;
          tag.title = L("腾讯行情最新价，含夜盘、盘前、盘后；数据源未区分官方收盘。官方收盘见同行「官方收盘」。21:00–24:00 美东的成交属于下一交易日，1 日涨跌以数据源前收为准。",
            "Tencent last quote, including overnight, pre-market and after-hours; the source does not flag the official close. Official close is shown on the same row. 21:00–24:00 ET trades belong to the next session; the 1-day change uses the source previous close.");
        } else {
          tag.title = `${L("行情时间", "Quote time")} ${hm(q.quote_time)} ${bjLabel()} · ${srcInfo(q).name} · ${L("延迟", "delay")}: ${srcInfo(q).delay}`;
        }
      } else if (f === "pct" && q.change_pct != null) {
        el.innerHTML = ""; const s = document.createElement("span");
        s.className = q.change_pct > 0 ? "is-up" : (q.change_pct < 0 ? "is-down" : "");
        s.textContent = (q.change_pct > 0 ? "+" : "") + q.change_pct.toFixed(1) + "%" + (q.change_basis === "24h" ? L("（24 小时）", " (24h)") : "");
        el.appendChild(s);
      } else if (f === "asof") {
        const si = srcInfo(q);
        el.textContent = `${hm(q.quote_time)} ${bjLabel()}`;
        const sm = document.createElement("small"); sm.className = "meta live-src";
        sm.textContent = `${L("来源", "source")}: ${si.name} · ${L("延迟", "delay")}: ${si.delay}`;
        el.appendChild(sm);
      }
    });
    if (doc) document.querySelectorAll("[data-live-market]").forEach((b) => {
      const g = (doc.groups || {})[b.dataset.liveMarket]; if (!g) return;
      b.textContent = g.open ? L("交易中", "Open") : L("休市", "Closed");
      b.classList.toggle("tag-ok", !!g.open); b.hidden = false;
    });
    if (panel && doc) {
      const box = panel.querySelector("[data-live-groups]"); box.innerHTML = "";
      Object.entries(doc.groups || {}).sort((x, y) => Object.keys(GROUPS).indexOf(x[0]) - Object.keys(GROUPS).indexOf(y[0])).forEach(([gid, g]) => {
        const s = ((doc.sources || {})[g.source]) || {};
        const live = gid === "crypto" && Object.keys(browserCrypto).length;
        const row = document.createElement("div"); row.className = "live-group";
        const state = g.open ? L("交易中", "Open") : (g.next_open_bj ? L(`休市 · 下次开盘 ${g.next_open_bj.slice(5)}`, `Closed · opens ${g.next_open_bj.slice(5)}`) : L("休市", "Closed"));
        const asof = live ? hm(new Date().toISOString()) : hm(g.fetched_at);
        row.innerHTML = `<b></b><span class="tag ${g.open ? "tag-ok" : ""}"></span><span class="meta"></span>`;
        row.children[0].textContent = L(...(GROUPS[gid] || [gid, gid]));
        row.children[1].textContent = state;
        row.children[2].textContent = `${L("截至", "as of")} ${asof} ${bjLabel()} · ${L("来源", "source")}: ${live ? "Coinbase Exchange（" + L("浏览器直连", "in browser") + "）" : L(s.name || g.source, s.name_en || g.source)} · ${L("延迟", "delay")}: ${L(s.delay || "", s.delay_en || "")}` + (g.error ? ` · ${L("上次抓取失败，沿用此前数据", "last fetch failed, showing previous data")}` : "");
        box.appendChild(row);
      });
      panel.querySelector("[data-live-head]").textContent = `${L("更新于", "updated")} ${hm(doc.generated_at)} ${bjLabel()}`;
      panel.hidden = false;
    }
  };
  const load = () => fetch("/live/prices.json", { cache: "no-cache" }).then((r) => (r.ok ? r.json() : null)).then((d) => { if (d && d.quotes) { doc = d; render(); } }).catch(() => {});
  const crypto = () => {
    const keys = [...new Set([...els].map((e) => e.dataset.liveKey).filter((k) => CB[k]))];
    if (!keys.length && !panel) return;
    (keys.length ? keys : Object.keys(CB)).reduce((p, k) => p.then(() => fetch(`https://api.exchange.coinbase.com/products/${CB[k]}/stats`).then((r) => (r.ok ? r.json() : null)).then((d) => {
      const last = d && parseFloat(d.last), op = d && parseFloat(d.open);
      if (last > 0) browserCrypto[k] = { price: last, prev_close: op, change_pct: op > 0 ? (last / op - 1) * 100 : null, change_basis: "24h", quote_time: new Date().toISOString(), source: "coinbase" };
    }).catch(() => {})), Promise.resolve()).then(render);
  };
  load(); crypto();
  setInterval(() => { if (!document.hidden) crypto(); }, 60000);
  setInterval(() => { if (!document.hidden) load(); }, 300000);
  document.querySelectorAll("[data-lang-toggle],[data-lang-set]").forEach((b) => b.addEventListener("click", () => setTimeout(render, 0)));
  document.addEventListener("pn-lang-change", () => setTimeout(render, 0));
})();

// ===== round 17: copy-to-clipboard buttons ([data-copy]) =====
document.querySelectorAll("[data-copy]").forEach((b) => b.addEventListener("click", () => {
  const v = b.dataset.copy, old = b.textContent;
  const done = () => { b.textContent = "已复制"; setTimeout(() => { b.textContent = old; }, 1600); };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(v).then(done, () => window.prompt("复制链接", v));
  else window.prompt("复制链接", v);
}));

// ===== round 18: dividend topic — year selector + backtest =====
(() => {
  const showYear = (mkt, y) => {
    document.querySelectorAll(`[data-div-yearpanel="${mkt}"]`).forEach((p) => { p.hidden = p.dataset.year !== String(y); });
    const s = document.querySelector(`[data-div-year="${mkt}"]`);
    if (s) s.value = String(y);
  };
  document.querySelectorAll("[data-div-year]").forEach((s) => s.addEventListener("change", () => showYear(s.dataset.divYear, s.value)));
  document.querySelectorAll("[data-div-jump]").forEach((a) => a.addEventListener("click", (e) => {
    const [mkt, y] = a.dataset.divJump.split(":");
    e.preventDefault();
    showYear(mkt, y);
    const sel = document.querySelector(`[data-div-year="${mkt}"]`);
    if (sel) sel.scrollIntoView({ block: "start", behavior: "smooth" });
  }));
  const m = /^#dv-(cn|hk|us)-(\d{4})$/.exec(location.hash);
  if (m) {
    const tab = document.querySelector(`button[data-tab="dv-p-${m[1]}"]`);
    if (tab) tab.click();
    showYear(m[1], m[2]);
  }

  const box = document.querySelector("[data-div-bt]");
  if (!box) return;
  const idx = JSON.parse(box.querySelector("[data-bt-index]").textContent);
  const q = (k) => box.querySelector(`[data-bt="${k}"]`);
  const selM = q("mkt"), selC = q("code"), selS = q("start"), chk = q("tax"), out = q("out");
  const CUR = { cn: "元", hk: "港元", us: "美元" };
  const BEN = { cn: "一年期定存基准", hk: "12 个月 HIBOR", us: "1 年期美债" };
  const pct = (x, d = 1, s = true) => (x == null ? "—" : `${s && x > 0 ? "+" : ""}${(x * 100).toFixed(d)}%`);
  const num = (x) => (x == null ? "—" : Math.round(x).toLocaleString("zh-CN"));
  const cls = (x) => (x == null ? "" : x > 0 ? "up" : x < 0 ? "down" : "");
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const cache = {};
  let cur = null;
  const fillCodes = () => {
    const list = idx[selM.value] || [];
    selC.innerHTML = list.map(([c, n]) => `<option value="${esc(c)}">${esc(n)}（${esc(c)}）</option>`).join("");
  };
  const chart = (d, start, key) => {
    const tri = (d.tri[key] || []).filter((p) => p[0] >= start - 1);
    const dep = (d.dep || []).filter((p) => p[0] >= start - 1);
    if (tri.length < 2) return "";
    const b0 = tri[0][1], d0 = dep.length ? dep[0][1] : 1;
    const a = tri.map(([y, v]) => [y, (v / b0) * 100000]);
    const b = dep.map(([y, v]) => [y, (v / d0) * 100000]);
    const all = a.concat(b).map((p) => p[1]);
    const lo = Math.min(...all) * 0.9, hi = Math.max(...all) * 1.05;
    const logv = hi / Math.max(lo, 1) > 20;
    const f = (v) => (logv ? Math.log(Math.max(v, 1)) : v);
    const W = 640, H = 220, x0 = a[0][0], x1 = a[a.length - 1][0];
    const X = (y) => 44 + ((y - x0) / Math.max(1, x1 - x0)) * (W - 54);
    const Y = (v) => H - 20 - ((f(v) - f(lo)) / (f(hi) - f(lo))) * (H - 40);
    const line = (pts) => pts.map(([y, v], i) => `${i ? "L" : "M"}${X(y).toFixed(1)},${Y(v).toFixed(1)}`).join("");
    return `<svg class="dv-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="10 万元一次性投入的年末市值（分红再投）与存款基准">`
      + `<path d="${line(a)}" class="dv-l-stock"/><path d="${line(b)}" class="dv-l-dep"/>`
      + `<text x="40" y="14" class="dv-ax">年末市值${logv ? "（对数刻度）" : ""} · 起点 ${x0} 年末 = 100,000</text>`
      + `<text x="36" y="${(Y(hi / 1.05) + 4).toFixed(0)}" text-anchor="end" class="dv-ax">${num(hi / 1.05)}</text><text x="36" y="${(Y(100000) + 4).toFixed(0)}" text-anchor="end" class="dv-ax">100,000</text>`
      + `<text x="40" y="${H - 4}" class="dv-ax">${x0}</text><text x="${W - 10}" y="${H - 4}" text-anchor="end" class="dv-ax">${x1}</text></svg>`
      + `<p class="meta"><span class="dv-key dv-l-stock"></span>股票（分红再投） <span class="dv-key dv-l-dep"></span>${BEN[d.mkt]}</p>`;
  };
  const render = () => {
    if (!cur) return;
    const key = chk.checked ? "post" : "pre";
    const r = cur[key][selS.value];
    if (!r) { out.innerHTML = '<p class="meta">该起始年份没有数据。</p>'; return; }
    const L = r.lump, D = r.dca, B = r.bench, c = CUR[cur.mkt];
    const dcaRet = D.invested ? D.final / D.invested - 1 : null;
    const benLump = B.lump_final / 100000 - 1, benDca = D.invested ? B.dca_final / D.invested - 1 : null;
    const y = cur.yields[selS.value];
    out.innerHTML = `<p class="meta">${esc(cur.name)}（${esc(cur.code)}）· ${r.start} 年初 → ${esc(r.end)}（约 ${r.years} 年）· ${chk.checked ? "税后分红" : "税前分红"} · 金额单位：${c}${y != null ? ` · ${r.start} 年股息率 ${pct(y, 2, false)}` : ""}</p>`
      + `<div class="dv-cards"><div class="dv-card"><h3>一次性投入 100,000</h3><dl>`
      + `<dt>分红再投 总回报</dt><dd class="${cls(L.tr_reinv)}"><b>${pct(L.tr_reinv)}</b> → ${num(L.final)}</dd>`
      + `<dt>分红取现 总回报</dt><dd class="${cls(L.tr_cash)}">${pct(L.tr_cash)}（累计分红 ${num(L.cash_divs)}）</dd>`
      + `<dt>只看股价</dt><dd class="${cls(L.price_ret)}">${pct(L.price_ret)}</dd>`
      + `<dt>年化（再投）</dt><dd class="${cls(L.cagr)}">${pct(L.cagr, 2)}</dd>`
      + `<dt>最大回撤（月末）</dt><dd class="down">${pct(L.mdd)}<span class="meta"> ${esc(L.mdd_peak || "")} → ${esc(L.mdd_trough || "")}</span></dd>`
      + `<dt>最差自然年</dt><dd class="${cls(L.worst_ret)}">${L.worst_year ?? "—"} ${pct(L.worst_ret)}</dd></dl></div>`
      + `<div class="dv-card"><h3>每月定投 ${num(D.monthly)}</h3><dl>`
      + `<dt>累计投入</dt><dd>${num(D.invested)}</dd><dt>期末市值</dt><dd class="${cls(dcaRet)}"><b>${num(D.final)}</b>（${pct(dcaRet)}）</dd>`
      + `<dt>内部收益率 XIRR</dt><dd class="${cls(D.xirr)}">${pct(D.xirr, 2)}</dd>`
      + `<dt>组合最大回撤</dt><dd class="down">${pct(D.mdd)}</dd><dt>最大浮亏（相对投入）</dt><dd class="${cls(D.worst_vs_invested)}">${pct(D.worst_vs_invested)}</dd></dl></div>`
      + `<div class="dv-card"><h3>同期${BEN[cur.mkt]}</h3><dl>`
      + `<dt>一次性 100,000</dt><dd>${num(B.lump_final)}（${pct(benLump)}，年化 ${pct(B.lump_cagr, 2)}）</dd>`
      + `<dt>每月 ${num(D.monthly)}</dt><dd>${num(B.dca_final)}（${pct(benDca)}）</dd>`
      + `<dt>一次性 股票 − 基准</dt><dd class="${cls(L.final - B.lump_final)}">${num(L.final - B.lump_final)}</dd>`
      + `<dt>定投 股票 − 基准</dt><dd class="${cls(D.final - B.dca_final)}">${num(D.final - B.dca_final)}</dd></dl>`
      + `${B.ok ? "" : '<p class="meta">部分年份缺少基准利率，缺失年份按 0% 计。</p>'}</div></div>`
      + chart(cur, +selS.value, key)
      + (cur.splits && cur.splits.length ? `<p class="meta">已处理的拆股 / 送转：${cur.splits.map(([mm, rr]) => `${esc(mm)} ×${rr}`).join("、")}</p>` : "");
  };
  const load = () => {
    const mkt = selM.value, code = selC.value;
    if (!code) return;
    const k = `${mkt}-${code.replace(/\./g, "_")}`;
    const go = (d) => {
      cur = d;
      const years = Object.keys(d.pre).sort();
      const keep = selS.value;
      selS.innerHTML = years.map((y) => `<option value="${y}">${y}</option>`).join("");
      selS.value = years.includes(keep) ? keep : years[Math.max(0, years.length - 11)] || years[0];
      render();
    };
    if (cache[k]) { go(cache[k]); return; }
    out.innerHTML = '<p class="meta">加载中…</p>';
    fetch(`${box.dataset.base}${k}.json`).then((r) => (r.ok ? r.json() : Promise.reject(r.status))).then((d) => { cache[k] = d; go(d); })
      .catch(() => { out.innerHTML = '<p class="meta">回测数据加载失败。</p>'; });
  };
  selM.addEventListener("change", () => { fillCodes(); load(); });
  selC.addEventListener("change", load);
  selS.addEventListener("change", render);
  chk.addEventListener("change", render);
  window.dvGotoBacktest = (mkt, code, start) => {
    if (mkt) selM.value = mkt;
    fillCodes();
    if (code && [...selC.options].some((o) => o.value === code)) selC.value = code;
    const after = () => {
      if (start && [...selS.options].some((o) => o.value === String(start))) selS.value = String(start);
      render();
    };
    const prev = load;
    const k = `${selM.value}-${selC.value.replace(/\./g, "_")}`;
    out.innerHTML = '<p class="meta">加载中…</p>';
    const go = (d) => { cache[k] || (cache[k] = d); cur = d; const years = Object.keys(d.pre).sort(); const keep = String(start || selS.value); selS.innerHTML = years.map((y) => `<option value="${y}">${y}</option>`).join(""); selS.value = years.includes(keep) ? keep : (years[Math.max(0, years.length - 11)] || years[0]); render(); };
    if (cache[k]) { go(cache[k]); }
    else fetch(`${box.dataset.base}${k}.json`).then((r) => (r.ok ? r.json() : Promise.reject(r.status))).then((d) => { cache[k] = d; go(d); }).catch(() => { out.innerHTML = '<p class="meta">回测数据加载失败。</p>'; });
    const target = document.getElementById("backtest");
    if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  fillCodes();
  load();
})();


// ===== dividend year-panel track: heatmap, filters, detail, path =====
(() => {
  const root = document.querySelector("[data-div-track]");
  if (!root) return;
  const MK = { cn: "A 股", hk: "港股", us: "美股" };
  const BEN = { cn: "一年期定存基准", hk: "12 个月 HIBOR", us: "1 年期美债" };
  const FLAG = {
    special: "特别股息?", extra: "多派一次", cut: "当年削减",
    cut_next: "次年削减", crash: "股价大跌", payout: "派息率>100%", anomaly: "异常>40%"
  };
  const pct = (x, d = 2, s = false) => (x == null ? "—" : `${s && x > 0 ? "+" : ""}${(x * 100).toFixed(d)}%`);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const num = (x, d = 1) => (x == null || Number.isNaN(x) ? "—" : Number(x).toFixed(d));

  const shell = () => {
    root.innerHTML = `
      <div class="dv-path" data-tr="path"></div>
      <div class="dv-track-ctl">
        <div class="tabs" role="tablist" data-tr="tabs"></div>
        <label>搜索 <input type="search" data-tr="q" placeholder="名称或代码" autocomplete="off"></label>
        <label>排序
          <select data-tr="sort">
            <option value="n_top10">上榜次数</option>
            <option value="max_streak">连续上榜年数</option>
            <option value="after3y">上榜后 3 年平均股息率</option>
            <option value="after3r">上榜后 3 年平均排名</option>
            <option value="beat_ratio">跑赢基准年份比例</option>
            <option value="yield_sd">股息率稳定性（标准差低→高）</option>
            <option value="last_full_yield">最新完整年股息率</option>
            <option value="name">名称</option>
          </select>
        </label>
        <label>至少上榜 <input type="number" data-tr="minTop" min="1" step="1" value="1"></label>
        <label>至少连续 <input type="number" data-tr="minStreak" min="1" step="1" value="1"></label>
        <label>颜色
          <select data-tr="color">
            <option value="yield">股息率</option>
            <option value="excess">税后相对基准</option>
          </select>
        </label>
        <label>陷阱
          <select data-tr="trap">
            <option value="all">全部</option>
            <option value="has">只看曾有特别股息或价格陷阱</option>
            <option value="clean">排除曾有特别股息或价格陷阱</option>
          </select>
        </label>
      </div>
      <div class="dv-track-legend" data-tr="legend"></div>
      <div class="dv-hm-wrap" tabindex="0" data-tr="hm"></div>
      <p class="meta" data-tr="count"></p>
      <div class="dv-detail" data-tr="detail" hidden><p class="meta">点一行或一个年份格子，查看该公司全部年份，并可跳到下方回测。</p></div>
    `;
  };

  const afterOf = (s, h, key) => {
    const a = (s.after || {})[String(h)];
    return a ? a[key] : null;
  };
  const sortVal = (s, key) => {
    if (key === "after3y") return afterOf(s, 3, "yield");
    if (key === "after3r") return afterOf(s, 3, "rank");
    if (key === "name") return (s.name || s.code || "").toLowerCase();
    return s[key];
  };
  const hasTrap = (s) => (s.traps || []).some((f) => f === "special" || f === "crash" || f === "cut" || f === "payout");

  const filterSort = (stocks, st) => {
    const q = st.q.trim().toLowerCase();
    let list = stocks.filter((s) => {
      if (s.n_top10 < st.minTop) return false;
      if (s.max_streak < st.minStreak) return false;
      if (st.trap === "has" && !hasTrap(s)) return false;
      if (st.trap === "clean" && hasTrap(s)) return false;
      if (q && !(`${s.name} ${s.code}`.toLowerCase().includes(q))) return false;
      return true;
    });
    const key = st.sort;
    const dir = key === "yield_sd" || key === "after3r" || key === "name" ? 1 : -1;
    list.sort((a, b) => {
      const av = sortVal(a, key), bv = sortVal(b, key);
      if (av == null && bv == null) return a.code.localeCompare(b.code);
      if (av == null) return 1;
      if (bv == null) return -1;
      if (typeof av === "string") return dir * av.localeCompare(bv, "zh") || a.code.localeCompare(b.code);
      return dir * (av - bv) || a.code.localeCompare(b.code);
    });
    return list;
  };

  const cellColor = (rec, bench, mode) => {
    if (!rec || rec.yield == null) return { cls: "dv-miss", p: 0, label: "—" };
    if (mode === "excess") {
      if (bench == null || rec.yield_at == null) return { cls: "dv-zero", p: 0, label: "—" };
      const ex = rec.yield_at - bench;
      const p = Math.min(100, Math.round(Math.abs(ex) / 0.08 * 100));
      if (Math.abs(ex) < 1e-8) return { cls: "dv-zero", p: 0, label: "0" };
      return { cls: ex > 0 ? "dv-ex-pos" : "dv-ex-neg", p, label: rec.in_top10 ? String(rec.rank) : "" };
    }
    if (rec.yield === 0) return { cls: "dv-zero", p: 0, label: "0" };
    const p = Math.min(100, Math.round(rec.yield / 0.12 * 100));
    return { cls: "dv-y" + (rec.in_top10 ? " dv-top" : ""), p, label: rec.in_top10 ? String(rec.rank) : "" };
  };

  const dots = (flags) => {
    const keep = ["special", "extra", "cut", "cut_next", "crash", "payout"];
    const fs = (flags || []).filter((f) => keep.includes(f));
    if (!fs.length) return "";
    return `<span class="dv-dots">${fs.map((f) => `<i class="dv-dot ${f}" title="${esc(FLAG[f] || f)}"></i>`).join("")}</span>`;
  };

  const tip = (y, rec, bench, mode) => {
    if (!rec) return `${y}：无价格，无法计算`;
    const bits = [`${y} 年股息率 ${pct(rec.yield, 2)}`];
    if (rec.rank != null) bits.push(`排名第 ${rec.rank} / ${rec.n}`);
    else if ((rec.flags || []).includes("anomaly")) bits.push("未入排名（股息率 > 40%）");
    bits.push(`税后 ${pct(rec.yield_at, 2)}`);
    if (bench != null) bits.push(`基准 ${pct(bench, 2)}，超额 ${pct(rec.yield_at - bench, 2, true)}`);
    if (rec.beats === true) bits.push("跑赢基准");
    if (rec.beats === false) bits.push("未跑赢基准");
    if (rec.partial) bits.push("未满一年");
    const fl = (rec.flags || []).map((f) => FLAG[f] || f);
    if (fl.length) bits.push(fl.join("、"));
    return bits.join(" · ");
  };

  const yearRanges = (ys) => {
    const a = ys.slice().sort((x, y) => x - y);
    const parts = [];
    for (let i = 0; i < a.length; ) {
      let j = i;
      while (j + 1 < a.length && a[j + 1] === a[j] + 1) j++;
      parts.push(a[i] === a[j] ? String(a[i]) : `${a[i]}–${a[j]}`);
      i = j + 1;
    }
    return parts.join("、");
  };

  const lineChart = (series, opts) => {
    const W = 640, H = 210, padL = 56, padR = 14, padT = 22, padB = 28;
    const xs = series[0].pts.map((p) => p[0]);
    if (xs.length < 2 && !(xs.length === 1)) return '<p class="meta">样本不足，无法画出路径。</p>';
    const ys = series.flatMap((s) => s.pts.map((p) => p[1])).filter((v) => v != null);
    if (!ys.length) return '<p class="meta">没有可画的数据。</p>';
    let lo = Math.min(...ys), hi = Math.max(...ys);
    if (lo === hi) { lo -= 1; hi += 1; }
    if (opts.pad) { const g = (hi - lo) * 0.08 || 1; lo -= g; hi += g; }
    if (opts.invert) { const t = lo; lo = hi; hi = t; }
    const x0 = xs[0], x1 = xs[xs.length - 1] || x0 + 1;
    const payload = {
      W, H, padL, padR, padT, padB, x0, x1, lo, hi,
      xs, ylabel: opts.ylabel || opts.label || "",
      xfmt: opts.xKind || "year",
      ykind: opts.ykind || "pct",
      invert: !!opts.invert,
      series: series.map((s) => ({ name: s.name || "", cls: s.cls || "", pts: s.pts })),
      counts: (opts.counts || []).map((c) => ({ x: c.x, n: c.n }))
    };
    const X = (x) => padL + ((x - x0) / Math.max(1, x1 - x0)) * (W - padL - padR);
    const Y = (v) => padT + ((v - lo) / (hi - lo || 1)) * (H - padT - padB);
    const paths = series.map((s) => {
      const ok = s.pts.filter((p) => p[1] != null);
      if (ok.length < 2) {
        return ok.length === 1 ? `<circle cx="${X(ok[0][0]).toFixed(1)}" cy="${Y(ok[0][1]).toFixed(1)}" r="3" class="${s.cls}"/>` : "";
      }
      return `<path d="${ok.map((p, i) => `${i ? "L" : "M"}${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join("")}" class="${s.cls}"/>`;
    }).join("");
    const zero = (opts.zero != null && lo !== hi && ((lo <= opts.zero && opts.zero <= hi) || (hi <= opts.zero && opts.zero <= lo)))
      ? `<path d="M${padL},${Y(opts.zero).toFixed(1)} H${W - padR}" class="dv-zero-line"/>` : "";
    const mid = (x0 + x1) / 2;
    const xTicks = xs.length <= 8 ? xs : [x0, xs.find((x) => x === 0) ?? Math.round(mid), x1].filter((x, i, a) => a.indexOf(x) === i);
    const xfmtTick = (x) => {
      if (opts.xKind === "rel") return x === 0 ? "0" : (x > 0 ? `+${x}` : String(x));
      return String(x);
    };
    const yLabel = (v) => (opts.yfmt ? opts.yfmt(v) : String(v));
    const yTitle = esc(opts.ylabel || opts.label || "");
    const xTitle = esc(opts.xlabel || "");
    const midY = ((Y(hi) + Y(lo)) / 2).toFixed(0);
    const legend = series.filter((s) => s.name).map((s) => {
      const cls = s.cls || "";
      const bg = cls === "dv-l-at" ? "background:#1a7f4e" : (cls === "dv-l-rank" ? "background:#3d6fc9" : "");
      return `<span class="dv-key ${cls}" ${bg ? `style="${bg}"` : ""}></span>${esc(s.name)}`;
    }).join("　");
    const json = JSON.stringify(payload).replace(/</g, "\\u003c");
    return `<div class="dv-chart-box">`
      + `<svg class="dv-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc((opts.label || "") + "，鼠标移到图上可查看数字")}">`
      + zero + paths
      + `<text transform="rotate(-90 ${12} ${midY})" x="12" y="${midY}" text-anchor="middle" class="dv-ax-title">${yTitle}</text>`
      + `<text x="${padL - 6}" y="${(Y(hi) + 4).toFixed(0)}" text-anchor="end" class="dv-ax">${esc(yLabel(hi))}</text>`
      + `<text x="${padL - 6}" y="${(Y(lo) + 4).toFixed(0)}" text-anchor="end" class="dv-ax">${esc(yLabel(lo))}</text>`
      + xTicks.map((x) => `<text x="${X(x).toFixed(1)}" y="${H - 12}" text-anchor="middle" class="dv-ax">${esc(xfmtTick(x))}</text>`).join("")
      + (xTitle ? `<text x="${((padL + W - padR) / 2).toFixed(1)}" y="${H - 1}" text-anchor="middle" class="dv-ax-title">${xTitle}</text>` : "")
      + `<g class="dv-hover" hidden><line class="dv-hover-x" y1="${padT}" y2="${H - padB}"/></g>`
      + `<rect class="dv-chart-hit" x="${padL}" y="${padT}" width="${W - padL - padR}" height="${H - padT - padB}" fill="transparent"/>`
      + `</svg>`
      + `<div class="dv-chart-tip" hidden></div>`
      + `<script type="application/json" class="dv-chart-data">${json}</script>`
      + (legend ? `<p class="meta dv-chart-leg">${legend}</p>` : "")
      + `</div>`;
  };


  const dualPathChart = (yPts, rPts, countsY, countsR) => {
    const W = 640, H = 250, padL = 58, padR = 58, padT = 30, padB = 32;
    const xs = Array.from(new Set(yPts.concat(rPts).map((p) => p[0]))).sort((a, b) => a - b);
    if (xs.length < 2 && !(xs.length === 1)) return '<p class="meta">样本不足，无法画出路径。</p>';
    const yVals = yPts.map((p) => p[1]).filter((v) => v != null);
    const rVals = rPts.map((p) => p[1]).filter((v) => v != null);
    if (!yVals.length && !rVals.length) return '<p class="meta">没有可画的数据。</p>';
    let loY = yVals.length ? Math.min(...yVals) : 0;
    let hiY = yVals.length ? Math.max(...yVals) : 0.01;
    if (loY === hiY) { loY = Math.max(0, loY - 0.01); hiY = hiY + 0.01; }
    const gY = (hiY - loY) * 0.08 || 0.01;
    loY = Math.max(0, loY - gY);
    hiY = hiY + gY;
    // Rank axis starts at 1 (best) at the top; never pad below 1 (avoids a -1 tick).
    const loR = 1;
    let hiR = rVals.length ? Math.max(...rVals, 1) : 10;
    if (hiR <= loR) hiR = loR + 1;
    hiR = hiR + ((hiR - loR) * 0.08 || 1);
    const x0 = xs[0], x1 = xs[xs.length - 1] || x0 + 1;
    const series = [
      { name: "平均股息率（左轴，%）", tipName: "平均股息率", cls: "dv-l-mean", pts: yPts, highUp: true, lo: loY, hi: hiY, ykind: "pct", counts: countsY },
      { name: "平均排名（右轴，越靠上越好，1 是第 1 名）", tipName: "平均排名", cls: "dv-l-rank", pts: rPts, highUp: false, lo: loR, hi: hiR, ykind: "rank", counts: countsR }
    ];
    const payload = {
      W, H, padL, padR, padT, padB, x0, x1, lo: loY, hi: hiY, xs,
      ylabel: "平均股息率（%）", xfmt: "rel", ykind: "pct", dual: true,
      series, counts: countsY
    };
    const X = (x) => padL + ((x - x0) / Math.max(1, x1 - x0)) * (W - padL - padR);
    const Yy = (v) => padT + ((hiY - v) / (hiY - loY || 1)) * (H - padT - padB);
    const Yr = (v) => padT + ((v - loR) / (hiR - loR || 1)) * (H - padT - padB);
    const draw = (pts, Y, cls) => {
      const ok = pts.filter((p) => p[1] != null);
      if (ok.length < 2) {
        return ok.length === 1 ? `<circle cx="${X(ok[0][0]).toFixed(1)}" cy="${Y(ok[0][1]).toFixed(1)}" r="3" class="${cls}"/>` : "";
      }
      return `<path d="${ok.map((p, i) => `${i ? "L" : "M"}${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join("")}" class="${cls}"/>`;
    };
    const mid = (x0 + x1) / 2;
    const xTicks = xs.length <= 8 ? xs : [x0, xs.find((x) => x === 0) ?? Math.round(mid), x1].filter((x, i, a) => a.indexOf(x) === i);
    const xfmtTick = (x) => (x === 0 ? "0" : (x > 0 ? `+${x}` : String(x)));
    const rkTick = (v) => (Math.abs(v - Math.round(v)) < 0.05 ? String(Math.round(v)) : v.toFixed(1));
    const midY = ((padT + H - padB) / 2).toFixed(0);
    const midYv = (loY + hiY) / 2;
    const midRv = (loR + hiR) / 2;
    const mark0 = (x0 <= 0 && 0 <= x1)
      ? `<path d="M${X(0).toFixed(1)},${padT} V${H - padB}" class="dv-mark0-line"/>`
        + `<text x="${X(0).toFixed(1)}" y="${padT - 8}" text-anchor="middle" class="dv-mark0-lab">首次进前 10</text>`
      : "";
    const legend = `<span class="dv-key dv-l-mean"></span>平均股息率（左轴，%）　`
      + `<span class="dv-key dv-l-rank"></span>平均排名（右轴，越靠上越好，1 是第 1 名）`;
    const json = JSON.stringify(payload).replace(/</g, "\\u003c");
    return `<div class="dv-chart-box dv-path-dual">`
      + `<svg class="dv-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="首次进入前 10 当年，平均股息率最高、排名也最好，之后多数会回落。左轴平均股息率（%），上高下低；右轴平均排名，1 在上。鼠标移到图上可查看数字">`
      + draw(yPts, Yy, "dv-l-mean")
      + draw(rPts, Yr, "dv-l-rank")
      + mark0
      + `<text transform="rotate(-90 12 ${midY})" x="12" y="${midY}" text-anchor="middle" class="dv-ax-title">平均股息率（%）</text>`
      + `<text x="${padL - 6}" y="${(Yy(hiY) + 4).toFixed(0)}" text-anchor="end" class="dv-ax">${esc(pct(hiY, 1))}</text>`
      + `<text x="${padL - 6}" y="${(Yy(midYv) + 4).toFixed(0)}" text-anchor="end" class="dv-ax">${esc(pct(midYv, 1))}</text>`
      + `<text x="${padL - 6}" y="${(Yy(loY) + 4).toFixed(0)}" text-anchor="end" class="dv-ax">${esc(pct(loY, 1))}</text>`
      + `<text transform="rotate(90 ${W - 12} ${midY})" x="${W - 12}" y="${midY}" text-anchor="middle" class="dv-ax-title">平均排名（1 在上，越好越靠上）</text>`
      + `<text x="${(W - padR + 6).toFixed(0)}" y="${(Yr(loR) + 4).toFixed(0)}" text-anchor="start" class="dv-ax">${esc(rkTick(loR))}</text>`
      + `<text x="${(W - padR + 6).toFixed(0)}" y="${(Yr(midRv) + 4).toFixed(0)}" text-anchor="start" class="dv-ax">${esc(rkTick(midRv))}</text>`
      + `<text x="${(W - padR + 6).toFixed(0)}" y="${(Yr(hiR) + 4).toFixed(0)}" text-anchor="start" class="dv-ax">${esc(rkTick(hiR))}</text>`
      + xTicks.map((x) => `<text x="${X(x).toFixed(1)}" y="${H - 14}" text-anchor="middle" class="dv-ax">${esc(xfmtTick(x))}</text>`).join("")
      + `<text x="${((padL + W - padR) / 2).toFixed(1)}" y="${H - 1}" text-anchor="middle" class="dv-ax-title">相对年份（0 = 首次上榜当年）</text>`
      + `<g class="dv-hover" hidden><line class="dv-hover-x" y1="${padT}" y2="${H - padB}"/></g>`
      + `<rect class="dv-chart-hit" x="${padL}" y="${padT}" width="${W - padL - padR}" height="${H - padT - padB}" fill="transparent"/>`
      + `</svg>`
      + `<div class="dv-chart-tip" hidden></div>`
      + `<script type="application/json" class="dv-chart-data">${json}</script>`
      + `<p class="meta dv-chart-leg">${legend}</p>`
      + `</div>`;
  };

  const bindCharts = (scope) => {
    scope.querySelectorAll(".dv-chart-box").forEach((box) => {
      if (box.dataset.bound) return;
      const raw = box.querySelector(".dv-chart-data");
      const svg = box.querySelector("svg");
      const tip = box.querySelector(".dv-chart-tip");
      const hover = box.querySelector(".dv-hover");
      const line = hover && hover.querySelector(".dv-hover-x");
      if (!raw || !svg || !tip || !hover || !line) return;
      let data;
      try { data = JSON.parse(raw.textContent); } catch (e) { return; }
      box.dataset.bound = "1";
      const X = (x) => data.padL + ((x - data.x0) / Math.max(1, data.x1 - data.x0)) * (data.W - data.padL - data.padR);
      const Yof = (s, v) => {
        const lo = (s && s.lo != null) ? s.lo : data.lo;
        const hi = (s && s.hi != null) ? s.hi : data.hi;
        if (s && s.highUp) return data.padT + ((hi - v) / (hi - lo || 1)) * (data.H - data.padT - data.padB);
        return data.padT + ((v - lo) / (hi - lo || 1)) * (data.H - data.padT - data.padB);
      };
      const fmtY = (v, s) => {
        if (v == null) return "—";
        const kind = (s && s.ykind) || data.ykind;
        if (kind === "rank") return Number(v).toFixed(1);
        return `${(v * 100).toFixed(2)}%`;
      };
      const fmtX = (x) => {
        if (data.xfmt === "rel") {
          if (x === 0) return "相对年份 0（首次上榜当年）";
          return x > 0 ? `相对年份 +${x}（上榜后第 ${x} 年）` : `相对年份 ${x}（上榜前 ${-x} 年）`;
        }
        return `${x} 年`;
      };
      const atX = (x) => {
        const rows = data.series.map((s) => {
          const pt = s.pts.find((p) => p[0] === x);
          const src = s.counts || data.counts || [];
          const c = src.find((r) => r.x === x);
          return {
            name: s.name, tipName: s.tipName, cls: s.cls, v: pt ? pt[1] : null,
            n: c ? c.n : null, ykind: s.ykind, lo: s.lo, hi: s.hi, highUp: s.highUp
          };
        });
        const ns = rows.map((r) => r.n).filter((n) => n != null);
        const same = ns.length > 0 && ns.every((n) => n === ns[0]);
        return { rows, n: same ? ns[0] : null, splitN: ns.length > 0 && !same };
      };
      const show = (ev) => {
        const rect = svg.getBoundingClientRect();
        if (!rect.width) return;
        const px = (ev.clientX - rect.left) * (data.W / rect.width);
        let best = data.xs[0], bestD = Infinity;
        data.xs.forEach((x) => { const d = Math.abs(X(x) - px); if (d < bestD) { best = x; bestD = d; } });
        const info = atX(best);
        hover.hidden = false;
        line.setAttribute("x1", X(best).toFixed(1));
        line.setAttribute("x2", X(best).toFixed(1));
        hover.querySelectorAll("circle").forEach((n) => n.remove());
        info.rows.forEach((r) => {
          if (r.v == null) return;
          const c = document.createElementNS("http://www.w3.org/2000/svg", "circle");
          c.setAttribute("cx", X(best).toFixed(1));
          c.setAttribute("cy", Yof(r, r.v).toFixed(1));
          c.setAttribute("r", "3.5");
          c.setAttribute("class", r.cls);
          c.setAttribute("fill", "currentColor");
          hover.appendChild(c);
        });
        tip.hidden = false;
        tip.innerHTML = `<b>${esc(fmtX(best))}</b>`
          + info.rows.map((r) => {
              const val = info.splitN && r.n != null ? `${fmtY(r.v, r)}（${r.n} 家）` : fmtY(r.v, r);
              return `<div class="dv-tip-row"><span>${esc(r.tipName || r.name || "数值")}</span><span>${val}</span></div>`;
            }).join("")
          + (info.n != null ? `<div class="dv-tip-row"><span>纳入平均</span><span>${info.n} 家</span></div>` : "");
        const tx = ev.clientX - rect.left + 12;
        const ty = ev.clientY - rect.top + 12;
        const maxX = rect.width - tip.offsetWidth - 8;
        const maxY = rect.height - tip.offsetHeight - 8;
        tip.style.left = `${Math.max(8, Math.min(tx, maxX))}px`;
        tip.style.top = `${Math.max(8, Math.min(ty, maxY))}px`;
      };
      const hide = () => { hover.hidden = true; tip.hidden = true; };
      svg.addEventListener("mousemove", show);
      svg.addEventListener("mouseleave", hide);
    });
  };

  const pathData = (stocks, md) => {
    const left = (window.__dvPath && window.__dvPath.left) || 5;
    const right = (window.__dvPath && window.__dvPath.right) || 10;
    const offsets = [];
    for (let o = -left; o <= right; o++) offsets.push(o);
    const yld = offsets.map((o) => ({ o, vs: [], n: 0 }));
    const rk = offsets.map((o) => ({ o, vs: [], n: 0 }));
    stocks.forEach((s) => {
      if (s.first_top == null) return;
      offsets.forEach((o, i) => {
        const rec = s.years[String(s.first_top + o)];
        if (!rec || rec.yield == null) return;
        if ((rec.flags || []).includes("anomaly")) return;
        yld[i].vs.push(rec.yield); yld[i].n++;
        if (rec.rank != null) { rk[i].vs.push(rec.rank); rk[i].n++; }
      });
    });
    const mean = (row) => row.vs.length ? row.vs.reduce((a, b) => a + b, 0) / row.vs.length : null;
    return { offsets, yld, rk, mean, left, right };
  };

  const renderPath = (el, stocks, md) => {
    const P = pathData(stocks, md);
    const yPts = P.yld.map((r) => [r.o, P.mean(r)]);
    const rPts = P.rk.map((r) => [r.o, P.mean(r)]);
    const countsY = P.yld.map((r) => ({ x: r.o, n: r.n }));
    const countsR = P.rk.map((r) => ({ x: r.o, n: r.n }));
    el.innerHTML = `<h3 class="dv-path-title">首次进入前 10 当年，平均股息率最高、排名也最好，之后多数会回落</h3>`
      + dualPathChart(yPts, rPts, countsY, countsR)
      + `<p class="meta dv-path-note">先把每家公司第一次进入前 10 的那年对齐为第 0 年。第 0 年的点，是当前筛选里这些公司各自「首次上榜当年」的股息率（或排名）再平均；像 +10 这样的相对年份，只计入已经有那一年数据的公司。横轴为相对年份（0 = 首次上榜当年）。鼠标移到图上可查看该年的平均值和纳入平均的公司数。当前筛选 ${stocks.length} 家公司。</p>`;
  };

  const renderLegend = (el, mode) => {
    el.innerHTML = (mode === "excess"
      ? `<span class="dv-leg-scale">税后 − 基准 <span class="meta">−8%</span><span class="dv-leg-bar dv-leg-ex"></span><span class="meta">+8%</span></span>`
      : `<span class="dv-leg-scale">股息率 <span class="meta">0%</span><span class="dv-leg-bar"></span><span class="meta">12%+</span></span>`)
      + `<span><i class="dv-leg-sw dv-leg-miss"></i>无法计算</span>`
      + `<span><i class="dv-leg-sw dv-leg-zero"></i>股息率 0 或持平基准</span>`
      + `<span>格子里的数字 = 当年名次（仅上榜年）</span>`
      + `<span><i class="dv-dot special"></i>特别/多派（警示）　<i class="dv-dot cut"></i>削减/派息率（负面）　<i class="dv-dot crash"></i>股价大跌（负面）</span>`;
  };

  const renderHeat = (el, stocks, md, mode, selected) => {
    const years = (md.years || []).slice().reverse();
    const bench = md.bench || {};
    const head = `<th class="dv-hm-name">公司</th>` + years.map((y) => `<th>${y}${y === md.partial_year ? "*" : ""}</th>`).join("");
    const body = stocks.map((s) => {
      const on = selected && selected.code === s.code ? " is-on" : "";
      const cells = years.map((y) => {
        const rec = s.years[String(y)];
        const c = cellColor(rec, bench[String(y)], mode);
        const style = (c.cls === "dv-y" || c.cls.startsWith("dv-ex")) ? ` style="--p:${c.p}%"` : "";
        return `<td class="dv-c ${c.cls}" data-code="${esc(s.code)}" data-year="${y}" title="${esc(tip(y, rec, bench[String(y)], mode))}"${style}>`
          + `<span class="dv-rk">${c.label || ""}</span>${dots(rec && rec.flags)}</td>`;
      }).join("");
      return `<tr class="${on}" data-code="${esc(s.code)}"><th scope="row">${esc(s.name)}<span class="meta">${esc(s.code)}</span></th>${cells}</tr>`;
    }).join("");
    el.innerHTML = `<table class="dv-hm"><thead><tr>${head}</tr></thead><tbody>${body || ""}</tbody></table>`;
  };

  const detailChart = (s, md) => {
    const years = md.years || [];
    const bench = md.bench || {};
    const yld = years.map((y) => {
      const rec = s.years[String(y)];
      return [y, rec && rec.yield != null ? rec.yield : null];
    });
    const at = years.map((y) => {
      const rec = s.years[String(y)];
      return [y, rec && rec.yield_at != null ? rec.yield_at : null];
    });
    const bn = years.map((y) => [y, bench[String(y)] == null ? null : bench[String(y)]]);
    return lineChart(
      [
        { pts: yld, cls: "dv-l-mean", name: "税前股息率" },
        { pts: at, cls: "dv-l-at", name: "税后股息率" },
        { pts: bn, cls: "dv-l-bench", name: (BEN[s.mkt] || "基准") + "（税后）" }
      ],
      { label: "股息率与基准", ylabel: "股息率（%）", xlabel: "年份（正序）", yfmt: (v) => pct(v, 1), ykind: "pct", xKind: "year", pad: true }
    );
  };

  const renderDetail = (el, s, md, year) => {
    if (!s) { el.hidden = true; return; }
    const years = md.years || [];
    const missing = years.filter((y) => !s.years[String(y)]);
    const rows = years.filter((y) => s.years[String(y)]).map((y) => {
      const rec = s.years[String(y)];
      const on = String(y) === String(year) ? ' class="is-on"' : "";
      const beat = rec.beats == null ? "—" : (rec.beats ? '<span class="dv-yes">跑赢</span>' : '<span class="dv-no">未跑赢</span>');
      const rank = rec.rank == null ? ((rec.flags || []).includes("anomaly") ? "未入排名" : "—") : (rec.in_top10 ? `第 ${rec.rank} 名` : rec.rank);
      const flags = (rec.flags || []).map((f) => FLAG[f] || f).join("、") || "—";
      return `<tr${on}><td>${y}${rec.partial ? "*" : ""}</td><td class="num">${pct(rec.yield)}</td><td class="num">${pct(rec.yield_at)}</td>`
        + `<td class="num">${rank}${rec.n != null && rec.rank != null ? ` / ${rec.n}` : ""}</td>`
        + `<td class="num">${pct(rec.price_ret, 1, true)}</td><td class="num">${rec.paid_streak} / ${rec.grow_streak}</td>`
        + `<td>${esc(flags)}</td><td>${beat}</td></tr>`;
    }).join("");
    const missNote = missing.length
      ? `<p class="meta">无上年末价格、无法计算的年份共 ${missing.length} 年（${esc(yearRanges(missing))}），未在表中逐行列出。股息率为 0 的年份仍会显示，与缺失不同。</p>`
      : "";
    const a3 = s.after && s.after["3"];
    const after = a3 ? `上榜后 3 年平均股息率 ${pct(a3.yield)}、平均排名 ${a3.rank ?? "—"}（${a3.n} 年）` : "上榜后 3 年尚无完整数据";
    el.hidden = false;
    el.innerHTML = `<div class="dv-detail-hd"><h3>${esc(s.name)}（${esc(s.code)}）</h3>`
      + `<span class="meta">上榜 ${s.n_top10} 次 · 最长连续 ${s.max_streak} 年 · 首次 ${s.first_top ?? "—"} · 最近 ${s.last_top ?? "—"} · 跑赢基准 ${s.beat_ratio == null ? "—" : pct(s.beat_ratio, 0)}（${s.beat_n} 年）· ${after}</span>`
      + `<button type="button" class="btn" data-tr-bt="${esc(s.mkt)}:${esc(s.code)}:${s.first_top || ""}">在回测中打开这只股票</button></div>`
      + detailChart(s, md)
      + `<div class="table-wrap"><table class="table dv-table"><thead><tr><th>年份</th><th class="num">股息率</th><th class="num">税后</th><th class="num">排名 / 样本</th><th class="num">当年股价</th><th class="num">连续派息/增长</th><th>风险提示</th><th>税后 vs 基准</th></tr></thead><tbody>${rows}</tbody></table></div>`
      + missNote
      + `<p class="meta">* 未满一年。排名是当年全部可计算成分股中、排除股息率 &gt; 40% 之后的名次。表内年份为正序。</p>`;
  };

  const boot = (data) => {
    window.__dvPath = data.path || { left: 5, right: 10, origin: "first_top" };
    const mkts = ["cn", "hk", "us"].filter((k) => data.markets && data.markets[k]);
    let mkt = mkts[0] || "cn";
    let selected = null;
    let selYear = null;
    shell();
    const q = (k) => root.querySelector(`[data-tr="${k}"]`);
    const tabs = q("tabs");
    tabs.innerHTML = mkts.map((k, i) => `<button type="button" data-tr-mkt="${k}" aria-selected="${i === 0 ? "true" : "false"}">${MK[k]}</button>`).join("");
    const state = () => ({
      q: q("q").value, sort: q("sort").value, color: q("color").value, trap: q("trap").value,
      minTop: Math.max(1, parseInt(q("minTop").value || "1", 10) || 1),
      minStreak: Math.max(1, parseInt(q("minStreak").value || "1", 10) || 1),
    });
    const stocksOf = () => {
      const md = data.markets[mkt];
      const list = (md.stocks || []).map((s) => Object.assign({ mkt }, s));
      return filterSort(list, state());
    };
    const paint = () => {
      const md = data.markets[mkt];
      const list = stocksOf();
      if (selected && !list.some((s) => s.code === selected.code)) { selected = null; selYear = null; }
      renderLegend(q("legend"), state().color);
      renderPath(q("path"), list, md);
      renderHeat(q("hm"), list, md, state().color, selected);
      q("count").textContent = `显示 ${list.length} / ${(md.stocks || []).length} 家（${MK[mkt]}）。热力图年份从左到右为新到旧，近期紧挨公司名；可横向滚动查看更早的年份。* 为未满一年。`;
      const cur = selected && list.find((s) => s.code === selected.code);
      if (cur) renderDetail(q("detail"), cur, md, selYear);
      else { q("detail").hidden = false; q("detail").innerHTML = '<p class="meta">点一行或一个年份格子，查看该公司全部年份，并可跳到下方回测。</p>'; }
      bindCharts(root);
    };
    tabs.addEventListener("click", (e) => {
      const b = e.target.closest("[data-tr-mkt]");
      if (!b) return;
      mkt = b.dataset.trMkt;
      tabs.querySelectorAll("[data-tr-mkt]").forEach((x) => x.setAttribute("aria-selected", x === b ? "true" : "false"));
      selected = null; selYear = null;
      paint();
    });
    ["q", "sort", "color", "trap", "minTop", "minStreak"].forEach((k) => {
      q(k).addEventListener("input", paint);
      q(k).addEventListener("change", paint);
    });
    q("hm").addEventListener("click", (e) => {
      const cell = e.target.closest("[data-code]");
      if (!cell || !q("hm").contains(cell)) return;
      const code = cell.dataset.code;
      const year = cell.dataset.year || null;
      const s = stocksOf().find((x) => x.code === code);
      selected = s || { code };
      selYear = year;
      paint();
      q("detail").scrollIntoView({ block: "nearest", behavior: "smooth" });
    });
    root.addEventListener("click", (e) => {
      const b = e.target.closest("[data-tr-bt]");
      if (!b) return;
      const [mk, code, start] = b.dataset.trBt.split(":");
      if (typeof window.dvGotoBacktest === "function") window.dvGotoBacktest(mk, code, start);
      else {
        const box = document.querySelector("[data-div-bt]");
        if (!box) return;
        const selM = box.querySelector('[data-bt="mkt"]');
        const selC = box.querySelector('[data-bt="code"]');
        if (selM) { selM.value = mk; selM.dispatchEvent(new Event("change")); }
        setTimeout(() => { if (selC) { selC.value = code; selC.dispatchEvent(new Event("change")); } }, 0);
        document.getElementById("backtest")?.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });
    paint();
  };

  const fallback = root.querySelector("[data-track-fallback]");
  const fail = (msg) => {
    if (fallback) {
      const p = document.createElement("p");
      p.className = "meta";
      p.textContent = msg;
      fallback.prepend(p);
    } else {
      root.innerHTML = `<p class="meta">${esc(msg)}</p>`;
    }
  };
  const url = root.dataset.panel;
  if (!url) { fail("未配置历年追踪数据。"); return; }
  fetch(url).then((r) => (r.ok ? r.json() : Promise.reject(r.status))).then(boot).catch(() => {
    fail("历年追踪数据加载失败。下面保留各市场候选公司的摘要。");
  });
})();

// ===== round 18/19: home mini calendar — a day's events inline (no navigation); today open by default =====
document.querySelectorAll("[data-mini-cal]").forEach((cal) => {
  const panel = cal.querySelector(".mc-panel");
  if (!panel) return;
  let open = cal.dataset.mcOpen || null;
  const gridBtns = () => [...cal.querySelectorAll(".mc-grid [data-mc-day]")];
  const mark = () => gridBtns().forEach((b) => { const on = b.dataset.mcDay === open; b.setAttribute("aria-expanded", on ? "true" : "false"); b.classList.toggle("is-sel", on); });
  const close = (focusBack) => {
    const prev = open;
    panel.hidden = true; panel.innerHTML = ""; open = null; mark();
    if (focusBack && prev) { const b = cal.querySelector(`.mc-grid [data-mc-day="${prev}"]`); if (b) b.focus(); }
  };
  const show = (ds, toggle) => {
    if (toggle && open === ds) { close(false); return; }
    const t = cal.querySelector(`template[data-mc-tpl="${ds}"]`);
    if (!t) return;
    panel.innerHTML = ""; panel.appendChild(t.content.cloneNode(true)); panel.hidden = false; open = ds; mark();
  };
  cal.addEventListener("click", (e) => {
    if (e.target.closest("[data-mc-close]")) { e.preventDefault(); close(true); return; }
    const b = e.target.closest("[data-mc-day]");
    if (b && cal.contains(b)) { e.preventDefault(); show(b.dataset.mcDay, !!b.closest(".mc-grid")); }
  });
  cal.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && open) { e.preventDefault(); close(true); return; }
    const b = e.target.closest(".mc-grid [data-mc-day]");
    if (!b || !["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) return;
    const cur = new Date(b.dataset.mcDay + "T00:00:00");
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    let best = null;
    gridBtns().forEach((d) => {
      const dt = (new Date(d.dataset.mcDay + "T00:00:00") - cur) / 864e5;
      if (!dt || Math.sign(dt) !== Math.sign(step)) return;
      if (!best || Math.abs(dt - step) < Math.abs(best.dt - step)) best = { d, dt };
    });
    e.preventDefault();
    if (best) best.d.focus();
  });
});

/* 必须知道: rebalance the two side columns by measured card heights (server split is an estimate). */
(function () {
  function balance() {
    document.querySelectorAll(".hero-rest:not(.is-single)").forEach(function (rest) {
      var cols = rest.querySelectorAll(":scope > .hero-col");
      if (cols.length !== 2 || getComputedStyle(cols[0]).display === "contents") return;
      var cards = Array.prototype.slice.call(rest.querySelectorAll(".item-card"));
      cards.sort(function (a, b) { return (parseInt(a.style.order, 10) || 0) - (parseInt(b.style.order, 10) || 0); });
      var hs = cards.map(function (c) { return c.getBoundingClientRect().height; });
      var w = [0, 0];
      cards.forEach(function (c, i) {
        var k = i < 2 ? i : (w[0] <= w[1] ? 0 : 1);
        cols[k].appendChild(c); w[k] += hs[i];
      });
    });
  }
  var t, width = window.innerWidth;
  window.addEventListener("resize", function () {
    if (window.innerWidth === width) return;
    width = window.innerWidth;
    clearTimeout(t); t = setTimeout(balance, 150);
  });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", balance); else balance();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(balance);
})();

/* Tooltips (cycle lights): tap toggles on touch, keep inside the viewport, Esc / outside tap closes. */
(function () {
  function place(host) {
    var tip = host.querySelector(":scope > .tip");
    if (!tip) return;
    host.style.removeProperty("--tip-dx");
    host.classList.remove("tip-below");
    var r = tip.getBoundingClientRect(), pad = 8, dx = 0;
    var vw = document.documentElement.clientWidth || window.innerWidth;
    if (r.left < pad) dx = pad - r.left; else if (r.right > vw - pad) dx = vw - pad - r.right;
    if (dx) host.style.setProperty("--tip-dx", dx + "px");
    if (r.top < 60) host.classList.add("tip-below");
  }
  function closeAll(except) {
    document.querySelectorAll(".tip-host.is-open").forEach(function (h) { if (h !== except) h.classList.remove("is-open"); });
  }
  document.addEventListener("mouseover", function (e) { var h = e.target.closest && e.target.closest(".tip-host"); if (h) place(h); });
  document.addEventListener("focusin", function (e) { var h = e.target.closest && e.target.closest(".tip-host"); if (h) place(h); });
  document.addEventListener("click", function (e) {
    var h = e.target.closest && e.target.closest(".tip-host");
    closeAll(h);
    if (h) { h.classList.toggle("is-open"); if (h.classList.contains("is-open")) place(h); }
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") closeAll(null);
    var h = document.activeElement && document.activeElement.closest && document.activeElement.closest(".tip-host");
    if (h && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); h.classList.toggle("is-open"); place(h); }
  });
})();

/* Reading layout: pair ordinary news rows, fold long X posts, balance the X wall by measured height. */
(function () {
  var NARROW = 680;
  var ro = window.ResizeObserver ? new ResizeObserver(onResize) : null;

  function shown(el) {
    return !!(el && (el.offsetWidth || el.offsetHeight || (el.getClientRects && el.getClientRects().length)));
  }
  function onResize(entries) {
    entries.forEach(function (e) {
      var el = e.target;
      if (el._pnLock) return;
      var w = e.contentRect.width;
      if (el._pnW != null && Math.abs(el._pnW - w) < 1) return;
      el._pnLock = true;
      try {
        if (el.classList.contains("item-rows")) syncList(el);
        else if (el.classList.contains("masonry")) refreshWall(el);
        el._pnW = el.getBoundingClientRect().width;
      } finally { el._pnLock = false; }
    });
  }
  function titleTip(a) {
    var zh = a.querySelector(".l-zh"), orig = a.querySelector(".l-orig");
    var text = zh && orig ? (zh.textContent + " — " + orig.textContent) : (a.textContent || "");
    return text.replace(/\s+/g, " ").trim();
  }
  function stampTitles(root) {
    (root || document).querySelectorAll(".row-title a").forEach(function (a) {
      var tip = titleTip(a);
      if (tip) a.setAttribute("title", tip);
    });
  }
  function toCard(li) {
    if (li.tagName !== "LI") return li;
    var card = document.createElement("div");
    card.className = li.className;
    if (li.id) card.id = li.id;
    while (li.firstChild) card.appendChild(li.firstChild);
    return card;
  }
  function rowSizes(n, cols) {
    if (n <= 0) return [];
    var sizes = [];
    var left = n;
    // Wide compact lists are always 3 columns. A remainder of 1 spans the row;
    // a remainder of 2 fills the last row. Earlier rows stay 3.
    if (cols === 3) {
      while (left > 0) {
        if (left === 1 || left === 2) { sizes.push(left); break; }
        sizes.push(3);
        left -= 3;
      }
      return sizes;
    }
    var width = cols < 1 ? 1 : cols;
    while (left > 0) {
      var take = Math.min(width, left);
      sizes.push(take);
      left -= take;
    }
    return sizes;
  }
  function newsCols() {
    var wide = document.documentElement.getAttribute("data-wide") === "1" && window.innerWidth >= 1440;
    return wide ? 3 : 2;
  }
  // A leftover pair of two in a 3-column list stays on that track, so the cards
  // keep one-third width. Only a single leftover uses its own full-width row.
  function pairCols(listCols, take) {
    if (listCols === 3 && take === 2) return 3;
    return take;
  }
  function flattenPairs(box) {
    box.querySelectorAll(".row-body[data-owner]").forEach(function (body) {
      var owner = document.getElementById(body.dataset.owner);
      var det = owner && owner.querySelector("details.row-more");
      if (det && body.parentNode !== det) det.appendChild(body);
    });
    var ul = document.createElement("ul");
    ul.className = "item-rows";
    Array.prototype.forEach.call(box.querySelectorAll(":scope > .pair > .item-row"), function (card) {
      var li = document.createElement("li");
      li.className = card.className.replace(/\bis-source\b/g, "").replace(/\s+/g, " ").trim();
      if (card.id) li.id = card.id;
      while (card.firstChild) li.appendChild(card.firstChild);
      ul.appendChild(li);
    });
    box.parentNode.replaceChild(ul, box);
    return ul;
  }
  function pairList(list, cols) {
    cols = cols || 2;
    var items = Array.prototype.filter.call(list.children, function (el) { return el.classList.contains("item-row"); });
    if (!items.length) { list.dataset.paired = "1"; list.dataset.cols = String(cols); return list; }
    var box = document.createElement("div");
    box.className = "item-rows";
    box.dataset.paired = "1";
    box.dataset.cols = String(cols);
    var sizes = rowSizes(items.length, cols);
    var cursor = 0;
    sizes.forEach(function (size) {
      var take = items.slice(cursor, cursor + size);
      cursor += size;
      var pair = document.createElement("div");
      pair.className = "pair" + (take.length < cols ? " is-odd" : "");
      pair.dataset.cols = String(pairCols(cols, take.length));
      take.forEach(function (item) { pair.appendChild(toCard(item)); });
      var slot = document.createElement("div");
      slot.className = "pair-read";
      slot.hidden = true;
      pair.appendChild(slot);
      box.appendChild(pair);
    });
    list.parentNode.replaceChild(box, list);
    if (ro) ro.observe(box);
    return box;
  }
  function ensureBody(det) {
    var card = det.closest(".item-row");
    var body = det.querySelector(":scope > .row-body");
    if (!body && card && card.id) body = document.querySelector('.row-body[data-owner="' + card.id + '"]');
    if (body) return body;
    body = document.createElement("div");
    body.className = "row-body";
    if (card && card.id) body.dataset.owner = card.id;
    var summary = det.querySelector(":scope > summary");
    var node = det.firstChild;
    while (node) {
      var next = node.nextSibling;
      if (node !== summary) body.appendChild(node);
      node = next;
    }
    det.appendChild(body);
    return body;
  }
  function layoutPair(pair) {
    var list = pair.closest(".item-rows");
    var slot = pair.querySelector(":scope > .pair-read");
    if (!slot) return;
    var narrow = !!(list && list.classList.contains("is-narrow"));
    var cards = Array.prototype.filter.call(pair.children, function (el) { return el.classList.contains("item-row"); });
    // Put every body back before clearing the slot. A later toggle/resize
    // must not discard text that is currently parked in the slot.
    cards.forEach(function (card) {
      var det = card.querySelector("details.row-more");
      if (!det) return;
      var body = card.id ? document.querySelector('.row-body[data-owner="' + card.id + '"]') : null;
      if (!body) body = det.querySelector(":scope > .row-body");
      if (body && body.parentNode !== det) det.appendChild(body);
    });
    slot.replaceChildren();
    var openCards = [];
    cards.forEach(function (card) {
      var det = card.querySelector("details.row-more");
      if (det && det.open) openCards.push(card);
    });
    // One detail per row. If a resize or a second toggle left two open, keep the later one.
    if (openCards.length > 1) {
      openCards.slice(0, -1).forEach(function (card) {
        var extra = card.querySelector("details.row-more");
        if (extra) extra.open = false;
      });
      openCards = [openCards[openCards.length - 1]];
    }
    var source = openCards[0] || null;
    cards.forEach(function (card) { card.classList.toggle("is-source", card === source); });
    var mid = cards.length > 2 && source === cards[1];
    pair.classList.toggle("is-from-left", !!source && source === cards[0]);
    pair.classList.toggle("is-from-mid", !!mid);
    pair.classList.toggle("is-from-right", !!source && source !== cards[0] && !mid);
    if (!source) { slot.hidden = true; return; }
    var det = source.querySelector("details.row-more");
    var body = ensureBody(det);
    var block = document.createElement("div");
    block.className = "pair-read-block";
    if (source.id) block.id = "read-" + source.id;
    var summary = det.querySelector("summary");
    if (summary && block.id) summary.setAttribute("aria-controls", block.id);
    block.appendChild(body);
    slot.appendChild(block);
    slot.hidden = false;
  }
  function syncList(list) {
    if (!list || !list.isConnected) return list;
    var w = list.getBoundingClientRect().width;
    if (w < 8) return list;
    // Under ~680px the list is a real side column (the n1 feature's right track).
    // Full-width compact lists stay 3 columns in wide mode, whatever the count.
    var cols = w < NARROW ? 2 : newsCols();
    if (!list.dataset.paired) list = pairList(list, cols);
    else if (list.dataset.cols !== String(cols)) list = pairList(flattenPairs(list), cols);
    list.classList.toggle("is-narrow", w < NARROW);
    Array.prototype.forEach.call(list.querySelectorAll(":scope > .pair"), layoutPair);
    return list;
  }
  function markAll(wall) {
    var folds = Array.prototype.slice.call(wall.querySelectorAll(":scope > .x-card .x-fold"));
    folds.forEach(function (f) { if (!f.classList.contains("is-open")) f.classList.remove("is-long"); });
    var full = folds.map(function (f) {
      if (f.classList.contains("is-open")) return 0;
      var t = f.querySelector(".x-text");
      return t ? t.getBoundingClientRect().height : 0;
    });
    folds.forEach(function (f) { if (!f.classList.contains("is-open")) f.classList.add("is-long"); });
    folds.forEach(function (f, i) {
      var btn = f.querySelector(".x-ctl");
      var text = f.querySelector(".x-text");
      if (!btn || !text) return;
      if (f.classList.contains("is-open")) { btn.hidden = false; return; }
      if (full[i] > text.getBoundingClientRect().height + 2) btn.hidden = false;
      else { f.classList.remove("is-long"); btn.hidden = true; }
    });
  }
  function enhanceWall(wall) {
    Array.prototype.forEach.call(wall.querySelectorAll(".x-card"), function (card) {
      var text = card.querySelector(":scope > p.x-text");
      if (!text || card.querySelector(".x-fold")) return;
      var fold = document.createElement("div");
      fold.className = "x-fold";
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "x-ctl";
      btn.hidden = true;
      btn.textContent = "展开全文";
      btn.setAttribute("aria-expanded", "false");
      text.parentNode.insertBefore(fold, text);
      fold.appendChild(text);
      fold.appendChild(btn);
      if (text.id) btn.setAttribute("aria-controls", text.id);
      else { text.id = "xtext-" + Math.random().toString(36).slice(2, 8); btn.setAttribute("aria-controls", text.id); }
      btn.addEventListener("click", function () {
        var open = fold.classList.toggle("is-open");
        fold.classList.add("is-long");
        btn.textContent = open ? "收起" : "展开全文";
        btn.setAttribute("aria-expanded", open ? "true" : "false");
        var host = card.closest(".masonry");
        if (host) placeWall(host, false);
      });
    });
    if (!wall.dataset.xWall) {
      wall.dataset.xWall = "1";
      if (ro) ro.observe(wall);
    }
  }
  function wallCards(wall) {
    return Array.prototype.filter.call(wall.children, function (el) { return el.classList.contains("x-card"); });
  }
  function clearCardPos(card) {
    card.style.position = "";
    card.style.top = "";
    card.style.left = "";
    card.style.width = "";
  }
  // Default X feed is one column. Wide mode uses two, so a name can wrap
  // instead of being squeezed to an ellipsis. News rows stay at two until wide.
  var X_GAP = 13;
  function xColumnCount(width) {
    if (document.documentElement.getAttribute("data-wide") !== "1" || window.innerWidth < 1440) return 1;
    return 2;
  }
  function placeWall(wall, recolumn) {
    if (!shown(wall)) return;
    var cards = wallCards(wall);
    var width = wall.clientWidth;
    var cols = cards.length < 2 ? 1 : xColumnCount(width);
    wall.classList.add("is-measured");
    wall.classList.toggle("is-narrow", cols === 1);
    var anchor = null;
    if (recolumn && window.scrollY > 40) {
      var mid = window.innerHeight / 2;
      cards.forEach(function (card) {
        var r = card.getBoundingClientRect();
        var dist = Math.abs(r.top + r.height / 2 - mid);
        if (!anchor || dist < anchor.dist) anchor = { el: card, dist: dist, top: r.top + window.scrollY };
      });
    }
    if (cols === 1) {
      wall.style.height = "";
      wall.dataset.xColsApplied = "1";
      cards.forEach(function (c) { clearCardPos(c); delete c.dataset.xCol; });
      return;
    }
    var gap = X_GAP;
    var colW = (width - gap * (cols - 1)) / cols;
    var countChanged = wall.dataset.xColsApplied !== String(cols);
    var missing = cards.some(function (c) { return c.dataset.xCol == null || Number(c.dataset.xCol) >= cols; });
    if (recolumn && (countChanged || missing)) {
      cards.forEach(function (c) { clearCardPos(c); c.style.width = colW + "px"; });
      wall.style.height = "auto";
      markAll(wall);
      var acc = [];
      for (var i = 0; i < cols; i++) acc.push(0);
      cards.forEach(function (card, i) {
        var h = card.offsetHeight;
        var shortest = 0;
        for (var j = 1; j < cols; j++) if (acc[j] < acc[shortest]) shortest = j;
        var spread = 0;
        for (var s = 0; s < cols; s++) spread = Math.max(spread, Math.abs(acc[s] - acc[shortest]));
        var k = spread < 40 ? (i % cols) : shortest;
        card.dataset.xCol = String(k);
        acc[k] += h + gap;
      });
    } else if (recolumn) {
      cards.forEach(function (c) { c.style.width = colW + "px"; });
      markAll(wall);
    }
    wall.dataset.xColsApplied = String(cols);
    var tops = [];
    for (var t = 0; t < cols; t++) tops.push(0);
    cards.forEach(function (card) {
      var k = Number(card.dataset.xCol || 0);
      card.style.position = "absolute";
      card.style.width = colW + "px";
      card.style.left = (k * (colW + gap)) + "px";
      card.style.top = tops[k] + "px";
      tops[k] += card.offsetHeight + gap;
    });
    wall.style.height = Math.max.apply(null, tops) + "px";
    if (anchor && anchor.el && countChanged) {
      var now = anchor.el.getBoundingClientRect().top + window.scrollY;
      var shift = now - anchor.top;
      if (Math.abs(shift) > 2) window.scrollBy(0, shift);
    }
  }
  function refreshWall(wall) {
    enhanceWall(wall);
    placeWall(wall, true);
  }
  function normDetail(s) {
    return (s || "").replace(/\s+/g, "").replace(/^[\s。．.!！?？…·,，;；:："“”'‘’()（）\[\]【】<>《》]+|[\s。．.!！?？…·,，;；:："“”'‘’()（）\[\]【】<>《》]+$/g, "").toLowerCase();
  }
  function isPlaceholderDetail(raw) {
    var text = (raw || "").trim();
    if (!text) return false;
    if (/^https?:\/\/\S+$/i.test(text)) return true;
    var n = normDetail(text);
    if (!n) return true;
    if ({ end: 1, na: 1, "n/a": 1, none: 1, "null": 1, "无": 1, "暂无": 1, "无摘要": 1, "暂无摘要": 1, "暂无内容": 1, "分享链接": 1, "仅标题": 1, "仅收录标题": 1, "帖子未提供具体内容": 1, "帖子未提供文字内容": 1, "帖子未提供内容": 1 }[n]) return true;
    if (n.indexOf("付费墙") === 0 && (n.indexOf("仅收录标题") >= 0 || n.slice(-3) === "仅标题") && n.length <= 24) return true;
    return false;
  }
  function isSubstantiveDetail(raw, titles) {
    var n = normDetail(raw);
    if (!n || isPlaceholderDetail(raw)) return false;
    for (var i = 0; i < titles.length; i++) {
      var t = normDetail(titles[i]);
      if (!t) continue;
      if (n === t) return false;
      if (n.indexOf(t) === 0 && n.length - t.length <= 2) return false;
      if (t.indexOf(n) === 0 && t.length - n.length <= 2) return false;
    }
    return true;
  }
  function rowTitles(row) {
    var title = row.querySelector(".row-title");
    var out = [];
    if (!title) return out;
    title.querySelectorAll(".l-zh, .l-orig").forEach(function (el) { out.push(el.textContent || ""); });
    if (!out.length) out.push(title.textContent || "");
    var tip = title.getAttribute("title") || "";
    if (tip) out.push(tip);
    var link = title.querySelector("a");
    if (link && link.getAttribute("title")) out.push(link.getAttribute("title"));
    return out;
  }
  function pruneEmptyDetails(root) {
    (root || document).querySelectorAll(".item-row details.row-more").forEach(function (det) {
      if (det.dataset.pruned) return;
      det.dataset.pruned = "1";
      var row = det.closest(".item-row");
      var titles = rowTitles(row);
      var sawPlaceholder = false;
      Array.prototype.slice.call(det.children).forEach(function (el) {
        if (el.tagName === "SUMMARY") return;
        if (el.querySelector && el.querySelector("a[href]")) return;
        var text = el.textContent || "";
        if (isPlaceholderDetail(text)) sawPlaceholder = true;
        if (!isSubstantiveDetail(text, titles)) el.remove();
      });
      var orig = det.querySelector("[data-l='orig']");
      if (orig && !det.querySelector("[data-l='zh']")) {
        orig.removeAttribute("data-l");
        orig.classList.remove("l-orig");
      }
      var rest = Array.prototype.filter.call(det.children, function (el) { return el.tagName !== "SUMMARY"; });
      if (rest.length) return;
      var meta = det.querySelector("summary .meta");
      var line = document.createElement("p");
      line.className = "meta";
      if (meta) line.appendChild(meta);
      if (sawPlaceholder || titles.length) {
        var hint = document.createElement("span");
        hint.className = "title-only";
        hint.textContent = "仅标题";
        line.appendChild(hint);
      }
      det.replaceWith(line);
    });
  }
  /* xfeed-rank */
  function xFeedRank(rows, sort) {
    var copy = rows.slice();
    function timeValue(row) {
      var t = Date.parse(row.time || "");
      return isNaN(t) ? -1 : t;
    }
    function nameKey(row) {
      return (row.name || row.handle || "").toLowerCase();
    }
    copy.sort(function (a, b) {
      var cmp = 0;
      if (sort === "name") cmp = nameKey(a).localeCompare(nameKey(b), "zh");
      else if (sort === "importance") cmp = (Number(b.imp) || 0) - (Number(a.imp) || 0);
      else if (sort === "time") cmp = timeValue(b) - timeValue(a);
      else cmp = (a.index || 0) - (b.index || 0);
      if (cmp) return cmp;
      if (sort !== "time" && sort !== "source") {
        var time = timeValue(b) - timeValue(a);
        if (time) return time;
      }
      if (sort !== "name") {
        var name = nameKey(a).localeCompare(nameKey(b), "zh");
        if (name) return name;
      }
      return (a.index || 0) - (b.index || 0);
    });
    return copy;
  }
  /* /xfeed-rank */
  function xFeedMeta(card) {
    return {
      time: card.getAttribute("data-x-time") || "",
      name: card.getAttribute("data-x-name") || "",
      handle: card.getAttribute("data-x-handle") || "",
      imp: Number(card.getAttribute("data-x-imp") || 0),
      index: Number(card.getAttribute("data-x-index") || 0),
      group: card.getAttribute("data-x-group") || "",
      card: card
    };
  }
  function xFeedKey() {
    var feed = document.getElementById("x-feed");
    return "pn-x-feed:" + ((feed && feed.getAttribute("data-x-domain")) || "ai");
  }
  function xFeedPrefs() {
    var raw = null;
    try { raw = localStorage.getItem(xFeedKey()); } catch (e) {}
    var prefs = { mode: "single", sort: "source", filter: "all" };
    if (raw) {
      try { prefs = Object.assign(prefs, JSON.parse(raw)); } catch (e) {}
    }
    if (prefs.mode !== "person") prefs.mode = "single";
    if (["time", "name", "importance", "source"].indexOf(prefs.sort) < 0) prefs.sort = "source";
    if (["all", "official", "researcher", "media"].indexOf(prefs.filter) < 0) prefs.filter = "all";
    return prefs;
  }
  function xFeedSave(prefs) {
    try { localStorage.setItem(xFeedKey(), JSON.stringify(prefs)); } catch (e) {}
  }
  function xFeedPress(feed, prefs) {
    Array.prototype.forEach.call(feed.querySelectorAll("[data-x-mode]"), function (btn) {
      btn.setAttribute("aria-pressed", btn.getAttribute("data-x-mode") === prefs.mode ? "true" : "false");
    });
    Array.prototype.forEach.call(feed.querySelectorAll("[data-x-sort]"), function (btn) {
      btn.setAttribute("aria-pressed", btn.getAttribute("data-x-sort") === prefs.sort ? "true" : "false");
    });
    Array.prototype.forEach.call(feed.querySelectorAll("[data-x-filter]"), function (btn) {
      btn.setAttribute("aria-pressed", btn.getAttribute("data-x-filter") === prefs.filter ? "true" : "false");
    });
  }
  function xFeedFlat(wall) {
    if (!wall._xCards) {
      wall._xCards = wallCards(wall).filter(function (card) { return card.hasAttribute("data-x-post"); });
    }
    wall._xCards.forEach(clearCardPos);
    return wall._xCards;
  }
  function xFeedGroup(members, wall) {
    var ranked = xFeedRank(members, "time");
    var top = ranked[0];
    var group = document.createElement("article");
    group.className = "x-card x-group" + (ranked.length > 1 ? " is-collapsed" : "");
    group.setAttribute("data-x-group", ranked[0].group || ranked[0].card.getAttribute("data-x-group") || "");
    var head = document.createElement("p");
    head.className = "handle";
    var name = document.createElement("span");
    name.className = "x-name";
    name.textContent = top.name || top.handle || "";
    var meta = document.createElement("span");
    meta.className = "meta";
    meta.textContent = (ranked.length) + " 条 · 重要 " + (top.imp || "—");
    head.appendChild(name);
    head.appendChild(meta);
    var posts = document.createElement("div");
    posts.className = "x-person-posts";
    ranked.forEach(function (row) { posts.appendChild(row.card); });
    group.appendChild(head);
    group.appendChild(posts);
    if (ranked.length > 1) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "x-ctl";
      btn.textContent = "展开其余 " + (ranked.length - 1) + " 条";
      btn.setAttribute("aria-expanded", "false");
      btn.addEventListener("click", function () {
        var collapsed = group.classList.toggle("is-collapsed");
        btn.textContent = collapsed ? ("展开其余 " + (ranked.length - 1) + " 条") : "收起";
        btn.setAttribute("aria-expanded", collapsed ? "false" : "true");
        placeWall(wall, false);
      });
      group.appendChild(btn);
    }
    return group;
  }
  function applyXFeed(feed, prefs) {
    xFeedPress(feed, prefs);
    Array.prototype.forEach.call(feed.querySelectorAll(".masonry"), function (wall) {
      var cards = xFeedFlat(wall);
      var metas = cards.map(xFeedMeta).filter(function (row) {
        return prefs.filter === "all" || row.group === prefs.filter;
      });
      wall.replaceChildren();
      if (prefs.mode === "person") {
        var buckets = {};
        metas.forEach(function (row) {
          var key = row.card.getAttribute("data-x-key") || row.handle;
          (buckets[key] || (buckets[key] = [])).push(row);
        });
        var groups = Object.keys(buckets).map(function (key) {
          var members = buckets[key];
          var latest = xFeedRank(members, "time")[0];
          return {
            time: latest.time, name: latest.name, handle: latest.handle, imp: latest.imp,
            index: Math.min.apply(null, members.map(function (row) { return row.index; })),
            members: members
          };
        });
        xFeedRank(groups, prefs.sort).forEach(function (group) {
          wall.appendChild(xFeedGroup(group.members, wall));
        });
      } else {
        xFeedRank(metas, prefs.sort).forEach(function (row) { wall.appendChild(row.card); });
      }
      if (wall.dataset.xWall) placeWall(wall, true);
    });
    var empty = feed.querySelector("[data-x-empty]");
    if (empty) empty.hidden = feed.querySelectorAll(".masonry > .x-card").length !== 0;
  }
  function setupXFeed() {
    var feed = document.getElementById("x-feed");
    if (!feed || feed.dataset.xReady) return;
    var prefs = xFeedPrefs();
    feed.dataset.xReady = "1";
    feed.addEventListener("click", function (event) {
      var info = event.target.closest && event.target.closest("[data-x-info]");
      if (info) {
        event.stopPropagation();
        var open = info.getAttribute("aria-expanded") !== "true";
        info.setAttribute("aria-expanded", open ? "true" : "false");
        return;
      }
      var mode = event.target.closest && event.target.closest("[data-x-mode]");
      var sort = event.target.closest && event.target.closest("[data-x-sort]");
      var filter = event.target.closest && event.target.closest("[data-x-filter]");
      if (!mode && !sort && !filter) return;
      if (mode) prefs.mode = mode.getAttribute("data-x-mode");
      if (sort) prefs.sort = sort.getAttribute("data-x-sort");
      if (filter) prefs.filter = filter.getAttribute("data-x-filter");
      xFeedSave(prefs);
      applyXFeed(feed, prefs);
    });
    document.addEventListener("click", function (event) {
      var info = feed.querySelector("[data-x-info]");
      if (!info) return;
      if (event.target.closest && event.target.closest(".x-info-wrap")) return;
      info.setAttribute("aria-expanded", "false");
    });
    applyXFeed(feed, prefs);
  }
  function boot() {
    try {
      stampTitles(document);
      pruneEmptyDetails(document);
      Array.prototype.forEach.call(document.querySelectorAll(".item-rows"), syncList);
      setupXFeed();
      Array.prototype.forEach.call(document.querySelectorAll("#x-feed .masonry"), refreshWall);
      window.pnReadingReady = true;
    } catch (err) {
      window.pnReadingError = String(err && err.stack || err);
    }
  }
  document.addEventListener("click", function (e) {
    var sum = e.target.closest && e.target.closest("details.row-more > summary");
    if (!sum) return;
    var det = sum.parentNode;
    var pair = det.closest(".pair");
    if (!pair) return;
    var list = pair.closest(".item-rows");
    if (!list) return;
    e.preventDefault();
    var willOpen = !det.open;
    if (willOpen) {
      Array.prototype.forEach.call(pair.querySelectorAll(":scope > .item-row details.row-more"), function (other) {
        if (other !== det && other.open) other.open = false;
      });
    }
    det.open = willOpen;
    layoutPair(pair);
  }, true);
  document.addEventListener("toggle", function (e) {
    var t = e.target;
    if (!t || !t.classList) return;
    if (t.classList.contains("more-rows")) {
      Array.prototype.forEach.call(t.querySelectorAll(".item-rows"), syncList);
      return;
    }
    if (t.classList.contains("row-more")) {
      var pair = t.closest(".pair");
      if (pair) layoutPair(pair);
    }
  }, true);
  document.addEventListener("click", function (e) {
    var tab = e.target.closest && e.target.closest("#x-feed [data-tab]");
    if (!tab) return;
    requestAnimationFrame(function () {
      Array.prototype.forEach.call(document.querySelectorAll("#x-feed .masonry"), refreshWall);
    });
  });
  document.addEventListener("pn-lang-change", function () {
    stampTitles(document);
    // Keep each post in its column; only restack so the reading place does not jump sideways.
    Array.prototype.forEach.call(document.querySelectorAll("#x-feed .masonry"), function (wall) {
      if (!wall.dataset.xWall) enhanceWall(wall);
      placeWall(wall, false);
    });
  });
  var feedWidth = window.innerWidth, feedResize;
  window.addEventListener("resize", function () {
    // Phone browsers change height as the address bar shows and hides. That is not a relayout.
    if (window.innerWidth === feedWidth) return;
    feedWidth = window.innerWidth;
    clearTimeout(feedResize);
    feedResize = setTimeout(function () {
      Array.prototype.forEach.call(document.querySelectorAll(".item-rows"), syncList);
      Array.prototype.forEach.call(document.querySelectorAll("#x-feed .masonry"), refreshWall);
    }, 150);
  });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () {
    Array.prototype.forEach.call(document.querySelectorAll("#x-feed .masonry"), refreshWall);
  });

  function initBuffettChart() {
    const wrap = document.querySelector("[data-bf-chart]");
    const dataEl = document.querySelector("[data-bf-data]");
    if (!wrap || !dataEl) return;
    let data;
    try { data = JSON.parse(dataEl.textContent); } catch (e) { return; }
    const canvas = wrap.querySelector("[data-bf-canvas]");
    const tip = wrap.querySelector("[data-bf-tip]") || document.querySelector("[data-bf-tip]");
    const legend = wrap.querySelector("[data-bf-legend]");
    const rangeStartEl = document.querySelector("[data-bf-range-start]");
    const rangeEndEl = document.querySelector("[data-bf-range-end]");
    const brushWrap = document.querySelector("[data-bf-brush]");
    const brushCanvas = (brushWrap && brushWrap.querySelector("[data-bf-brush-canvas]")) || document.querySelector("[data-bf-brush-canvas]");
    const note = document.querySelector("[data-bf-mode-note]");
    const lateNote = document.querySelector("[data-bf-late-note]");
    const table = document.querySelector("[data-bf-metrics]");
    const caption = document.querySelector("[data-bf-metrics-caption]");
    const COLORS = { brk: "#c0392b", spx_tr: "#3d6fc9", ndx_tr: "#1a7f4e", tbill: "#8a8f98" };
    const darken = (hex, factor) => {
      const h = (hex || "#888").replace("#", "");
      const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
      const r = Math.round(((n >> 16) & 255) * factor);
      const g = Math.round(((n >> 8) & 255) * factor);
      const b = Math.round((n & 255) * factor);
      return "rgb(" + r + "," + g + "," + b + ")";
    };
    const EQUITY = ["brk", "spx_tr", "ndx_tr"];
    const ORDER = ["brk", "spx_tr", "ndx_tr", "tbill"];
    const DD_MERGE_THRESHOLD = 0.5;
    const DTB3_N = 91, DTB3_YEAR = 360;
    const histStart = data.historyStart || "1970-01-02";
    const histEnd = data.historyEnd || data.alignedEnd || data.defaultEnd;
    const state = {
      startDate: data.defaultStart || (String(data.defaultYear || 1996) + "-01-02"),
      endDate: data.defaultEnd || histEnd,
      mode: "lump", isLog: false,
      showTbill: true, excess: false, focusId: null, focusPinned: false
    };
    const yearFrac = (a, b) => {
      const d0 = new Date(a + "T00:00:00Z"), d1 = new Date(b + "T00:00:00Z");
      return (d1 - d0) / 86400000 / 365.25;
    };
    const annualized = (v0, v1, d0, d1) => {
      const t = yearFrac(d0, d1);
      if (t <= 0 || v0 <= 0 || v1 <= 0) return null;
      return Math.pow(v1 / v0, 1 / t) - 1;
    };
    const xirr = (flows) => {
      if (!flows || flows.length < 2) return null;
      const t0 = new Date(flows[0][0] + "T00:00:00Z");
      const timed = flows.map(([d, a]) => [(new Date(d + "T00:00:00Z") - t0) / 86400000 / 365.25, a]);
      const npv = (r) => timed.reduce((s, [t, a]) => s + a / Math.pow(1 + r, t), 0);
      let lo = -0.99, hi = 10, flo, fhi;
      try { flo = npv(lo); fhi = npv(hi); } catch (e) { return null; }
      if (flo * fhi > 0) return null;
      for (let i = 0; i < 200; i++) {
        const mid = (lo + hi) / 2;
        let fm;
        try { fm = npv(mid); } catch (e) { return null; }
        if (Math.abs(fm) < 1e-10) return mid;
        if (flo * fm < 0) { hi = mid; fhi = fm; } else { lo = mid; flo = fm; }
      }
      return (lo + hi) / 2;
    };
    const firstInYear = (points, year) => {
      const pfx = String(year) + "-";
      for (let i = 0; i < points.length; i++) if (points[i][0].indexOf(pfx) === 0) return i;
      return -1;
    };
    const dayGap = (a, b) => (new Date(b + "T00:00:00Z") - new Date(a + "T00:00:00Z")) / 86400000;
    const sliceWindow = (points, startDate, endDate, inherentStart) => {
      if (!points || !points.length) return { points: [], late: false, inherentStart: inherentStart || null };
      const out = [];
      for (let i = 0; i < points.length; i++) {
        const d = points[i][0];
        if (d < startDate) continue;
        if (d > endDate) break;
        out.push(points[i]);
      }
      if (!out.length) return { points: [], late: false, inherentStart: inherentStart || null };
      const seriesStart = inherentStart || points[0][0];
      // Late only when the series itself begins meaningfully after the window
      // start (>7 calendar days). Weekend/holiday gaps do not count as 接入.
      let late = false;
      if (seriesStart && seriesStart > startDate && dayGap(startDate, seriesStart) > 7) late = true;
      return { points: out, late: late, inherentStart: seriesStart || null };
    };
    const normalize = (points, base) => {
      if (!points.length || points[0][1] <= 0) return [];
      const scale = base / points[0][1];
      return points.map(([d, v]) => [d, v * scale]);
    };
    const maxDrawdown = (points) => {
      const empty = { depth: 0, peak: null, trough: null, recovery: null, recovered: true, days_to_recovery: null, days_underwater: 0 };
      if (!points.length) return empty;
      let peakV = points[0][1], peakD = points[0][0];
      let bestDepth = 0, bestPeak = peakD, bestTrough = peakD, bestPeakV = peakV;
      for (let i = 0; i < points.length; i++) {
        const d = points[i][0], v = points[i][1];
        if (v > peakV) { peakV = v; peakD = d; }
        if (peakV > 0) {
          const dd = v / peakV - 1;
          if (dd < bestDepth) { bestDepth = dd; bestPeak = peakD; bestTrough = d; bestPeakV = peakV; }
        }
      }
      let recovery = null;
      if (bestDepth < 0) {
        let after = false;
        for (let i = 0; i < points.length; i++) {
          const d = points[i][0], v = points[i][1];
          if (d === bestTrough) { after = true; continue; }
          if (after && v >= bestPeakV) { recovery = d; break; }
        }
      }
      const recovered = recovery !== null || bestDepth >= 0;
      const last = points[points.length - 1][0];
      const days = (a, b) => (new Date(b + "T00:00:00Z") - new Date(a + "T00:00:00Z")) / 86400000;
      let daysTo = null, under = 0;
      if (bestDepth < 0) {
        if (recovered) daysTo = days(bestPeak, recovery);
        else under = days(bestPeak, last);
      }
      return { depth: bestDepth, peak: bestPeak, trough: bestTrough, recovery: recovery, recovered: recovered, days_to_recovery: daysTo, days_underwater: under };
    };
    const monthlyDates = (points) => {
      const seen = {};
      points.forEach(([d]) => { const ym = d.slice(0, 7); if (!seen[ym]) seen[ym] = d; });
      return Object.keys(seen).sort().map((k) => seen[k]);
    };
    const lumpPath = (points, amount) => {
      const path = normalize(points, amount);
      if (!path.length) return { path: [], metrics: null };
      const start = path[0], end = path[path.length - 1];
      const cagr = annualized(start[1], end[1], start[0], end[0]);
      const irr = xirr([[start[0], -amount], [end[0], end[1]]]);
      return { path: path, metrics: {
        mode: "lump", start: start[0], end: end[0], contributed: amount, ended: end[1],
        total_return: end[1] / amount - 1, cagr: cagr, irr: irr,
        irr_equals_cagr: cagr != null && irr != null && Math.abs(cagr - irr) < 1e-8,
        mdd: maxDrawdown(path)
      } };
    };
    const dcaPath = (points, amount) => {
      if (!points.length) return { path: [], metrics: null };
      const contrib = {};
      monthlyDates(points).forEach((d) => { contrib[d] = true; });
      let shares = 0, invested = 0;
      const path = [], flows = [];
      points.forEach(([d, px]) => {
        if (contrib[d] && px > 0) { shares += amount / px; invested += amount; flows.push([d, -amount]); }
        path.push([d, shares * px]);
      });
      if (!path.length || invested <= 0) return { path: [], metrics: null };
      const end = path[path.length - 1];
      flows.push([end[0], end[1]]);
      return { path: path, metrics: {
        mode: "dca", start: path[0][0], end: end[0], contributed: invested, ended: end[1],
        total_return: end[1] / invested - 1, cagr: null, irr: xirr(flows),
        irr_equals_cagr: false, n_contributions: Object.keys(contrib).length,
        mdd: maxDrawdown(path)
      } };
    };
    const dcaPrincipalPath = (points, amount) => {
      // Step series of cumulative contributions (same month-first calendar as dcaPath).
      if (!points || !points.length) return [];
      const contrib = {};
      monthlyDates(points).forEach((d) => { contrib[d] = true; });
      let invested = 0;
      const path = [];
      points.forEach(([d, px]) => {
        if (contrib[d] && px > 0) invested += amount;
        path.push([d, invested]);
      });
      return path;
    };
    const principalOnDate = (path, date) => {
      if (!path || !path.length || !date) return null;
      let last = null;
      for (let i = 0; i < path.length; i++) {
        if (path[i][0] > date) break;
        last = path[i][1];
      }
      return last;
    };
    const hoverReturnRate = (value, opts) => {
      const o = opts || {};
      if (o.id === "principal") return null;
      if (value == null || !isFinite(value)) return null;
      const excess = o.excess != null ? o.excess : state.excess;
      const mode = o.mode != null ? o.mode : state.mode;
      let r;
      if (excess || mode !== "dca") r = value / 100 - 1;
      else {
        const p = o.principal;
        if (!(p > 0) || !isFinite(p)) return null;
        r = value / p - 1;
      }
      return isFinite(r) ? r : null;
    };
    const hoverReturnLabel = (excess) => ((excess != null ? excess : state.excess) ? "超额" : "回报率");
    const pctSigned = (v, digits) => {
      if (v == null || isNaN(v) || !isFinite(v)) return "—";
      const n = (v * 100).toFixed(digits == null ? 1 : digits);
      const sign = Number(n) > 0 ? "+" : "";
      return sign + n + "%";
    };
    const alignOnDates = (primary, other) => {
      const map = {};
      other.forEach(([d, v]) => { map[d] = v; });
      const a = [], b = [];
      primary.forEach(([d, v]) => {
        if (map[d] != null) { a.push([d, v]); b.push([d, map[d]]); }
      });
      return [a, b];
    };
    const geometricExcess = (asset, tbill, base) => {
      const ab = alignOnDates(asset, tbill);
      const a = ab[0], b = ab[1];
      if (a.length < 2 || a[0][1] <= 0 || b[0][1] <= 0) return [];
      const a0 = a[0][1], b0 = b[0][1];
      return a.map(([d, v], i) => [d, base * (v / a0) / (b[i][1] / b0)]);
    };
    const dcaWealthOnDates = (points, amount, contrib) => {
      let shares = 0;
      return points.map(([d, px]) => {
        if (contrib[d] && px > 0) shares += amount / px;
        return [d, shares * px];
      });
    };
    const excessLump = (asset, tbill, amount) => {
      const path = geometricExcess(asset, tbill, amount);
      if (path.length < 2) return { path: [], metrics: null };
      const start = path[0], end = path[path.length - 1];
      const cagr = annualized(start[1], end[1], start[0], end[0]);
      const irr = xirr([[start[0], -amount], [end[0], end[1]]]);
      return { path: path, metrics: {
        mode: "lump", start: start[0], end: end[0], contributed: amount, ended: end[1],
        total_return: end[1] / amount - 1, cagr: cagr, irr: irr,
        irr_equals_cagr: cagr != null && irr != null && Math.abs(cagr - irr) < 1e-8,
        mdd: maxDrawdown(path), excess: true, benchmark: "tbill"
      } };
    };
    const excessDca = (asset, tbill, amount) => {
      const ab = alignOnDates(asset, tbill);
      const a = ab[0], b = ab[1];
      if (a.length < 2) return { path: [], metrics: null };
      const contrib = {};
      monthlyDates(a).forEach((d) => { contrib[d] = true; });
      const aw = dcaWealthOnDates(a, amount, contrib);
      const bw = dcaWealthOnDates(b, amount, contrib);
      let path = aw.map(([d, av], i) => {
        const bv = bw[i][1];
        return [d, bv > 0 ? av / bv * amount : 0];
      });
      while (path.length && path[0][1] === 0) path = path.slice(1);
      if (!path.length) return { path: [], metrics: null };
      const invested = amount * Object.keys(contrib).length;
      const assetEnd = aw[aw.length - 1][1], tbillEnd = bw[bw.length - 1][1];
      if (tbillEnd <= 0) return { path: [], metrics: null };
      const flows = [];
      a.forEach(([d, px]) => { if (contrib[d] && px > 0) flows.push([d, -amount]); });
      const terminal = invested * (assetEnd / tbillEnd);
      flows.push([path[path.length - 1][0], terminal]);
      return { path: path, metrics: {
        mode: "dca", start: path[0][0], end: path[path.length - 1][0], contributed: invested,
        ended: path[path.length - 1][1], total_return: assetEnd / tbillEnd - 1, cagr: null,
        irr: xirr(flows), irr_equals_cagr: false, n_contributions: Object.keys(contrib).length,
        mdd: maxDrawdown(path), excess: true, benchmark: "tbill"
      } };
    };
    const compute = () => {
      const amount = data.amount || 100;
      const out = {};
      const sliced = {};
      ORDER.forEach((sid) => {
        const rec = data.series[sid];
        if (!rec) return;
        const inherent = rec.start || ((rec.points || [])[0] && (rec.points || [])[0][0]) || null;
        sliced[sid] = sliceWindow(rec.points || [], state.startDate, state.endDate, inherent);
      });
      const tbPts = (sliced.tbill && sliced.tbill.points) || [];
      ORDER.forEach((sid) => {
        const sl = sliced[sid];
        if (!sl) return;
        let built;
        if (state.excess && sid === "tbill") {
          // Flat baseline at 100 — hidden in draw, metrics skipped.
          const base = normalize(sl.points, amount);
          built = { path: base.map(([d]) => [d, amount]), metrics: {
            mode: state.mode, start: base[0] && base[0][0], end: base.length && base[base.length - 1][0],
            contributed: amount, ended: amount, total_return: 0, cagr: 0, irr: 0,
            irr_equals_cagr: true, mdd: { depth: 0, peak: null, trough: null, recovery: null, recovered: true, days_to_recovery: null, days_underwater: 0 },
            excess: true, benchmark: "tbill"
          } };
        } else if (state.excess && EQUITY.indexOf(sid) >= 0) {
          built = state.mode === "dca" ? excessDca(sl.points, tbPts, amount) : excessLump(sl.points, tbPts, amount);
        } else {
          built = state.mode === "dca" ? dcaPath(sl.points, amount) : lumpPath(sl.points, amount);
        }
        if (built.metrics) {
          built.metrics.late_start = sl.late;
          // Tag uses inherent series start (e.g. NDX 1985-10-01), not the first
          // trading day of the current brush window.
          built.metrics.native_start = sl.late
            ? (sl.inherentStart || (sl.points.length ? sl.points[0][0] : null))
            : (sl.points.length ? sl.points[0][0] : null);
        }
        out[sid] = { path: built.path, metrics: built.metrics, late_start: sl.late };
      });
      return out;
    };
    const pct = (v, digits) => {
      if (v == null || isNaN(v)) return "—";
      return (v * 100).toFixed(digits == null ? 1 : digits) + "%";
    };
    const fmtDays = (n) => {
      if (n == null) return "—";
      if (n < 31) return n + " 天";
      const years = Math.floor(n / 365), rem = n % 365, months = Math.floor(rem / 30);
      if (years && months) return years + " 年 " + months + " 个月";
      if (years) return years + " 年";
      return months ? months + " 个月" : n + " 天";
    };
    const ddDuration = (peak, trough) => {
      if (!peak || !trough) return "—";
      const n = Math.round((new Date(trough + "T00:00:00Z") - new Date(peak + "T00:00:00Z")) / 86400000);
      if (n < 0) return "—";
      return fmtDays(n);
    };
    const assignIntervalRows = (windows, maxRows) => {
      // Greedy pack by start time into up to maxRows non-overlapping rows (time-axis).
      const items = windows.slice().sort((a, b) => {
        if (a.peak !== b.peak) return a.peak < b.peak ? -1 : 1;
        const da = toT(a.trough) - toT(a.peak), db = toT(b.trough) - toT(b.peak);
        return db - da;
      });
      const rows = [];
      items.forEach((w) => {
        let placed = false;
        for (let r = 0; r < rows.length; r++) {
          const conflict = rows[r].some((o) => !(w.trough < o.peak || w.peak > o.trough));
          if (!conflict) { rows[r].push(w); w.row = r; placed = true; break; }
        }
        if (!placed) {
          if (rows.length < maxRows) {
            w.row = rows.length;
            rows.push([w]);
          } else {
            // Fallback: least-loaded row (still separate hit targets; may time-overlap visually only if >maxRows)
            let best = 0;
            for (let r = 1; r < rows.length; r++) if (rows[r].length < rows[best].length) best = r;
            w.row = best;
            rows[best].push(w);
          }
        }
      });
      return { items: items, rowCount: Math.max(1, rows.length) };
    };
    const fmtNum = (v) => {
      if (v == null || isNaN(v)) return "—";
      if (Math.abs(v) >= 1000) return v.toLocaleString("en-US", { maximumFractionDigits: 1 });
      return v.toFixed(1);
    };
    const shortName = (sid, zh) => {
      if (sid === "brk") return "伯克希尔";
      if (sid === "spx_tr") return "标普500";
      if (sid === "ndx_tr") return "纳指100";
      if (sid === "tbill") return "美债3M";
      return zh || sid;
    };
    const dayMs = 86400000;
    const toT = (d) => new Date(d + "T00:00:00Z").getTime();
    const drawdownOverlapRatio = (peakA, troughA, peakB, troughB) => {
      if (!peakA || !troughA || !peakB || !troughB) return 0;
      const a0 = toT(peakA), a1 = toT(troughA), b0 = toT(peakB), b1 = toT(troughB);
      if (a1 < a0 || b1 < b0) return 0;
      const left = Math.max(a0, b0), right = Math.min(a1, b1);
      if (right < left) return 0;
      const inter = (right - left) / dayMs;
      const lenA = (a1 - a0) / dayMs, lenB = (b1 - b0) / dayMs;
      const shorter = Math.min(lenA, lenB);
      if (shorter <= 0) return inter >= 0 ? 1 : 0;
      return inter / shorter;
    };
    const mergeDrawdownWindows = (windows, threshold) => {
      const items = windows.filter((w) => w.peak && w.trough);
      const n = items.length;
      if (!n) return [];
      const parent = items.map((_, i) => i);
      const find = (i) => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
      const unite = (i, j) => { const ri = find(i), rj = find(j); if (ri !== rj) parent[rj] = ri; };
      for (let i = 0; i < n; i++) {
        for (let j = i + 1; j < n; j++) {
          if (drawdownOverlapRatio(items[i].peak, items[i].trough, items[j].peak, items[j].trough) >= threshold) unite(i, j);
        }
      }
      const groups = {};
      items.forEach((w, i) => {
        const r = find(i);
        if (!groups[r]) groups[r] = [];
        groups[r].push(w);
      });
      return Object.keys(groups).map((k) => {
        const members = groups[k];
        return {
          start: members.reduce((m, w) => (w.peak < m ? w.peak : m), members[0].peak),
          end: members.reduce((m, w) => (w.trough > m ? w.trough : m), members[0].trough),
          members: members
        };
      }).sort((a, b) => (a.start < b.start ? -1 : 1));
    };
    const pointOn = (path, date) => {
      if (!path || !date) return null;
      for (let i = 0; i < path.length; i++) if (path[i][0] === date) return path[i];
      return null;
    };
    const pathD = (pts, x, y) => pts.map((p, i) => (i ? "L" : "M") + x(toT(p[0])).toFixed(1) + "," + y(p[1]).toFixed(1)).join("");
    const splitDrawdown = (path, peak, trough) => {
      if (!path.length || !peak || !trough) return { before: path, mid: [], after: [] };
      let i0 = -1, i1 = -1;
      for (let i = 0; i < path.length; i++) {
        if (path[i][0] === peak) i0 = i;
        if (path[i][0] === trough) i1 = i;
      }
      if (i0 < 0 || i1 < 0 || i1 < i0) return { before: path, mid: [], after: [] };
      return { before: path.slice(0, i0 + 1), mid: path.slice(i0, i1 + 1), after: path.slice(i1) };
    };
    const deepestFocus = (result) => {
      let best = null, bestDepth = 0;
      EQUITY.forEach((sid) => {
        const mdd = ((result[sid] || {}).metrics || {}).mdd;
        if (mdd && mdd.depth < bestDepth) { bestDepth = mdd.depth; best = sid; }
      });
      return best;
    };
    const setRange = (startDate, endDate, opts) => {
      let a = startDate || state.startDate, b = endDate || state.endDate;
      if (a > b) { const t = a; a = b; b = t; }
      if (a < histStart) a = histStart;
      if (b > histEnd) b = histEnd;
      // Keep a minimum span of ~30 days when possible
      if (toT(b) - toT(a) < 30 * 86400000) {
        b = new Date(toT(a) + 30 * 86400000).toISOString().slice(0, 10);
        if (b > histEnd) {
          b = histEnd;
          a = new Date(toT(b) - 30 * 86400000).toISOString().slice(0, 10);
          if (a < histStart) a = histStart;
        }
      }
      state.startDate = a;
      state.endDate = b;
      if (rangeStartEl) rangeStartEl.textContent = a;
      if (rangeEndEl) rangeEndEl.textContent = b;
      if (!(opts && opts.silent)) {
        /* caller draws */
      }
    };
    const renderTable = (result) => {
      if (!table) return;
      if (caption) {
        caption.textContent = state.excess
          ? "指标按相对 3 个月美债的几何超额序列重算：最大回撤是相对国债从高点落后了多少，不是资产自身价格回撤。"
          : "";
        caption.hidden = !state.excess;
      }
      ORDER.forEach((sid) => {
        const rec = result[sid] || {};
        const m = rec.metrics || {};
        const tr = table.querySelector('[data-bf-row="' + sid + '"]');
        if (!tr) return;
        const showTbillRow = sid === "tbill" && state.showTbill && !state.excess && m && m.start;
        if (sid === "tbill") tr.hidden = !showTbillRow;
        const late = rec.late_start;
        const start = m.native_start || m.start || "—";
        let startCell = start;
        if (late && start && start !== "—") startCell += ' <span class="tag">自 ' + start + " 接入</span>";
        const ret = pct(m.total_return);
        const ann = state.mode === "dca" ? pct(m.irr) : pct(m.cagr != null ? m.cagr : m.irr);
        const dd = m.mdd || {};
        const depth = pct(dd.depth);
        let span = "—";
        if (dd.peak && dd.trough) span = dd.peak + " → " + dd.trough;
        let recov = "—";
        if (dd.recovered && dd.recovery) recov = "已收复（" + dd.recovery + "，历时 " + fmtDays(dd.days_to_recovery) + "）";
        else if (dd.depth < 0) recov = "仍在水下，自峰值已持续 " + fmtDays(dd.days_underwater);
        const zh = (data.series[sid] || {}).zh || sid;
        tr.innerHTML = "<th>" + zh + "</th><td>" + startCell + "</td>"
          + '<td class="num">' + ret + '</td><td class="num">' + ann + "</td>"
          + '<td class="num">' + depth + '</td><td data-bf-dd-span="' + sid + '">' + span + "</td><td>" + recov + "</td>";
      });
      const headAnn = table.querySelector("thead th:nth-child(4)");
      if (headAnn) headAnn.textContent = state.mode === "dca" ? "XIRR" : "年化 / IRR";
      const headRet = table.querySelector("thead th:nth-child(3)");
      if (headRet) headRet.textContent = state.excess ? "超额累计" : "累计收益";
      const headDd = table.querySelector("thead th:nth-child(5)");
      if (headDd) headDd.textContent = state.excess ? "超额最大回撤" : "最大回撤";
    };
    const renderNotes = (result) => {
      if (note) {
        if (state.excess) {
          note.textContent = (state.mode === "dca"
            ? "超额·每月定投：同一套月现金流分别买入资产与 3 个月美债总回报，曲线是资产财富/国债财富；指标按该几何超额重算。"
            : "超额·一次性：曲线是资产净值/国债净值（几何超额），不是累计百分比相减。指标按超额序列重算年化、回撤与 IRR。")
            + " 国债自身超额为 0，已隐藏。";
        } else if (state.mode === "dca") {
          note.textContent = "每月定投：每个月第一个官方收盘投入 " + (data.amount || 100) + " 美元，曲线是份额累积的财富。回报用多笔现金流的 XIRR；此时 XIRR 与一次性年化不是同一个数。";
        } else {
          note.textContent = "一次性买入时，年化收益（CAGR）与 IRR 是同一个数：期初投入一笔，期末收回一笔。下表按实际日历天数、以 365.25 日为一年计算。";
        }
      }
      if (lateNote) {
        const bits = [];
        EQUITY.forEach((sid) => {
          const rec = result[sid] || {};
          if (rec.late_start && rec.metrics && rec.metrics.native_start) {
            bits.push((data.series[sid] || {}).zh + " 自 " + rec.metrics.native_start + " 起接入（该窗口起始日早于该序列有数据的首日）");
          }
        });
        lateNote.textContent = bits.join("。") + (bits.length ? "。" : "");
        lateNote.hidden = !bits.length;
      }
    };
    const yAxisTitle = () => {
      // Units follow mode; log scale only changes tick spacing, not the unit.
      if (state.excess) {
        return state.mode === "dca"
          ? "资产财富/国债财富（起始=100）"
          : "相对国债净值（起始=100）";
      }
      return state.mode === "dca"
        ? "累积财富（美元，每月再投 100）"
        : "净值（起始日=100）";
    };
    const showTipAt = (clientX, clientY, html) => {
      if (!tip) return;
      tip.hidden = false;
      tip.innerHTML = html;
      const box = canvas.getBoundingClientRect();
      tip.style.left = Math.min(clientX - box.left + 12, box.width - 200) + "px";
      tip.style.top = Math.min(clientY - box.top + 12, box.height - 90) + "px";
    };
    const hideTip = () => { if (tip) tip.hidden = true; };
    const setFocus = (sid, pinned) => {
      if (sid) state.focusId = sid;
      if (pinned) state.focusPinned = true;
    };
    const draw = () => {
      const result = compute();
      if (!state.focusPinned || EQUITY.indexOf(state.focusId) < 0 || !(result[state.focusId] || {}).metrics) {
        state.focusId = deepestFocus(result);
        state.focusPinned = false;
      }
      renderTable(result);
      renderNotes(result);
      if (legend) {
        const keys = EQUITY.map((sid) => {
          const rec = data.series[sid] || {};
          const on = state.focusId === sid ? " is-focus" : "";
          return '<button type="button" class="bf-key bf-legend-btn' + on + '" data-bf-focus="' + sid + '"><i style="background:' + COLORS[sid] + '"></i>' + (rec.zh || sid) + "</button>";
        });
        if (state.showTbill && !state.excess && data.series.tbill) {
          keys.push('<span class="bf-key bf-tbill-key"><i></i>' + (data.series.tbill.zh || "美国国债") + "</span>");
        }
        if (state.mode === "dca" && !state.excess) {
          keys.push('<span class="bf-key bf-principal-key"><i></i>定投本金</span>');
        }
        keys.push('<span class="bf-key bf-dd-key"><i></i>焦点回撤色带</span>');
        legend.innerHTML = keys.join("");
        legend.querySelectorAll("[data-bf-focus]").forEach((btn) => {
          btn.addEventListener("click", () => { setFocus(btn.getAttribute("data-bf-focus"), true); draw(); });
        });
      }
      if (!canvas) return;
      const lines = [];
      EQUITY.forEach((sid) => {
        const rec = result[sid] || {};
        if (rec.path && rec.path.length) {
          lines.push({ id: sid, zh: (data.series[sid] || {}).zh || sid, p: rec.path, mdd: (rec.metrics || {}).mdd || null });
        }
      });
      let tbillLine = null;
      if (state.showTbill && !state.excess && result.tbill && result.tbill.path && result.tbill.path.length) {
        tbillLine = { id: "tbill", zh: (data.series.tbill || {}).zh || "美国国债", p: result.tbill.path, mdd: null };
      }
      let principalLine = null;
      const principalById = {};
      if (state.mode === "dca" && !state.excess) {
        // Same contribution calendar as dcaPath; prefer first equity window for the drawn ladder.
        const amount = data.amount || 100;
        let refPts = null;
        ORDER.forEach((sid) => {
          const sl = sliceWindow(((data.series[sid] || {}).points) || [], state.startDate, state.endDate, (data.series[sid] || {}).start || null);
          if (sl.points && sl.points.length) {
            principalById[sid] = dcaPrincipalPath(sl.points, amount);
            if (!refPts && EQUITY.indexOf(sid) >= 0) refPts = sl.points;
          }
        });
        const pp = dcaPrincipalPath(refPts || [], amount);
        if (pp.length) principalLine = { id: "principal", zh: "定投本金", p: pp, mdd: null };
      }
      if (!lines.length) { canvas.innerHTML = "<p class='note'>所选起始年没有可画的数据</p>"; return; }
      const all = lines.flatMap((l) => l.p).concat(tbillLine ? tbillLine.p : []).concat(principalLine ? principalLine.p : []);
      const windows = [];
      lines.forEach((l) => {
        const dd = l.mdd;
        if (dd && dd.depth < 0 && dd.peak && dd.trough && pointOn(l.p, dd.peak) && pointOn(l.p, dd.trough)) {
          windows.push({ id: l.id, zh: l.zh, peak: dd.peak, trough: dd.trough, depth: dd.depth });
        }
      });
      const packed = assignIntervalRows(windows, 3);
      const rowCount = packed.rowCount;
      // Header row above plot (labels never sit on curves). Bottom: year axis + up to 3 interval rows.
      const W = canvas.clientWidth || 800, H = 470 + Math.max(0, rowCount - 1) * 22;
      // Slightly wider left margin so the vertical axis title clears tick labels.
      const L = 72, R = 16, T = 34, B = 56 + rowCount * 22;
      const isLog = !!state.isLog;
      const pos = all.filter((p) => p[1] > 0);
      if (isLog && !pos.length) { canvas.innerHTML = "<p class='note'>对数坐标需要正的净值</p>"; return; }
      const tf = (v) => isLog ? Math.log10(v) : v;
      const inv = (v) => isLog ? Math.pow(10, v) : v;
      const vals = (isLog ? pos : all).map((p) => tf(p[1]));
      let lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals);
      if (lo === hi) { lo -= 1; hi += 1; }
      const pad = (hi - lo) * 0.06; lo -= pad; hi += pad;
      const times = all.map((p) => toT(p[0]));
      const tx0 = Math.min.apply(null, times), tx1 = Math.max(tx0 + 1, Math.max.apply(null, times));
      const plotLeft = L, plotRight = W - R, plotW = plotRight - plotLeft;
      const x = (t) => plotLeft + (t - tx0) / (tx1 - tx0) * plotW;
      const y = (v) => T + (hi - tf(v)) / (hi - lo) * (H - T - B);
      const axisY = H - B + 12;
      const intervalBaseY = H - B + 28;
      const fmtAxis = (v) => {
        const raw = isLog ? inv(v) : v;
        return Math.abs(raw) >= 1000 ? raw.toLocaleString("en-US", { maximumFractionDigits: 0 }) : raw.toFixed(0);
      };
      let g = "";
      for (let k = 0; k <= 4; k++) {
        const v = lo + (hi - lo) * k / 4;
        g += '<line x1="' + plotLeft + '" x2="' + plotRight + '" y1="' + y(inv(v)) + '" y2="' + y(inv(v)) + '"/>'
          + '<text x="' + (plotLeft - 6) + '" y="' + (y(inv(v)) + 4) + '" text-anchor="end">' + fmtAxis(v) + "</text>";
      }
      const axisTitle = yAxisTitle();
      const titleX = 14;
      const titleY = T + (H - T - B) / 2;
      g += '<text class="bf-y-axis-title" data-bf-y-axis-title="1" transform="rotate(-90 ' + titleX + " " + titleY + ')" x="' + titleX + '" y="' + titleY + '" text-anchor="middle">' + axisTitle + "</text>";
      const y0 = new Date(tx0).getUTCFullYear(), y1 = new Date(tx1).getUTCFullYear(), step = Math.max(1, Math.ceil((y1 - y0 + 1) / 8));
      for (let yr = y0; yr <= y1; yr += step) {
        const t = Date.UTC(yr, 0, 1);
        if (t < tx0 || t > tx1) continue;
        g += '<text x="' + x(t) + '" y="' + axisY + '" text-anchor="middle">' + yr + "</text>"
          + '<line class="vx" x1="' + x(t) + '" x2="' + x(t) + '" y1="' + T + '" y2="' + (H - B) + '"/>';
      }

      const focus = state.focusId;
      const focusLine = lines.find((l) => l.id === focus);
      const focusDd = focusLine && focusLine.mdd;

      // Compact annotation centered on the focus band (not full chart width).
      let headerSvg = "";
      if (focusDd && focusDd.depth < 0 && focusDd.peak && focusDd.trough) {
        const color = COLORS[focus];
        const who = shortName(focus, focusLine.zh);
        const dur = ddDuration(focusDd.peak, focusDd.trough);
        const bx1 = x(toT(focusDd.peak)), bx2 = x(toT(focusDd.trough));
        const bandMid = (Math.min(bx1, bx2) + Math.max(bx1, bx2)) / 2;
        const label = who + "  " + pct(focusDd.depth) + "  ·  历时 " + dur;
        const tw = Math.min(plotW - 8, Math.max(120, label.length * 7.1));
        let lx = bandMid;
        if (lx - tw / 2 < plotLeft + 2) lx = plotLeft + 2 + tw / 2;
        if (lx + tw / 2 > plotRight - 2) lx = plotRight - 2 - tw / 2;
        headerSvg += '<g class="bf-dd-anno" data-bf-dd-anno="' + focus + '">'
          + '<rect class="bf-dd-anno-bg" x="' + (lx - tw / 2).toFixed(1) + '" y="6" width="' + tw.toFixed(1) + '" height="24" rx="4" ry="4"/>'
          + '<circle cx="' + (lx - tw / 2 + 12).toFixed(1) + '" cy="18" r="3.5" fill="' + color + '"/>'
          + '<text class="bf-dd-anno-text" data-bf-dd-who="' + focus + '" data-bf-dd-depth="' + focus + '" data-bf-dd-dur="' + focus + '" x="' + lx.toFixed(1) + '" y="21" text-anchor="middle">' + label + "</text></g>";
      }

      // Focus band only (no on-curve amplitude pill).
      let bandSvg = "";
      if (focusDd && focusDd.depth < 0 && focusDd.peak && focusDd.trough) {
        const x1 = x(toT(focusDd.peak)), x2 = x(toT(focusDd.trough));
        const left = Math.min(x1, x2), right = Math.max(x1, x2);
        const color = COLORS[focus];
        bandSvg += '<rect class="bf-dd-focus-band" data-bf-dd-focus-band="' + focus + '" x="' + left.toFixed(1) + '" y="' + T + '" width="' + Math.max(1, right - left).toFixed(1) + '" height="' + (H - T - B) + '" fill="' + color + '"/>';
      }

      let pathSvg = "";
      let ddSvg = "";
      if (tbillLine) {
        pathSvg += '<path class="bf-line bf-tbill-line" stroke="' + COLORS.tbill + '" d="' + pathD(tbillLine.p, x, y) + '"/>';
      }
      if (principalLine) {
        // Neutral dash-dot; not focusable (no data-bf-line / pointer events).
        pathSvg += '<path class="bf-line bf-principal-line" stroke="#6e7380" d="' + pathD(principalLine.p, x, y) + '"/>';
      }
      const splitAtOfficial = (path, ots) => {
        if (!ots || !path.length) return { early: [], late: path };
        let i = 0;
        while (i < path.length && path[i][0] < ots) i++;
        if (i <= 0) return { early: [], late: path };
        if (i >= path.length) return { early: path, late: [] };
        // overlap one point so the polyline connects
        return { early: path.slice(0, i), late: path.slice(Math.max(0, i - 1)) };
      };
      const strokePath = (pts, sid, color, cls) => {
        if (!pts || pts.length < 2) return "";
        return '<path class="' + cls + '" data-bf-line="' + sid + '" stroke="' + color + '" d="' + pathD(pts, x, y) + '"/>';
      };
      lines.forEach((l) => {
        const dd = l.mdd;
        const color = COLORS[l.id];
        const isFocus = l.id === focus;
        const meta = data.series[l.id] || {};
        const ots = meta.officialTrStart || null;
        const dim = meta.hasPriceSplice && ots ? darken(color, 0.45) : color;
        const lineCls = "bf-line" + (isFocus ? " is-focus-line" : "");
        const parts = (dd && dd.depth < 0) ? splitDrawdown(l.p, dd.peak, dd.trough) : { before: l.p, mid: [], after: [] };
        const paintRun = (run, baseCls) => {
          if (!run || run.length < 2) return;
          const sp = splitAtOfficial(run, ots);
          if (sp.early.length > 1) pathSvg += strokePath(sp.early, l.id, dim, baseCls + " bf-line-splice");
          if (sp.late.length > 1) pathSvg += strokePath(sp.late, l.id, color, baseCls);
        };
        paintRun(parts.before, lineCls);
        paintRun(parts.after, lineCls);
        if (parts.mid.length > 1) {
          const peakPt = parts.mid[0], troughPt = parts.mid[parts.mid.length - 1];
          const segCls = "bf-dd-seg" + (isFocus ? " is-focus-seg" : " is-dim");
          // Drawdown highlight uses the live series color (official segment tone)
          const midColor = (ots && peakPt[0] < ots && troughPt[0] < ots) ? dim : color;
          ddSvg += '<path class="' + segCls + '" data-bf-dd-seg="' + l.id + '" data-bf-focus-target="' + l.id + '"'
            + ' data-bf-dd-peak="' + dd.peak + '" data-bf-dd-trough="' + dd.trough + '" data-bf-dd-depth="' + dd.depth + '"'
            + ' stroke="' + midColor + '" d="' + pathD(parts.mid, x, y) + '"/>';
          const dotCls = "bf-dd-dot" + (isFocus ? "" : " is-dim");
          ddSvg += '<circle class="' + dotCls + '" data-bf-dd-peak-dot="' + l.id + '" cx="' + x(toT(peakPt[0])).toFixed(1) + '" cy="' + y(peakPt[1]).toFixed(1) + '" r="' + (isFocus ? 4.2 : 3) + '" fill="' + midColor + '" stroke="#fff" stroke-width="1"/>';
          ddSvg += '<circle class="' + dotCls + '" data-bf-dd-trough-dot="' + l.id + '" cx="' + x(toT(troughPt[0])).toFixed(1) + '" cy="' + y(troughPt[1]).toFixed(1) + '" r="' + (isFocus ? 4.2 : 3) + '" fill="' + midColor + '" stroke="#fff" stroke-width="1"/>';
        } else if (!parts.mid.length) {
          paintRun(l.p, lineCls);
        }
      });

      // Stacked per-series intervals under the chart (non-overlapping hit targets; no merged chip).
      let bracketSvg = "";
      packed.items.forEach((w) => {
        const x1 = x(toT(w.peak)), x2 = x(toT(w.trough));
        const left = Math.min(x1, x2), right = Math.max(x1, x2);
        const row = w.row || 0;
        const yy = intervalBaseY + row * 22;
        const on = w.id === focus ? " is-active" : "";
        const label = shortName(w.id, w.zh) + " " + pct(w.depth);
        const hitW = Math.max(12, right - left);
        bracketSvg += '<g class="bf-dd-interval' + on + '" data-bf-dd-interval="' + w.id + '" data-bf-focus-target="' + w.id + '" data-bf-dd-row="' + row + '">'
          + '<line class="bf-dd-bracket" x1="' + left.toFixed(1) + '" x2="' + right.toFixed(1) + '" y1="' + yy + '" y2="' + yy + '" stroke="' + COLORS[w.id] + '"/>'
          + '<line class="bf-dd-bracket" x1="' + left.toFixed(1) + '" x2="' + left.toFixed(1) + '" y1="' + (yy - 4) + '" y2="' + (yy + 4) + '" stroke="' + COLORS[w.id] + '"/>'
          + '<line class="bf-dd-bracket" x1="' + right.toFixed(1) + '" x2="' + right.toFixed(1) + '" y1="' + (yy - 4) + '" y2="' + (yy + 4) + '" stroke="' + COLORS[w.id] + '"/>'
          + '<rect class="bf-dd-interval-hit" data-bf-focus-target="' + w.id + '" x="' + left.toFixed(1) + '" y="' + (yy - 9) + '" width="' + hitW.toFixed(1) + '" height="18"/>'
          + '<text class="bf-dd-interval-label" x="' + ((left + right) / 2).toFixed(1) + '" y="' + (yy + 4) + '" text-anchor="middle" fill="' + COLORS[w.id] + '">' + label + "</text>"
          + "</g>";
      });

      // Hit layer covers full plot width; clamp maps edge hovers onto first/last points.
      canvas.innerHTML = '<svg viewBox="0 0 ' + W + " " + H + '" width="100%" height="' + H + '">'
        + headerSvg
        + '<g class="grid">' + g + "</g>"
        + bandSvg + pathSvg + ddSvg + bracketSvg
        + '<g class="hover" visibility="hidden"><line y1="' + T + '" y2="' + (H - B) + '"/></g>'
        + '<rect class="hit" data-bf-hit="1" x="' + (plotLeft - 6) + '" y="' + T + '" width="' + (plotW + 12) + '" height="' + (H - T - B) + '" fill="transparent"/></svg>';

      const svg = canvas.querySelector("svg");
      const hov = svg.querySelector(".hover");
      const hit = svg.querySelector(".hit");
      canvas.querySelectorAll("[data-bf-focus-target]").forEach((el) => {
        el.addEventListener("click", (ev) => {
          ev.stopPropagation();
          setFocus(el.getAttribute("data-bf-focus-target"), true);
          draw();
        });
      });
      canvas.querySelectorAll("[data-bf-line]").forEach((el) => {
        el.addEventListener("click", (ev) => {
          ev.stopPropagation();
          setFocus(el.getAttribute("data-bf-line"), true);
          draw();
        });
      });
      const clientToSvgX = (clientX) => {
        // Prefer CTM so CSS letterboxing / max-height cannot skew hover mapping.
        if (svg.createSVGPoint && svg.getScreenCTM) {
          const pt = svg.createSVGPoint();
          pt.x = clientX; pt.y = 0;
          const ctm = svg.getScreenCTM();
          if (ctm) return pt.matrixTransform(ctm.inverse()).x;
        }
        const r = svg.getBoundingClientRect();
        return (clientX - r.left) * W / Math.max(1, r.width);
      };
      const clientToTime = (clientX) => {
        const svgX = clientToSvgX(clientX);
        const ratio = (svgX - plotLeft) / Math.max(1e-9, plotW);
        const clamped = Math.max(0, Math.min(1, ratio));
        return tx0 + clamped * (tx1 - tx0);
      };
      const nearestPoint = (path, t) => {
        if (!path || !path.length) return null;
        // Explicit endpoint snap when clamped to range ends.
        if (t <= toT(path[0][0])) return path[0];
        if (t >= toT(path[path.length - 1][0])) return path[path.length - 1];
        let b = path[0];
        for (let i = 0; i < path.length; i++) {
          const ti = toT(path[i][0]), tb = toT(b[0]);
          if (Math.abs(ti - t) < Math.abs(tb - t)) b = path[i];
        }
        return b;
      };
      const showPriceTip = (ev) => {
        const t = clientToTime(ev.clientX);
        const series = lines.concat(tbillLine ? [tbillLine] : []).concat(principalLine ? [principalLine] : []);
        const bits = series.map((l) => {
          const b = nearestPoint(l.p, t);
          if (!b) return { zh: l.zh, d: null, v: null, id: l.id, mdd: l.mdd };
          return { zh: l.zh, d: b[0], v: b[1], id: l.id, mdd: l.mdd };
        });
        const dateLabel = (bits.find((b) => b.id !== "principal" && b.d) || bits[0] || {}).d || "";
        const cx = x(t);
        hov.setAttribute("visibility", "visible");
        hov.querySelector("line").setAttribute("x1", cx);
        hov.querySelector("line").setAttribute("x2", cx);
        const head = state.excess ? "<b>" + dateLabel + " · 相对美债超额</b>" : "<b>" + dateLabel + "</b>";
        const extras = [];
        bits.forEach((b) => {
          if (b.mdd && b.mdd.depth < 0 && b.mdd.peak && b.mdd.trough && dateLabel >= b.mdd.peak && dateLabel <= b.mdd.trough) {
            extras.push('<div class="meta">' + shortName(b.id, b.zh) + (state.excess ? " 超额回撤 " : " 回撤 ") + pct(b.mdd.depth) + "（" + b.mdd.peak + " → " + b.mdd.trough + "）</div>");
          }
        });
        const retLabel = hoverReturnLabel();
        showTipAt(ev.clientX, ev.clientY,
          head + bits.map((b) => {
            const val = fmtNum(b.v);
            if (b.id === "principal") {
              return '<div class="dv-tip-row"><span>' + b.zh + "</span><span>" + val + "</span></div>";
            }
            // Late start: no data on the hover date → no return (avoid NaN/inf).
            const hasDay = b.d && dateLabel && b.d <= dateLabel;
            const principal = (state.mode === "dca" && !state.excess) ? principalOnDate(principalById[b.id] || [], dateLabel) : 100;
            const r = hasDay ? hoverReturnRate(b.v, { id: b.id, date: dateLabel, principal: principal, mode: state.mode, excess: state.excess }) : null;
            const ret = r == null ? "" : " · " + retLabel + " " + pctSigned(r);
            return '<div class="dv-tip-row"><span>' + b.zh + "</span><span>" + val + ret + "</span></div>";
          }).join("") + extras.join(""));
      };
      hit.addEventListener("mousemove", showPriceTip);
      hit.addEventListener("mouseleave", () => {
        hov.setAttribute("visibility", "hidden");
        hideTip();
      });
    };
    let brushBound = false;
    const brushGeom = () => {
      const BW = brushCanvas.clientWidth || 800, BH = 64, L = 72, R = 16, T = 6, B = 18;
      const tx0 = toT(histStart), tx1 = Math.max(tx0 + 1, toT(histEnd));
      const x = (t) => L + (t - tx0) / (tx1 - tx0) * (BW - L - R);
      return { BW: BW, BH: BH, L: L, R: R, T: T, B: B, tx0: tx0, tx1: tx1, x: x };
    };
    const clientToBrushDate = (clientX, svg, g) => {
      let svgX;
      if (svg && svg.createSVGPoint && svg.getScreenCTM) {
        const pt = svg.createSVGPoint();
        pt.x = clientX; pt.y = 0;
        const ctm = svg.getScreenCTM();
        if (ctm) svgX = pt.matrixTransform(ctm.inverse()).x;
      }
      if (svgX == null) {
        const r = svg.getBoundingClientRect();
        svgX = (clientX - r.left) * g.BW / Math.max(1, r.width);
      }
      const ratio = Math.max(0, Math.min(1, (svgX - g.L) / Math.max(1e-9, g.BW - g.L - g.R)));
      const t = g.tx0 + ratio * (g.tx1 - g.tx0);
      return new Date(t).toISOString().slice(0, 10);
    };
    const updateBrushSelection = () => {
      if (!brushCanvas) return;
      const svg = brushCanvas.querySelector("svg");
      if (!svg) return;
      const g = brushGeom();
      const selX1 = g.x(toT(state.startDate)), selX2 = g.x(toT(state.endDate));
      const left = Math.min(selX1, selX2), right = Math.max(selX1, selX2);
      const dims = svg.querySelectorAll(".bf-brush-dim");
      if (dims[0]) { dims[0].setAttribute("x", g.L); dims[0].setAttribute("width", Math.max(0, left - g.L).toFixed(1)); }
      if (dims[1]) { dims[1].setAttribute("x", right.toFixed(1)); dims[1].setAttribute("width", Math.max(0, (g.BW - g.R) - right).toFixed(1)); }
      const sel = svg.querySelector("[data-bf-brush-sel]");
      if (sel) { sel.setAttribute("x", left.toFixed(1)); sel.setAttribute("width", Math.max(2, right - left).toFixed(1)); }
      const hs = svg.querySelector('[data-bf-brush-handle="start"]');
      const he = svg.querySelector('[data-bf-brush-handle="end"]');
      if (hs) hs.setAttribute("x", (left - 4).toFixed(1));
      if (he) he.setAttribute("x", (right - 4).toFixed(1));
    };
    const drawBrush = () => {
      if (!brushCanvas) return;
      const g = brushGeom();
      const seriesIds = EQUITY.concat(state.showTbill && !state.excess ? ["tbill"] : []);
      let paths = "";
      seriesIds.forEach((sid) => {
        const raw = (data.series[sid] || {}).points || [];
        const pts = raw.filter((p) => p[0] >= histStart && p[0] <= histEnd);
        if (pts.length < 2) return;
        const base = pts[0][1];
        if (!(base > 0)) return;
        const norm = pts.map(([d, v]) => [d, v / base]);
        const vals = norm.map((p) => p[1]);
        let lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals);
        if (lo === hi) { lo -= 1; hi += 1; }
        const y = (v) => g.T + (hi - v) / (hi - lo) * (g.BH - g.T - g.B);
        const d = norm.map((p, i) => (i ? "L" : "M") + g.x(toT(p[0])).toFixed(1) + "," + y(p[1]).toFixed(1)).join("");
        const col = sid === "tbill" ? COLORS.tbill : COLORS[sid];
        paths += '<path class="bf-brush-line" stroke="' + col + '" d="' + d + '"/>';
      });
      const selX1 = g.x(toT(state.startDate)), selX2 = g.x(toT(state.endDate));
      const left = Math.min(selX1, selX2), right = Math.max(selX1, selX2);
      const y0 = new Date(g.tx0).getUTCFullYear(), y1 = new Date(g.tx1).getUTCFullYear();
      const step = Math.max(1, Math.ceil((y1 - y0 + 1) / 8));
      let ticks = "";
      for (let yr = y0; yr <= y1; yr += step) {
        const t = Date.UTC(yr, 0, 1);
        if (t < g.tx0 || t > g.tx1) continue;
        ticks += '<text x="' + g.x(t) + '" y="' + (g.BH - 4) + '" text-anchor="middle">' + yr + "</text>";
      }
      brushCanvas.innerHTML = '<svg viewBox="0 0 ' + g.BW + " " + g.BH + '" width="100%" height="' + g.BH + '" class="bf-brush-svg">'
        + '<rect class="bf-brush-track" x="' + g.L + '" y="' + g.T + '" width="' + (g.BW - g.L - g.R) + '" height="' + (g.BH - g.T - g.B) + '"/>'
        + paths
        + '<rect class="bf-brush-dim" x="' + g.L + '" y="' + g.T + '" width="' + Math.max(0, left - g.L).toFixed(1) + '" height="' + (g.BH - g.T - g.B) + '"/>'
        + '<rect class="bf-brush-dim" x="' + right.toFixed(1) + '" y="' + g.T + '" width="' + Math.max(0, (g.BW - g.R) - right).toFixed(1) + '" height="' + (g.BH - g.T - g.B) + '"/>'
        + '<rect class="bf-brush-sel" data-bf-brush-sel="1" x="' + left.toFixed(1) + '" y="' + g.T + '" width="' + Math.max(2, right - left).toFixed(1) + '" height="' + (g.BH - g.T - g.B) + '"/>'
        + '<rect class="bf-brush-handle" data-bf-brush-handle="start" x="' + (left - 4).toFixed(1) + '" y="' + (g.T - 2) + '" width="8" height="' + (g.BH - g.T - g.B + 4) + '" rx="2"/>'
        + '<rect class="bf-brush-handle" data-bf-brush-handle="end" x="' + (right - 4).toFixed(1) + '" y="' + (g.T - 2) + '" width="8" height="' + (g.BH - g.T - g.B + 4) + '" rx="2"/>'
        + '<g class="bf-brush-ticks">' + ticks + "</g></svg>";
      if (!brushBound) {
        brushBound = true;
        let drag = null;
        const onMove = (ev) => {
          if (!drag) return;
          const svg = brushCanvas.querySelector("svg");
          if (!svg) return;
          const gg = brushGeom();
          const d = clientToBrushDate(ev.clientX, svg, gg);
          if (drag.mode === "start") setRange(d, state.endDate, { silent: true });
          else if (drag.mode === "end") setRange(state.startDate, d, { silent: true });
          else if (drag.mode === "span") {
            const delta = toT(d) - drag.originT;
            let a = new Date(drag.start0 + delta).toISOString().slice(0, 10);
            let b = new Date(drag.end0 + delta).toISOString().slice(0, 10);
            const span = drag.end0 - drag.start0;
            if (a < histStart) { a = histStart; b = new Date(toT(a) + span).toISOString().slice(0, 10); }
            if (b > histEnd) { b = histEnd; a = new Date(toT(b) - span).toISOString().slice(0, 10); if (a < histStart) a = histStart; }
            setRange(a, b, { silent: true });
          }
          state.focusPinned = false;
          updateBrushSelection();
          draw();
        };
        const onUp = () => { drag = null; window.removeEventListener("pointermove", onMove); window.removeEventListener("pointerup", onUp); };
        brushCanvas.addEventListener("pointerdown", (ev) => {
          const t = ev.target;
          if (!t || !t.getAttribute) return;
          const handle = t.getAttribute("data-bf-brush-handle");
          const isSel = t.getAttribute("data-bf-brush-sel");
          if (!handle && !isSel) return;
          ev.preventDefault();
          const svg = brushCanvas.querySelector("svg");
          const gg = brushGeom();
          if (handle) drag = { mode: handle };
          else drag = { mode: "span", originT: toT(clientToBrushDate(ev.clientX, svg, gg)), start0: toT(state.startDate), end0: toT(state.endDate) };
          window.addEventListener("pointermove", onMove);
          window.addEventListener("pointerup", onUp);
        });
      }
    };

    setRange(state.startDate, state.endDate, { silent: true });
    setRange(state.startDate, state.endDate, { silent: true });
    document.querySelectorAll("[data-bf-mode]").forEach((b) => {
      b.addEventListener("click", () => {
        state.mode = b.getAttribute("data-bf-mode");
        state.focusPinned = false;
        document.querySelectorAll("[data-bf-mode]").forEach((z) => z.setAttribute("aria-pressed", z === b ? "true" : "false"));
        draw(); drawBrush();
      });
    });
    document.querySelectorAll("[data-bf-scale]").forEach((b) => {
      b.addEventListener("click", () => {
        state.isLog = b.getAttribute("data-bf-scale") === "log";
        document.querySelectorAll("[data-bf-scale]").forEach((z) => z.setAttribute("aria-pressed", z === b ? "true" : "false"));
        draw();
      });
    });
    document.querySelectorAll("[data-bf-tbill]").forEach((b) => {
      b.addEventListener("click", () => {
        state.showTbill = b.getAttribute("data-bf-tbill") === "on";
        document.querySelectorAll("[data-bf-tbill]").forEach((z) => z.setAttribute("aria-pressed", z === b ? "true" : "false"));
        draw(); drawBrush();
      });
    });
    document.querySelectorAll("[data-bf-excess]").forEach((b) => {
      b.addEventListener("click", () => {
        state.excess = b.getAttribute("data-bf-excess") === "on";
        state.focusPinned = false;
        document.querySelectorAll("[data-bf-excess]").forEach((z) => z.setAttribute("aria-pressed", z === b ? "true" : "false"));
        draw(); drawBrush();
      });
    });
    draw();
    drawBrush();
    let rt;
    window.addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(() => { draw(); drawBrush(); }, 150); });
  }

  // --- root portal: hover theme + fly into domain-switch ---
  function initPortal() {
    const body = document.body;
    if (!body || !body.hasAttribute("data-portal")) return;
    // This IIFE does not share the first-bundle `root`/`ls`/`applyTheme`.
    const root = document.documentElement;
    const ls = {
      get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } },
      set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} },
    };
    const mq = window.matchMedia ? window.matchMedia("(prefers-color-scheme: light)") : null;
    const applyTheme = (pref) => {
      const t = pref === "auto" ? (mq && mq.matches ? "light" : "dark") : (pref === "light" ? "light" : "dark");
      root.setAttribute("data-theme", t);
      if (pref === "auto") root.setAttribute("data-theme-pref", "auto"); else root.removeAttribute("data-theme-pref");
      const domain = body.getAttribute("data-portal-hover") || "ai";
      const icon = document.querySelector('link[rel="icon"]');
      const apple = document.querySelector('link[rel="apple-touch-icon"]');
      if (icon) icon.href = "/favicon-" + domain + "-" + t + ".svg";
      if (apple) apple.href = "/apple-touch-" + domain + "-" + t + ".png";
    };
    const tiles = Array.from(document.querySelectorAll(".portal-tile"));
    const targets = Array.from(document.querySelectorAll(".portal-switch-target a"));
    const reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    const setHover = (id) => {
      if (id) body.setAttribute("data-portal-hover", id);
      else body.removeAttribute("data-portal-hover");
      tiles.forEach((t) => t.classList.toggle("is-hot", !!(id && t.getAttribute("data-domain") === id)));
      if (id) {
        const theme = root.getAttribute("data-theme") === "light" ? "light" : "dark";
        const icon = document.querySelector('link[rel="icon"]');
        const apple = document.querySelector('link[rel="apple-touch-icon"]');
        if (icon) icon.href = "/favicon-" + id + "-" + theme + ".svg";
        if (apple) apple.href = "/apple-touch-" + id + "-" + theme + ".png";
      }
    };
    tiles.forEach((tile) => {
      const id = tile.getAttribute("data-domain");
      tile.addEventListener("mouseenter", () => setHover(id));
      tile.addEventListener("mouseleave", () => { if (body.classList.contains("is-flying")) return; setHover(null); });
      tile.addEventListener("focus", () => setHover(id));
      tile.addEventListener("blur", () => { if (body.classList.contains("is-flying")) return; setHover(null); });
      tile.addEventListener("click", (e) => {
        if (e.defaultPrevented) return;
        if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        if (reduce) {
          try {
            const pills = tiles.map((el) => ({
              id: el.getAttribute("data-domain"),
              name: ((el.querySelector(".portal-name") || {}).textContent || el.getAttribute("data-domain") || "").trim(),
            }));
            sessionStorage.setItem("pn-portal-handoff", JSON.stringify({ domain: id, pills, theme: root.getAttribute("data-theme") || "dark", ts: Date.now() }));
          } catch (err) {}
          return; // native navigation
        }
        e.preventDefault();
        const href = tile.getAttribute("href");
        tile.classList.add("is-pressed", "is-hot");
        setHover(id);
        const from = tiles.map((t) => t.getBoundingClientRect());
        // Force layout of hidden targets
        const flyBox = document.querySelector(".portal-fly-targets");
        if (flyBox) {
          flyBox.style.visibility = "hidden";
          flyBox.style.opacity = "0";
          flyBox.style.pointerEvents = "none";
        }
        const to = targets.map((t) => t.getBoundingClientRect());
        const picked = tiles.indexOf(tile);
        const pressMs = 70;
        const flyMs = 580;
        const startAt = performance.now();
        body.classList.add("is-flying");
        tiles.forEach((t, i) => {
          const r = from[i];
          t.classList.add("is-fly");
          t.style.transform = "none";
          t.style.minHeight = "0";
          t.style.left = r.left + "px";
          t.style.top = r.top + "px";
          t.style.width = r.width + "px";
          t.style.height = r.height + "px";
          // Fill active / fade others toward pill look
          if (t.getAttribute("data-domain") === id) {
            t.style.background = getComputedStyle(t).getPropertyValue("--tile-accent").trim();
            t.style.color = getComputedStyle(t).getPropertyValue("--tile-ink").trim();
            t.style.borderColor = "transparent";
          }
        });
        const tick = (now) => {
          const elapsed = now - startAt - pressMs;
          if (elapsed < 0) { requestAnimationFrame(tick); return; }
          const tAll = Math.min(1, elapsed / flyMs);
          tiles.forEach((t, i) => {
            const delay = 0.07 * Math.abs(i - picked);
            const local = Math.max(0, Math.min(1, (tAll - delay) / Math.max(0.001, 1 - delay)));
            const ease = 1 - Math.pow(1 - local, 3);
            const fr = from[i];
            const tr = to[i] || to[0];
            const x = fr.left + (tr.left - fr.left) * ease;
            const y0 = fr.top + (tr.top - fr.top) * ease;
            const arc = -Math.sin(Math.PI * ease) * (window.innerWidth < 720 ? 28 : 56);
            const w = fr.width + (tr.width - fr.width) * ease;
            const h = fr.height + (tr.height - fr.height) * ease;
            const radius = 22 + (tr.height / 2 - 22) * ease;
            t.style.left = x + "px";
            t.style.top = (y0 + arc) + "px";
            t.style.width = w + "px";
            t.style.height = h + "px";
            t.style.minHeight = "0";
            t.style.borderRadius = radius + "px";
            t.style.padding = (0.3 * (1 - ease)) + "rem " + (0.85 - 0.4 * ease) + "rem";
            if (ease > 0.55) {
              const accent = getComputedStyle(t).getPropertyValue("--tile-accent").trim();
              const ink = getComputedStyle(t).getPropertyValue("--tile-ink").trim();
              if (t.getAttribute("data-domain") === id) {
                t.style.background = accent;
                t.style.color = ink;
              } else {
                t.style.background = getComputedStyle(document.body).getPropertyValue("--card").trim() || "#161c26";
                t.style.color = getComputedStyle(document.body).getPropertyValue("--muted").trim() || "#8b97a5";
              }
            }
          });
          if (tAll < 1) requestAnimationFrame(tick);
          else {
            // Snap exactly onto targets, then navigate — no dual UI left behind
            tiles.forEach((t, i) => {
              const tr = to[i];
              if (!tr) return;
              t.style.left = tr.left + "px";
              t.style.top = tr.top + "px";
              t.style.width = tr.width + "px";
              t.style.height = tr.height + "px";
              t.style.minHeight = "0";
              t.style.borderRadius = (tr.height / 2) + "px";
            });
            if (flyBox) {
              // Show the domain logo next to the landed pills (pills themselves are the flying tiles).
              setHover(id); // keep the picked domain's logo even if the pointer left the tile
              flyBox.classList.add("is-landed");
              flyBox.style.visibility = "visible";
              flyBox.style.opacity = "1";
            }
            setTimeout(() => {
              try {
                const pills = tiles.map((el) => ({
                  id: el.getAttribute("data-domain"),
                  name: ((el.querySelector(".portal-name") || {}).textContent || el.getAttribute("data-domain") || "").trim(),
                }));
                sessionStorage.setItem("pn-portal-handoff", JSON.stringify({
                  domain: id,
                  pills,
                  theme: root.getAttribute("data-theme") || "dark",
                  ts: Date.now(),
                }));
              } catch (err) {}
              location.href = href;
            }, 120);
          }
        };
        setTimeout(() => requestAnimationFrame(tick), pressMs);
      });
    });
    const themeBtn = document.querySelector("[data-portal-theme]");
    if (themeBtn) {
      themeBtn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        try {
          const cur = root.getAttribute("data-theme") === "light" ? "light" : "dark";
          const next = cur === "light" ? "dark" : "light";
          ls.set("pn-theme", next);
          applyTheme(next);
        } catch (err) {
          console.warn("portal theme toggle failed", err);
        }
      });
    }
  }


  // --- portal → domain handoff: drop the header clone once the real header is laid out ---
  (function managePortalHandoff() {
    const root = document.documentElement;
    const ssGet = () => { try { return sessionStorage.getItem("pn-portal-handoff"); } catch (e) { return null; } };
    const clones = () => Array.from(document.querySelectorAll("#pn-handoff"));
    const sweep = () => {
      clones().forEach((el) => el.remove());
      root.classList.remove("pn-handoff");
      root.removeAttribute("data-handoff-domain");
    };
    const finish = () => {
      window.__pnHandoffCleared = true;
      try { sessionStorage.removeItem("pn-portal-handoff"); } catch (e) {}
      sweep();
    };
    const watch = () => {
      try {
        const mo = new MutationObserver(() => {
          if (window.__pnHandoffCleared && (document.getElementById("pn-handoff") || root.classList.contains("pn-handoff"))) sweep();
        });
        mo.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
      } catch (e) {}
    };
    watch();
    window.addEventListener("pageshow", (e) => {
      if (e.persisted && (document.getElementById("pn-handoff") || root.classList.contains("pn-handoff"))) finish();
    });
    const pendingNow = !!ssGet() || root.classList.contains("pn-handoff") || clones().length > 0;
    if (!pendingNow) {
      // No handoff for this load: make sure nothing stale is shown, and block any late clone.
      window.__pnHandoffCleared = true;
      sweep();
      return;
    }
    armed = true;
    const realHeader = () => document.querySelector("body > .header .domain-switch");
    const afterHeader = () => {
      // two frames so clone and real header share one paint; timers as rAF fallback.
      requestAnimationFrame(() => requestAnimationFrame(finish));
      setTimeout(finish, 320);
    };
    if (realHeader() || document.readyState !== "loading") afterHeader();
    else document.addEventListener("DOMContentLoaded", afterHeader, { once: true });
    // Absolute upper bound: the clone can never stay forever.
    setTimeout(finish, 4000);
  })();

  try { initBuffettChart(); } catch (err) { console.warn("buffett init failed", err); }
  try { initPortal(); } catch (err) { console.warn("portal init failed", err); }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
