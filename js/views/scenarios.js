/**
 * scenarios.js — Scenario Explorer.
 * Filterable, searchable card gallery + a full detail view with a before/after
 * token visualization. Reads entirely from TO.data.scenarios.
 */
(function (TO) {
  "use strict";

  var el = TO.utils.el;
  var store = TO.store;

  function pillarName(id) {
    var p = (TO.data.uiConfig.pillars || []).filter(function (x) { return x.id === id; })[0];
    return p ? p.name : id;
  }

  /** Animated before/after token bar pair. */
  function impactChart(impact) {
    var max = Math.max(impact.before, impact.after) || 1;
    var reduction = impact.before > 0
      ? Math.round((1 - impact.after / impact.before) * 100) : 0;

    function bar(label, value, cls) {
      var fill = el("div", { class: "imp-bar-fill imp-bar-fill--" + cls });
      fill.style.width = "0%";
      fill.dataset.target = (value / max * 100).toFixed(1);
      return el("div", { class: "imp-row" }, [
        el("div", { class: "imp-bar-label", text: label }),
        el("div", { class: "imp-bar-track" }, [fill]),
        el("div", { class: "imp-bar-value", text: TO.utils.formatTokens(value) + " " + impact.unit })
      ]);
    }

    return el("div", { class: "impact-chart" }, [
      el("div", { class: "impact-chart-head" }, [
        el("span", { class: "imp-metric", text: impact.metricLabel }),
        el("span", { class: "imp-reduction", text: "−" + reduction + "%" })
      ]),
      bar("Before", impact.before, "before"),
      bar("After", impact.after, "after")
    ]);
  }

  /** Render the before/after example as prompt blocks or a diff. */
  function exampleBlock(ex) {
    if (!ex) return null;
    var rows;
    if (ex.type === "diff") {
      rows = el("div", { class: "ex-diff" }, [
        el("div", { class: "ex-diff-line ex-diff-line--del" }, [
          el("span", { class: "ex-diff-mark", text: "−" }),
          el("code", { text: ex.before })
        ]),
        el("div", { class: "ex-diff-line ex-diff-line--add" }, [
          el("span", { class: "ex-diff-mark", text: "+" }),
          el("code", { text: ex.after })
        ])
      ]);
    } else {
      rows = el("div", { class: "ex-pair" }, [
        el("div", { class: "ex-col ex-col--before" }, [
          el("span", { class: "ex-tag", text: "Expensive" }),
          el("pre", {}, [el("code", { text: ex.before })])
        ]),
        el("div", { class: "ex-col ex-col--after" }, [
          el("span", { class: "ex-tag", text: "Efficient" }),
          el("pre", {}, [el("code", { text: ex.after })])
        ])
      ]);
    }
    return el("div", { class: "ex-block" }, [
      el("h4", { class: "detail-subhead", text: ex.label }),
      rows
    ]);
  }

  function card(scenario) {
    var c = el("article", { class: "scenario-card reveal", tabindex: "0", role: "button",
      "aria-label": "Open scenario: " + scenario.title }, [
      el("div", { class: "sc-card-top" }, [
        el("span", { class: "sc-cat", text: scenario.category }),
        el("span", { class: "sc-impact-pill", text: scenario.impact.headline })
      ]),
      el("h3", { class: "sc-title", text: scenario.title }),
      el("p", { class: "sc-tagline", text: scenario.tagline }),
      el("div", { class: "sc-card-foot" }, [
        el("span", { class: "sc-source", text: scenario.source }),
        el("span", { class: "sc-open", text: "Detail →" })
      ])
    ]);
    function open() { TO.router.go("scenarios", scenario.id); }
    c.addEventListener("click", open);
    c.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); }
    });
    return c;
  }

  var view = {
    id: "scenarios",
    _gallery: null,

    mount: function (root) {
      var cfg = TO.data.uiConfig;

      var search = el("input", { class: "sc-search", type: "search",
        placeholder: "Search scenarios…", "aria-label": "Search scenarios" });
      search.addEventListener("input", function () {
        store.set("scenarioSearch", search.value.trim().toLowerCase());
      });

      var cats = ["all"].concat(cfg.categories);
      var chipRow = el("div", { class: "filter-row", role: "tablist", "aria-label": "Filter scenarios by category" });
      cats.forEach(function (cat) {
        var chip = el("button", { type: "button", class: "chip", "data-cat": cat,
          text: cat === "all" ? "All" : cat });
        chip.addEventListener("click", function () { store.set("scenarioFilter", cat); });
        chipRow.appendChild(chip);
      });

      var grid = el("div", { class: "scenario-grid" });
      var empty = el("p", { class: "empty-note", text: "No scenarios match that filter." });
      empty.style.display = "none";
      view._gallery = grid;

      var detail = el("div", { class: "scenario-detail", id: "scenario-detail" });

      root.appendChild(el("section", { class: "section" }, [
        el("div", { class: "container" }, [
          el("div", { class: "section-head reveal" }, [
            el("span", { class: "eyebrow", text: "Scenario Explorer" }),
            el("h2", { text: "Where tokens get burned — and how to stop it" }),
            el("p", { class: "section-lead",
              text: "Each scenario pairs the problem with the optimization technique, a before/after token pattern, and the business takeaway." })
          ]),
          el("div", { class: "sc-controls reveal" }, [chipRow, search]),
          grid, empty, detail
        ])
      ]));

      function renderGallery() {
        var filter = store.get("scenarioFilter");
        var q = store.get("scenarioSearch");
        TO.utils.qsa(".chip", chipRow).forEach(function (ch) {
          ch.classList.toggle("is-active", ch.dataset.cat === filter);
        });
        var list = TO.data.scenarios.filter(function (s) {
          var catOk = filter === "all" || s.category === filter;
          var qOk = !q || (s.title + " " + s.tagline + " " + s.problem + " " + s.category)
            .toLowerCase().indexOf(q) !== -1;
          return catOk && qOk;
        });
        TO.utils.clear(grid);
        list.forEach(function (s) { grid.appendChild(card(s)); });
        empty.style.display = list.length ? "none" : "block";
        TO.utils.observeReveals(grid);
      }

      store.subscribe("scenarioFilter", renderGallery);
      store.subscribe("scenarioSearch", renderGallery);
      renderGallery();
    },

    /** show with a param opens the detail view; without, shows the gallery. */
    show: function (param) {
      var root = document.getElementById("view-scenarios");
      var detail = document.getElementById("scenario-detail");
      var galleryNodes = TO.utils.qsa(".sc-controls, .scenario-grid, .empty-note", root);
      TO.utils.observeReveals(root);

      if (!param) {
        detail.classList.remove("is-open");
        TO.utils.clear(detail);
        galleryNodes.forEach(function (n) { n.style.display = ""; });
        return;
      }

      var scenario = TO.data.scenarios.filter(function (s) { return s.id === param; })[0];
      if (!scenario) { TO.router.go("scenarios"); return; }

      galleryNodes.forEach(function (n) { n.style.display = "none"; });
      view.renderDetail(detail, scenario);
      detail.classList.add("is-open");
      window.scrollTo({ top: 0, behavior: "smooth" });
    },

    renderDetail: function (host, s) {
      TO.utils.clear(host);

      var back = el("button", { type: "button", class: "btn btn--ghost btn--sm",
        text: "← All scenarios" });
      back.addEventListener("click", function () { TO.router.go("scenarios"); });

      var techniques = el("ul", { class: "technique-list" }, s.techniques.map(function (t) {
        return el("li", { class: "technique-item" }, [
          el("span", { class: "technique-name", text: t.name }),
          el("span", { class: "technique-detail", text: t.detail })
        ]);
      }));

      var whyHigh = el("ul", { class: "why-list" }, s.whyHigh.map(function (w) {
        return el("li", { text: w });
      }));

      var pillarLinks = el("div", { class: "detail-pillars" }, (s.pillars || []).map(function (pid) {
        var link = el("button", { type: "button", class: "pillar-tag", text: pillarName(pid) });
        link.addEventListener("click", function () { TO.router.go("diagram", pid); });
        return link;
      }));

      var detailEl = el("article", { class: "detail-body" }, [
        el("div", { class: "detail-head" }, [
          el("span", { class: "sc-cat", text: s.category }),
          el("h2", { class: "detail-title", text: s.title }),
          el("p", { class: "detail-tagline", text: s.tagline })
        ]),
        el("div", { class: "detail-grid" }, [
          el("div", { class: "detail-main" }, [
            el("h4", { class: "detail-subhead", text: "The problem" }),
            el("p", { class: "detail-text", text: s.problem }),
            el("h4", { class: "detail-subhead", text: "Why token usage is high" }),
            whyHigh,
            el("h4", { class: "detail-subhead", text: "Optimization techniques" }),
            techniques,
            exampleBlock(s.example)
          ]),
          el("aside", { class: "detail-side" }, [
            el("div", { class: "detail-card" }, [
              el("h4", { class: "detail-subhead", text: "Expected impact" }),
              impactChart(s.impact)
            ]),
            el("div", { class: "detail-card detail-card--accent" }, [
              el("h4", { class: "detail-subhead", text: "Business takeaway" }),
              el("p", { class: "detail-takeaway", text: s.takeaway })
            ]),
            el("div", { class: "detail-card" }, [
              el("h4", { class: "detail-subhead", text: "Recommendation" }),
              el("p", { class: "detail-text", text: s.recommendation }),
              el("h4", { class: "detail-subhead", text: "Model fit" }),
              el("p", { class: "detail-text", text: s.modelFit })
            ]),
            el("div", { class: "detail-card" }, [
              el("h4", { class: "detail-subhead", text: "Framework pillars" }),
              pillarLinks
            ])
          ])
        ])
      ]);

      host.appendChild(el("div", { class: "detail-bar" }, [back,
        el("span", { class: "detail-source", text: s.source })]));
      host.appendChild(detailEl);

      // animate the impact bars in
      requestAnimationFrame(function () {
        TO.utils.qsa(".imp-bar-fill", host).forEach(function (f) {
          f.style.width = f.dataset.target + "%";
        });
      });
    }
  };

  TO.views = TO.views || {};
  TO.views.scenarios = view;
})(window.TO = window.TO || {});
