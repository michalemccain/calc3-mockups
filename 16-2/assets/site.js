
/* 16.2 shared page script: menu, glossary, tooltips, jump-to search, quick checks, interactive type I region.
   Reading preferences (theme, text size, glossary panel) are kept in this browser with localStorage only. */
(function () {
  const CUR_PAGE = document.body.getAttribute("data-page") || "index.html";
  const $ = (s, r=document) => r.querySelector(s);
  const $$ = (s, r=document) => [...r.querySelectorAll(s)];
  const toast = (msg) => {
    const el = $("#toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.remove("show"), 2600);
  };
  const typeset = (el) => {
    if (window.MathJax && MathJax.typesetPromise) {
      return MathJax.typesetPromise(el ? [el] : undefined).catch(() => {});
    }
    return Promise.resolve();
  };

  /* theme + font size */
  const root = document.documentElement;
  const savedTheme = localStorage.getItem("c16theme");
  if (savedTheme) root.setAttribute("data-theme", savedTheme);
  else if (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) {
    root.setAttribute("data-theme", "dark");
  }
  const savedFs = localStorage.getItem("c16fs");
  if (savedFs) root.style.setProperty("--fs", savedFs);
  $("#themeBtn").addEventListener("click", () => {
    const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
    root.setAttribute("data-theme", next);
    localStorage.setItem("c16theme", next);
  });
  const clampFs = (px) => Math.min(22, Math.max(15, px));
  const bumpFs = (d) => {
    const cur = parseFloat(getComputedStyle(root).getPropertyValue("--fs")) || 18;
    const next = clampFs(cur + d) + "px";
    root.style.setProperty("--fs", next);
    localStorage.setItem("c16fs", next);
  };
  $("#fsUp").addEventListener("click", () => bumpFs(1));
  $("#fsDown").addEventListener("click", () => bumpFs(-1));

  /* previous / next (standalone mock) */
  document.addEventListener("click", (e) => {
    const a = e.target.closest("[data-dummy]");
    if (!a) return;
    e.preventDefault();
    toast(a.getAttribute("data-dummy") === "prev"
      ? "This is a standalone mock — Previous would go to §16.1."
      : "This is a standalone mock — Next would go to §16.3.");
  });
  $$("[data-proxy]").forEach(b => b.addEventListener("click", () => $("#" + b.getAttribute("data-proxy")).click()));
  const syncThemeBtn = () => $("#themeBtn").setAttribute("aria-pressed", root.getAttribute("data-theme") === "dark" ? "true" : "false");
  syncThemeBtn();
  $("#themeBtn").addEventListener("click", () => setTimeout(syncThemeBtn, 0));

  /* contents dropdown */
  const wrap = $("#contentsWrap");
  const setContents = (open) => {
    wrap.classList.toggle("open", open);
    $("#contentsBtn").setAttribute("aria-expanded", open ? "true" : "false");
  };
  $("#contentsBtn").addEventListener("click", (e) => {
    e.stopPropagation();
    const open = !wrap.classList.contains("open");
    setContents(open);
    if (open) { const first = $("#contentsMenu a"); first && first.focus(); }
  });
  $("#contentsMenu").addEventListener("keydown", (e) => {
    const items = $$("#contentsMenu a");
    const i = items.indexOf(document.activeElement);
    if (e.key === "ArrowDown") { e.preventDefault(); items[(i + 1) % items.length].focus(); }
    if (e.key === "ArrowUp") { e.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); }
    if (e.key === "Escape") { setContents(false); $("#contentsBtn").focus(); }
  });
  document.addEventListener("click", (e) => { if (!wrap.contains(e.target)) setContents(false); });
  wrap.addEventListener("focusout", (e) => { if (!wrap.contains(e.relatedTarget)) setContents(false); });

  /* progress */
  const bar = $("#progressBar"), barWrap = $("#progressWrap");
  const onScroll = () => {
    const h = document.documentElement;
    const max = h.scrollHeight - h.clientHeight;
    const p = max > 0 ? (h.scrollTop / max) * 100 : 0;
    bar.style.width = p + "%";
    barWrap.setAttribute("aria-valuenow", String(Math.round(p)));
  };
  document.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* phones: Glossary button hides while scrolling down (so it never sits on sliders or text) and returns on scroll up */
  (function () {
    const fab = $("#drawerTab"), phone = window.matchMedia("(max-width: 640px)");
    let lastY = window.scrollY;
    document.addEventListener("scroll", () => {
      const y = window.scrollY, h = document.documentElement;
      if (!phone.matches) { fab.classList.remove("fab-hide"); lastY = y; return; }
      const nearEnd = y + h.clientHeight > h.scrollHeight - 80;
      if (y > lastY + 6 && y > 120 && !nearEnd) fab.classList.add("fab-hide");
      else if (y < lastY - 6 || nearEnd || y <= 120) fab.classList.remove("fab-hide");
      if (Math.abs(y - lastY) > 6) lastY = y;
    }, { passive: true });
  })();

  /* section menu (sidebar on wide screens, slide-out drawer below 1200px) */
  const toc = $("#toc");
  const backdrop = $("#backdrop");
  const syncLock = () => root.classList.toggle("scroll-lock", backdrop.classList.contains("show"));
  new MutationObserver(syncLock).observe(backdrop, { attributes: true, attributeFilter: ["class"] });
  const tocDrawerMode = window.matchMedia("(max-width: 1199px)");
  function setToc(open, focusBack) {
    toc.classList.toggle("open", open);
    $("#tocToggle").setAttribute("aria-expanded", open ? "true" : "false");
    if (open) {
      closeDrawer(false);
      backdrop.classList.add("show");
      const act = toc.querySelector(".toc-sub a.active") || toc.querySelector(".toc-list li.current > a") || toc.querySelector(".toc-list a");
      setTimeout(() => act && act.focus({ preventScroll: true }), 80);
    } else if (!$("#drawer").classList.contains("open") || isDocked()) {
      backdrop.classList.remove("show");
    }
    if (!open && focusBack) $("#tocToggle").focus();
  }
  const closeOverlays = () => {
    if (toc.classList.contains("open")) setToc(false, true);
    if (!isDocked()) closeDrawer();
  };
  $("#tocToggle").addEventListener("click", () => setToc(!toc.classList.contains("open")));
  $("#tocClose").addEventListener("click", () => setToc(false, true));
  toc.addEventListener("keydown", (e) => {
    if (e.key !== "Tab" || !tocDrawerMode.matches || !toc.classList.contains("open")) return;
    const f = $$("a, button", toc).filter(el => el.offsetParent !== null);
    if (!f.length) return;
    if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
  });
  tocDrawerMode.addEventListener && tocDrawerMode.addEventListener("change", () => { if (!tocDrawerMode.matches && toc.classList.contains("open")) setToc(false); });

  /* scrollspy: highlight the in-page heading being read (nested under the current page in the menu) */
  const tocLinks = $$(".toc-sub a");
  const spyTargets = tocLinks.map(a => document.getElementById(a.getAttribute("href").slice(1))).filter(Boolean);
  let spyRaf = 0, lastActive = null;
  function spy() {
    spyRaf = 0;
    const line = (parseFloat(getComputedStyle(root).getPropertyValue("--nav-h")) || 56) + window.innerHeight * 0.3;
    let cur = null;
    spyTargets.forEach(t => { if (t.offsetParent !== null && t.getBoundingClientRect().top <= line) cur = t; });
    const h = document.documentElement;
    if (h.scrollTop + h.clientHeight >= h.scrollHeight - 4 && spyTargets.length) {
      const vis = spyTargets.filter(t => t.getBoundingClientRect().top < window.innerHeight);
      if (vis.length) cur = vis[vis.length - 1];
    }
    if (cur === lastActive) return;
    lastActive = cur;
    tocLinks.forEach(a => {
      const on = !!cur && a.getAttribute("href") === "#" + cur.id;
      a.classList.toggle("active", on);
      if (on) a.setAttribute("aria-current", "location"); else a.removeAttribute("aria-current");
      if (on && !tocDrawerMode.matches) {
        const r = a.getBoundingClientRect(), tr = toc.getBoundingClientRect();
        if (r.top < tr.top + 40 || r.bottom > tr.bottom - 40) toc.scrollTop += r.top - tr.top - tr.height / 3;
      }
    });
  }
  document.addEventListener("scroll", () => { if (!spyRaf) spyRaf = requestAnimationFrame(spy); }, { passive: true });
  window.addEventListener("resize", () => { lastActive = undefined; spy(); });
  setTimeout(spy, 50);

  /* accordions */
  function setOpen(acc, open) {
    acc.classList.toggle("is-open", open);
    const btn = acc.querySelector(":scope > .acc-btn");
    if (btn) btn.setAttribute("aria-expanded", open ? "true" : "false");
  }
  $$(".subacc, .mini-acc").forEach(acc => {
    const btn = acc.querySelector(":scope > .acc-btn");
    if (!btn) return;
    btn.addEventListener("click", () => setOpen(acc, !acc.classList.contains("is-open")));
  });
  $("#expandAll") && $("#expandAll").addEventListener("click", () => $$(".subacc").forEach(a => setOpen(a, true)));
  $("#collapseAll") && $("#collapseAll").addEventListener("click", () => $$(".subacc").forEach(a => setOpen(a, false)));

  const reduceMotionQ = window.matchMedia("(prefers-reduced-motion: reduce)");
  function goTo(target, block) {
    requestAnimationFrame(() => {
      target.scrollIntoView({ behavior: reduceMotionQ.matches ? "auto" : "smooth", block: block || "start" });
      if (target.matches("section, h2, h3, figure, article, div")) {
        if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
        target.focus({ preventScroll: true });
      }
      if (history.replaceState && target.id) history.replaceState(null, "", "#" + target.id);
    });
  }
  function openAncestors(el) {
    let n = el;
    while (n && n !== document.body) {
      if (n.classList && (n.classList.contains("subacc") || n.classList.contains("mini-acc"))) setOpen(n, true);
      n = n.parentElement;
    }
  }

  /* in-page hash links: open parent accordion first */
  document.addEventListener("click", (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const id = a.getAttribute("href").slice(1);
    if (!id) return;
    const target = document.getElementById(id);
    if (!target) return;
    e.preventDefault();
    setContents(false);
    if (toc.classList.contains("open")) setToc(false);
    openAncestors(target);
    goTo(target);
  });

  /* drawer */
  const drawer = $("#drawer");
  let drawerReturn = null;
  const dockQ = window.matchMedia("(min-width: 1500px)");
  let dockPref = localStorage.getItem("c16dock") !== "closed";
  function isDocked() { return dockQ.matches && root.classList.contains("gloss-docked"); }
  function applyDock() {
    if (dockQ.matches && dockPref) {
      root.classList.add("gloss-docked");
      drawer.hidden = false; drawer.classList.add("open");
      backdrop.classList.toggle("show", toc.classList.contains("open"));
      $("#drawerTab").setAttribute("aria-expanded", "true");
      typeset(drawer);
    } else if (root.classList.contains("gloss-docked")) {
      root.classList.remove("gloss-docked");
      drawer.classList.remove("open"); drawer.hidden = true;
      $("#drawerTab").setAttribute("aria-expanded", "false");
    }
  }
  function openDrawer() {
    if (dockQ.matches) { dockPref = true; localStorage.setItem("c16dock", "open"); applyDock(); return; }
    drawerReturn = document.activeElement;
    drawer.hidden = false;
    setTimeout(() => { const c = $("#drawerClose"); c && c.focus({ preventScroll: true }); }, 60);
    requestAnimationFrame(() => drawer.classList.add("open"));
    backdrop.classList.add("show");
    $("#drawerTab").setAttribute("aria-expanded", "true");
    typeset(drawer);
  }
  function closeDrawer(hideBackdrop=true) {
    if (isDocked()) { dockPref = false; localStorage.setItem("c16dock", "closed"); root.classList.remove("gloss-docked"); }
    drawer.classList.remove("open");
    $("#drawerTab").setAttribute("aria-expanded", "false");
    if (hideBackdrop) backdrop.classList.remove("show");
    setTimeout(() => { if (!drawer.classList.contains("open")) drawer.hidden = true; }, 320);
    if (drawerReturn && drawer.contains(document.activeElement)) { try { drawerReturn.focus({ preventScroll: true }); } catch (e) {} }
  }
  $("#drawerTab").addEventListener("click", () => {
    if (drawer.classList.contains("open")) closeDrawer();
    else if (dockQ.matches) { dockPref = true; localStorage.setItem("c16dock", "open"); applyDock(); }
    else { if (toc.classList.contains("open")) setToc(false); openDrawer(); }
  });
  dockQ.addEventListener && dockQ.addEventListener("change", applyDock);
  applyDock();
  $("#drawerClose").addEventListener("click", () => closeDrawer());
  (function () {
    const head = drawer.querySelector("header");
    let y0 = null;
    head.addEventListener("touchstart", (e) => { y0 = e.touches[0].clientY; }, { passive: true });
    head.addEventListener("touchend", (e) => {
      if (y0 !== null && e.changedTouches[0].clientY - y0 > 60 && window.matchMedia("(max-width: 640px)").matches) closeDrawer();
      y0 = null;
    }, { passive: true });
  })();
  backdrop.addEventListener("click", closeOverlays);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (!$("#jump").hidden) return;
      closeTooltip(); closeOverlays(); setContents(false);
    }
  });
  function flash(target) {
    target.classList.add("term-flash");
    setTimeout(() => target.classList.remove("term-flash"), 1600);
  }
  function splitHref(href) {
    const i = href.indexOf("#");
    return { page: (i < 0 ? href : href.slice(0, i)) || CUR_PAGE, id: i < 0 ? "" : href.slice(i + 1) };
  }
  $$(".glos").forEach(btn => {
    btn.addEventListener("click", () => {
      const href = btn.getAttribute("data-href");
      if (!href) return;
      const { page, id } = splitHref(href);
      if (page !== CUR_PAGE) { location.href = href; return; }
      const target = document.getElementById(id);
      if (!target) return;
      if (!isDocked()) closeDrawer();
      openAncestors(target);
      setTimeout(() => {
        target.scrollIntoView({ behavior: reduceMotionQ.matches ? "auto" : "smooth", block: "center" });
        flash(target);
      }, 200);
    });
  });


  /* jump-to palette: "/" or Ctrl/Cmd-K */
  const jump = $("#jump"), jIn = $("#jumpInput"), jList = $("#jumpList");
  let jItems = null, jSel = 0, jReturn = null;
  function buildJump() {
    return (window.C16_INDEX || []).map(e => ({ kind: e.k, label: e.t, page: e.p, anchor: e.a, where: e.w, term: !!e.term }));
  }
  function renderJump() {
    const q = jIn.value.trim().toLowerCase();
    const words = q.split(/\s+/).filter(Boolean);
    const res = jItems.filter(it => words.every(w => (it.label + " " + it.kind + " " + (it.where || "")).toLowerCase().includes(w))).slice(0, 40);
    jSel = Math.min(jSel, Math.max(0, res.length - 1));
    jList.innerHTML = "";
    if (!res.length) { jList.innerHTML = '<li class="jump-empty" role="option" aria-disabled="true">No matches</li>'; jIn.removeAttribute("aria-activedescendant"); return res; }
    res.forEach((it, i) => {
      const li = document.createElement("li");
      li.id = "jopt-" + i; li.setAttribute("role", "option"); li.setAttribute("aria-selected", i === jSel ? "true" : "false");
      li.innerHTML = '<span class="t"></span><span class="where"></span><span class="kind"></span>';
      li.querySelector(".t").textContent = it.label; li.querySelector(".kind").textContent = it.kind;
      li.querySelector(".where").textContent = it.page === CUR_PAGE ? "this page" : (it.where || "");
      li.addEventListener("mousemove", () => { if (jSel !== i) { jSel = i; mark(); } });
      li.addEventListener("click", () => choose(it));
      jList.appendChild(li);
    });
    mark();
    jList._res = res;
    return res;
  }
  function mark() {
    $$("li[role=option]", jList).forEach((li, i) => li.setAttribute("aria-selected", i === jSel ? "true" : "false"));
    const cur = $("#jopt-" + jSel);
    if (cur) { jIn.setAttribute("aria-activedescendant", cur.id); cur.scrollIntoView({ block: "nearest" }); }
  }
  function openJump() {
    if (!jItems) jItems = buildJump();
    jReturn = document.activeElement;
    if (toc.classList.contains("open")) setToc(false);
    setContents(false); closeTooltip();
    jump.hidden = false; root.classList.add("scroll-lock");
    jIn.value = ""; jSel = 0; renderJump();
    setTimeout(() => jIn.focus(), 20);
  }
  function closeJump(restore) {
    jump.hidden = true; syncLock();
    if (restore !== false && jReturn && jReturn.focus) jReturn.focus({ preventScroll: true });
  }
  function choose(it) {
    closeJump(false);
    if (it.page !== CUR_PAGE) { location.href = it.page + (it.anchor ? "#" + it.anchor : ""); return; }
    if (!it.anchor) { window.scrollTo({ top: 0, behavior: reduceMotionQ.matches ? "auto" : "smooth" }); return; }
    const target = document.getElementById(it.anchor);
    if (!target) return;
    openAncestors(target);
    goTo(target, it.term ? "center" : "start");
    if (it.term) { target.classList.add("term-flash"); setTimeout(() => target.classList.remove("term-flash"), 1600); }
  }
  jIn.addEventListener("input", () => { jSel = 0; renderJump(); });
  jIn.addEventListener("keydown", (e) => {
    const res = jList._res || [];
    if (e.key === "ArrowDown") { e.preventDefault(); jSel = Math.min(res.length - 1, jSel + 1); mark(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); jSel = Math.max(0, jSel - 1); mark(); }
    else if (e.key === "Enter") { e.preventDefault(); if (res[jSel]) choose(res[jSel]); }
    else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); closeJump(); }
    else if (e.key === "Tab") { e.preventDefault(); }
  });
  jump.addEventListener("click", (e) => { if (e.target === jump) closeJump(); });
  $("#searchBtn").addEventListener("click", openJump);
  $("#tocSearch").addEventListener("click", openJump);
  document.addEventListener("keydown", (e) => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) || document.activeElement.isContentEditable;
    if ((e.key === "k" || e.key === "K") && (e.metaKey || e.ctrlKey)) { e.preventDefault(); jump.hidden ? openJump() : closeJump(); }
    else if (e.key === "/" && !typing && jump.hidden) { e.preventDefault(); openJump(); }
  });

  /* tooltips: hover + tap, one at a time, MathJax inside */
  const tip = $("#tooltip");
  let tipAnchor = null;
  function closeTooltip() {
    tip.classList.remove("show");
    tip.innerHTML = "";
    tipAnchor = null;
  }
  function placeTip(anchor) {
    const r = anchor.getBoundingClientRect();
    tip.style.left = "0px"; tip.style.top = "0px";
    const tw = tip.offsetWidth, th = tip.offsetHeight;
    let left = r.left + window.scrollX + r.width / 2 - tw / 2;
    let top = r.bottom + window.scrollY + 8;
    left = Math.max(8 + window.scrollX, Math.min(left, window.scrollX + document.documentElement.clientWidth - tw - 8));
    if (r.bottom + th + 16 > window.innerHeight && r.top > th + 16) {
      top = r.top + window.scrollY - th - 8;
    }
    tip.style.left = left + "px";
    tip.style.top = top + "px";
  }
  function openTooltip(anchor, fromHover) {
    if (tipAnchor === anchor && tip.classList.contains("show")) { if (!fromHover) closeTooltip(); return; }
    tipAnchor = anchor;
    const title = anchor.getAttribute("data-tip-title") || "Term";
    const body = anchor.getAttribute("data-tip") || "";
    tip.innerHTML = '<button type="button" class="close" aria-label="Close">×</button><div class="tip-title"></div><div class="tip-body"></div>';
    tip.querySelector(".tip-title").textContent = title;
    tip.querySelector(".tip-body").innerHTML = body;
    tip.querySelector(".close").addEventListener("click", (e) => { e.stopPropagation(); closeTooltip(); });
    tip.classList.add("show");
    placeTip(anchor);
    typeset(tip).then(() => placeTip(anchor));
  }
  $$(".term").forEach(btn => {
    btn.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); openTooltip(btn); });
    btn.addEventListener("mouseenter", () => {
      if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) openTooltip(btn, true);
    });
    btn.addEventListener("mouseleave", (e) => {
      if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
      const to = e.relatedTarget;
      if (to && (tip === to || tip.contains(to))) return;
      closeTooltip();
    });
    btn.addEventListener("focus", () => {
      let kb = false;
      try { kb = btn.matches(":focus-visible"); } catch (e) {}
      if (kb && !(tipAnchor === btn && tip.classList.contains("show"))) openTooltip(btn);
    });
  });
  tip.addEventListener("mouseleave", (e) => {
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const to = e.relatedTarget;
    if (to && tipAnchor && (to === tipAnchor || tipAnchor.contains(to))) return;
    closeTooltip();
  });
  window.addEventListener("resize", () => { if (tipAnchor) placeTip(tipAnchor); });
  const outside = (e) => {
    if (tip.classList.contains("show") && !tip.contains(e.target) && !e.target.closest(".term")) closeTooltip();
  };
  document.addEventListener("click", outside);
  document.addEventListener("touchstart", outside, { passive: true });
  document.addEventListener("scroll", () => { if (tipAnchor) placeTip(tipAnchor); }, { passive: true });

  /* step-by-step Example 1 */
  if ($("#ex1Next")) {
  let stepN = 0;
  const steps = $$("#ex1-sol .step");
  const showSteps = (n) => {
    stepN = n;
    steps.forEach((s, i) => s.classList.toggle("shown", i < n));
    const btn = $("#ex1Next");
    if (n >= steps.length) btn.textContent = "All steps revealed";
    else btn.textContent = n === 0 ? "Reveal step by step" : "Reveal next step";
    typeset($("#ex1-sol"));
  };
  $("#ex1Next").addEventListener("click", () => {
    openAncestors($("#ex1-sol"));
    setOpen($("#ex1-sol"), true);
    if (stepN < steps.length) showSteps(stepN + 1);
  });
  $("#ex1All").addEventListener("click", () => {
    openAncestors($("#ex1-sol"));
    setOpen($("#ex1-sol"), true);
    showSteps(steps.length);
  });
  $("#ex1Reset").addEventListener("click", () => showSteps(0));
  }

  /* Quick Checks */
  const explanations = {
    1: {
      b: "Correct. The line meets the \\(x\\)-axis at \\((6,0)\\) and the \\(y\\)-axis at \\((0,3)\\). For \\(0\\le x\\le 6\\), a vertical slice runs from \\(y=0\\) up to \\(y=(6-x)/2\\).",
      a: "Not quite. The upper bound \\(y=6-x\\) would be the line \\(x+y=6\\), not \\(x+2y=6\\).",
      c: "Not quite. The outer limit on \\(x\\) should run all the way to the \\(x\\)-intercept \\(6\\), not to \\(3\\).",
      d: "Not quite. The upper \\(y\\)-bound is not constant; it follows the line \\(y=(6-x)/2\\)."
    },
    2: {
      c: "Correct. A vertical line through the vertex \\((5,5)\\) splits \\(R\\) into a left part \\(2\\le x\\le 5\\), \\(2\\le y\\le x\\), and a right part \\(5\\le x\\le 8\\), \\(2\\le y\\le 10-x\\). The type II setup of Example 2 is more economical.",
      a: "The region can be described as type I, but the upper boundary changes at \\(x=5\\), so you need two integrals.",
      b: "A single type I integral is not enough, because the upper curve switches from \\(y=x\\) to \\(y=10-x\\) at the vertex.",
      d: "The shape of \\(R\\), not the integrand, decides how many pieces you need."
    },
    3: {
      c: "Correct. The given limits describe \\(0\\le x\\le 4\\) and \\(0\\le y\\le\\sqrt{x}\\), or equivalently \\(y^{2}\\le x\\le 4\\) with \\(0\\le y\\le 2\\).",
      a: "Those limits would describe the region under the parabola and to the left of \\(x=y^{2}\\), which is the complement inside the first quadrant strip.",
      b: "The outer limit on \\(y\\) should only run to \\(2\\), and the inner lower bound is \\(x=y^{2}\\), not a fixed \\(x=2\\).",
      d: "The left edge is the parabola \\(x=y^{2}\\), not the line \\(x=y\\)."
    },
    4: {
      b: "Correct. For \\(0\\le y\\le 2\\), a horizontal slice runs from \\(x=y-2\\) to \\(x=3-\\tfrac{3}{2}y\\), so one integral suffices first in \\(x\\). Vertical slices meet two different upper boundaries, so first in \\(y\\) requires two integrals.",
      a: "First in \\(y\\) needs a split at the \\(y\\)-axis, because the left and right sides of the triangle are different lines.",
      c: "The other way around: first in \\(x\\) is a single integral; first in \\(y\\) needs two.",
      d: "First with respect to \\(x\\) can be written as a single iterated integral."
    }
  };
  $$(".check-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const n = btn.getAttribute("data-check");
      const ans = btn.getAttribute("data-answer");
      const picked = document.querySelector('input[name="qc'+n+'"]:checked');
      const box = $("#fb-"+n);
      if (!picked) {
        box.className = "feedback bad";
        box.textContent = "Select an option first.";
        return;
      }
      const ok = picked.value === ans;
      box.className = "feedback " + (ok ? "ok" : "bad");
      box.innerHTML = explanations[n][picked.value];
      typeset(box);
    });
  });

  /* interactive type I figure */
  if ($("#typeICanvas")) {
  const canvas = $("#typeICanvas");
  const ctx = canvas.getContext("2d");
  const sH = $("#sH"), sK = $("#sK"), sA = $("#sA"), sX = $("#sX");
  const vals = { H: $("#vH"), K: $("#vK"), A: $("#vA"), X: $("#vX") };
  const readout = $("#typeIReadout");
  let W = canvas.width, Hgt = canvas.height;
  function fitCanvas() {
    const r = canvas.getBoundingClientRect();
    if (r.width < 40) { ctx.setTransform(1, 0, 0, 1, 0, 0); W = canvas.width; Hgt = canvas.height; return; }
    const d = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(r.width), h = Math.round(r.width * 3 / 4);
    const bw = Math.round(w * d), bh = Math.round(h * d);
    if (canvas.width !== bw || canvas.height !== bh) { canvas.width = bw; canvas.height = bh; }
    W = w; Hgt = h;
    ctx.setTransform(bw / w, 0, 0, bh / h, 0, 0);
  }
  const padL = 48, padR = 20, padT = 24, padB = 42;
  let xMin = -3.4, xMax = 3.4, yMin = -4, yMax = 90;
  function themeColors() {
    const dark = root.getAttribute("data-theme") === "dark";
    return dark
      ? { bg: "#1b1e24", axis: "#eeeae3", grid: "#343843", fill: "rgba(126,183,220,0.35)", edge: "#7eb7dc", slice: "#e08a8a", text: "#eeeae3" }
      : { bg: "#fffcf7", axis: "#1c1b19", grid: "#ddd6c8", fill: "rgba(11,92,142,0.22)", edge: "#0b5c8e", slice: "#c0392b", text: "#1c1b19" };
  }
  const X = x => padL + (x - xMin) / (xMax - xMin) * (W - padL - padR);
  const Y = y => padT + (1 - (y - yMin) / (yMax - yMin)) * (Hgt - padT - padB);
  const invX = px => xMin + (px - padL) / (W - padL - padR) * (xMax - xMin);
  function params() {
    const H = Number(sH.value);
    const k = Number(sK.value) / 10; // 0.2 to 2.0
    const a = Number(sA.value) / 10; // 1.0 to 2.8
    let xv = Number(sX.value) / 10;
    // keep slice inside [-a,a] by clamping the displayed value
    if (xv > a) { xv = a; sX.value = Math.round(a * 10); }
    if (xv < -a) { xv = -a; sX.value = Math.round(-a * 10); }
    return { H, k, a, xv };
  }
  function areaOf(H, k, a) {
    // ∫_{-a}^{a} (H - k x^2) dx = 2Ha - 2k a^3 / 3, provided H >= k a^2
    const clearance = H - k * a * a;
    const area = 2 * H * a - (2 * k * a * a * a) / 3;
    return { area, clearance };
  }
  function draw() {
    fitCanvas();
    const { H, k, a, xv } = params();
    const c = themeColors();
    xMax = Math.max(3.0, a * 1.45);
    xMin = -xMax;
    yMax = Math.max(H * 1.18, k * a * a * 1.25 + 8);
    yMin = -yMax * 0.08;
    ctx.clearRect(0, 0, W, Hgt);
    ctx.fillStyle = c.bg;
    ctx.fillRect(0, 0, W, Hgt);
    // axes
    ctx.strokeStyle = c.axis; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(X(xMin), Y(0)); ctx.lineTo(X(xMax), Y(0)); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(X(0), Y(yMin)); ctx.lineTo(X(0), Y(yMax)); ctx.stroke();
    ctx.fillStyle = c.text; ctx.font = "16px 'Times New Roman', Times, serif";
    ctx.fillText("x", X(xMax) - 14, Y(0) + 18);
    ctx.fillText("y", X(0) + 8, Y(yMax) + 12);
    // region
    ctx.beginPath();
    const steps = 80;
    for (let i = 0; i <= steps; i++) {
      const x = -a + (2 * a) * i / steps;
      const y = k * x * x;
      if (i === 0) ctx.moveTo(X(x), Y(y));
      else ctx.lineTo(X(x), Y(y));
    }
    ctx.lineTo(X(a), Y(H));
    ctx.lineTo(X(-a), Y(H));
    ctx.closePath();
    ctx.fillStyle = c.fill; ctx.fill();
    ctx.strokeStyle = c.edge; ctx.lineWidth = 2; ctx.stroke();
    // top line label
    ctx.fillStyle = c.edge;
    ctx.fillText("y = H", X(a) + 6, Y(H) - 6);
    ctx.fillText("y = kx²", X(a * 0.62) + 6, Y(k * (a * 0.62) * (a * 0.62)) + 16);
    // points (±a, H)
    ctx.beginPath(); ctx.arc(X(-a), Y(H), 3.5, 0, 6.28); ctx.arc(X(a), Y(H), 3.5, 0, 6.28); ctx.fill();
    // slice
    const yLow = k * xv * xv, yHigh = H;
    ctx.strokeStyle = c.slice; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(X(xv), Y(yLow)); ctx.lineTo(X(xv), Y(yHigh)); ctx.stroke();
    // caps
    const cap = 5;
    ctx.beginPath();
    ctx.moveTo(X(xv) - 4, Y(yLow) - 0); ctx.lineTo(X(xv) + 4, Y(yLow));
    ctx.moveTo(X(xv) - 4, Y(yHigh)); ctx.lineTo(X(xv) + 4, Y(yHigh));
    ctx.stroke();
    ctx.fillStyle = c.slice;
    ctx.fillText("x fixed", X(xv) + 8, Y((yLow + yHigh) / 2));
    // readout
    const { area, clearance } = areaOf(H, k, a);
    vals.H.textContent = H.toFixed(1);
    vals.K.textContent = k.toFixed(1);
    vals.A.textContent = a.toFixed(1);
    vals.X.textContent = xv.toFixed(1);
    const ok = clearance >= -1e-9;
    readout.innerHTML =
      "<p>Region: \\(-a\\le x\\le a\\), \\(kx^{2}\\le y\\le H\\) with \\(a=" + a.toFixed(1) +
      "\\), \\(k=" + k.toFixed(1) + "\\), \\(H=" + H.toFixed(1) + "\\).</p>" +
      (ok
        ? "<p>Area \\(A=\\iint_R 1\\,dA=2Ha-\\frac{2}{3}ka^{3}\\).</p><p style=\"font-size:1.15rem;margin:0.15rem 0 0.4rem\"><strong>" + area.toFixed(2) + "</strong></p>" +
          "<p>Slice at \\(x=" + xv.toFixed(1) + "\\): height \\(H-kx^{2}=" + (H - k*xv*xv).toFixed(2) + "\\).</p>"
        : "<p style=\"color:var(--bad)\">The line \\(y=H\\) now sits below the parabola at \\(x=\\pm a\\). Raise \\(H\\) or lower \\(k\\) or \\(a\\) so the region stays type I and nonempty.</p>");
    typeset(readout);
  }
  ["input", "change"].forEach(ev => {
    [sH, sK, sA, sX].forEach(el => el.addEventListener(ev, draw));
  });
  // drag slice on canvas
  let dragging = false;
  const setSliceFromEvent = (e) => {
    const r = canvas.getBoundingClientRect();
    const scale = W / r.width;
    const px = (e.clientX - r.left) * scale;
    const { a } = params();
    let x = invX(px);
    x = Math.max(-a, Math.min(a, x));
    sX.value = Math.round(x * 10);
    draw();
  };
  canvas.addEventListener("pointerdown", (e) => { dragging = true; canvas.setPointerCapture(e.pointerId); setSliceFromEvent(e); });
  canvas.addEventListener("pointermove", (e) => { if (dragging) setSliceFromEvent(e); });
  canvas.addEventListener("pointerup", () => { dragging = false; });
  canvas.addEventListener("pointercancel", () => { dragging = false; });
  if (window.ResizeObserver) {
    let lastW = 0;
    new ResizeObserver(() => {
      const w = Math.round(canvas.getBoundingClientRect().width);
      if (w !== lastW) { lastW = w; draw(); }
    }).observe(canvas);
  }
  window.addEventListener("orientationchange", () => setTimeout(draw, 250));
  $("#themeBtn").addEventListener("click", () => setTimeout(draw, 0));
  // initial draw after layout
  if (document.readyState === "complete") draw();
  else window.addEventListener("load", draw);
  if (window.MathJax && MathJax.startup && MathJax.startup.promise) {
    MathJax.startup.promise.then(draw);
  }

  }

  /* arriving from another page with #anchor: open its accordion and scroll after math has typeset */
  if (location.hash.length > 1) {
    const target = document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (target) {
      openAncestors(target);
      const settle = () => {
        target.scrollIntoView({ behavior: "auto", block: target.classList.contains("term") ? "center" : "start" });
        if (target.classList.contains("term")) flash(target);
      };
      const mj = window.MathJax && MathJax.startup && MathJax.startup.promise;
      (mj ? mj.then(() => new Promise(r => setTimeout(r, 60))) : Promise.resolve()).then(settle);
    }
  }

  // flash style
  const style = document.createElement("style");
  style.textContent = ".term-flash, .term.term-flash { outline: 2px solid var(--accent); background: var(--accent-soft); border-radius: 3px; }";
  document.head.appendChild(style);
})();
