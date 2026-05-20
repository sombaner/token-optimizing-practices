/**
 * app.js — Application bootstrap.
 * Builds the chrome (header, footer), registers views, wires the router, and
 * manages view lifecycle. Loaded last, after data + core + views.
 */
(function (TO) {
  "use strict";

  var el = TO.utils.el;
  var store = TO.store;

  var app = {
    root: null,
    viewRoot: null,
    mounted: {} // viewId -> true once a view has been mounted
  };

  /** Inline SVG logo mark — a token compressing through an optimizer. */
  function logoMark() {
    var svgNS = "http://www.w3.org/2000/svg";
    var s = document.createElementNS(svgNS, "svg");
    s.setAttribute("viewBox", "0 0 32 32");
    s.setAttribute("class", "brand-mark");
    s.setAttribute("aria-hidden", "true");
    s.innerHTML =
      '<defs><linearGradient id="brandGrad" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0" stop-color="#22d3ee"/><stop offset="1" stop-color="#818cf8"/>' +
      '</linearGradient></defs>' +
      '<circle cx="16" cy="16" r="14" fill="none" stroke="url(#brandGrad)" stroke-width="2"/>' +
      '<path d="M9 12 H23 M9 16 H19 M9 20 H15" stroke="url(#brandGrad)" ' +
      'stroke-width="2.4" stroke-linecap="round"/>';
    return s;
  }

  function buildHeader() {
    var cfg = TO.data.uiConfig;

    var brand = el("a", { class: "brand", href: "#/home", "aria-label": cfg.app.name + " home" }, [
      logoMark(),
      el("span", { class: "brand-name" }, [
        el("strong", { text: "Token" }),
        el("span", { text: "-optimizer" })
      ])
    ]);

    var navLinks = cfg.nav.map(function (item) {
      var a = el("a", { class: "nav-link", href: "#/" + item.view, "data-view": item.view,
        text: item.label });
      a.addEventListener("click", function () { app.closeMobileNav(); });
      return a;
    });
    var nav = el("nav", { class: "main-nav", id: "main-nav", "aria-label": "Primary" }, navLinks);

    var themeBtn = el("button", { class: "theme-toggle", type: "button",
      "aria-label": "Toggle color theme", title: "Toggle theme" });
    themeBtn.innerHTML = '<span class="theme-icon theme-icon--sun">☀</span>' +
      '<span class="theme-icon theme-icon--moon">☾</span>';
    themeBtn.addEventListener("click", function () { store.toggleTheme(); });

    var navToggle = el("button", { class: "nav-toggle", type: "button",
      "aria-label": "Toggle navigation", "aria-expanded": "false" });
    navToggle.innerHTML = "<span></span><span></span><span></span>";
    navToggle.addEventListener("click", function () {
      var open = app.root.classList.toggle("nav-open");
      navToggle.setAttribute("aria-expanded", open ? "true" : "false");
    });

    return el("header", { class: "site-header" }, [
      el("div", { class: "header-inner container" }, [
        brand,
        nav,
        el("div", { class: "header-actions" }, [themeBtn, navToggle])
      ])
    ]);
  }

  function buildFooter() {
    var f = TO.data.uiConfig.footer;
    var links = el("div", { class: "footer-links" }, f.sources.map(function (s) {
      return el("a", { href: s.url, target: "_blank", rel: "noopener noreferrer", text: s.label });
    }));
    return el("footer", { class: "site-footer" }, [
      el("div", { class: "container footer-inner" }, [
        el("p", { class: "footer-note", text: f.note }),
        links
      ])
    ]);
  }

  app.closeMobileNav = function () {
    if (app.root) app.root.classList.remove("nav-open");
    var t = TO.utils.qs(".nav-toggle");
    if (t) t.setAttribute("aria-expanded", "false");
  };

  /** Lifecycle: show one view, mount it on first visit. */
  app.activateView = function (viewId, param) {
    var view = TO.views[viewId];
    if (!view) return;

    var section = document.getElementById("view-" + viewId);
    if (!section) {
      section = el("section", { class: "view", id: "view-" + viewId });
      app.viewRoot.appendChild(section);
    }
    if (!app.mounted[viewId]) {
      view.mount(section);
      app.mounted[viewId] = true;
    }

    TO.utils.qsa(".view", app.viewRoot).forEach(function (v) {
      v.classList.toggle("view--active", v === section);
    });

    store.set("view", viewId);
    if (view.show) view.show(param);

    // scenario detail manages its own scroll; everything else jumps to top
    if (!(viewId === "scenarios" && param)) {
      window.scrollTo({ top: 0, behavior: app.firstRoute ? "auto" : "smooth" });
    }
    app.firstRoute = false;

    var labelMap = {};
    TO.data.uiConfig.nav.forEach(function (n) { labelMap[n.view] = n.label; });
    document.title = "Token-optimizer · " + (labelMap[viewId] || "Home");

    TO.utils.qsa(".nav-link").forEach(function (a) {
      a.classList.toggle("is-active", a.dataset.view === viewId);
    });
    app.closeMobileNav();
  };

  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
  }

  app.init = function () {
    app.root = document.getElementById("app");
    app.firstRoute = true;

    applyTheme(store.loadTheme(TO.data.uiConfig.app.defaultTheme));
    store.subscribe("theme", applyTheme);

    app.root.appendChild(buildHeader());
    var main = el("main", { class: "site-main", id: "view-root" });
    app.viewRoot = main;
    app.root.appendChild(main);
    app.root.appendChild(buildFooter());

    // register every view module with the router
    Object.keys(TO.views).forEach(function (id) {
      TO.router.register(id, TO.views[id]);
    });
    TO.router.fallback = TO.data.uiConfig.app.defaultView || "home";
    TO.router.onChange = app.activateView;
    TO.router.start();

    document.body.classList.add("app-ready");
  };

  // boot once the DOM is parsed
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", app.init);
  } else {
    app.init();
  }

  TO.app = app;
})(window.TO = window.TO || {});
