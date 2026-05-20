/**
 * playbook.js — Model Selection Playbook.
 * A guided wizard. Answers carry tier weights + strategy tags; the recommendation
 * engine scores tiers and matches strategies. No model names are hard-coded —
 * the recommended model is resolved from TO.data.pricing at the end.
 */
(function (TO) {
  "use strict";

  var el = TO.utils.el;

  // Sensible default model per tier (resolved against pricing; falls back gracefully).
  var TIER_PRIMARY = { lightweight: "gpt-5-mini", versatile: "claude-sonnet-4-6", powerful: "claude-opus-4-7" };

  var view = {
    id: "playbook",
    step: 0,        // 0..questions.length-1, then === length means "result"
    answers: {},    // questionId -> option object

    mount: function (root) {
      var stage = el("div", { class: "pb-stage", id: "pb-stage" });
      root.appendChild(el("section", { class: "section" }, [
        el("div", { class: "container container--narrow" }, [
          el("div", { class: "section-head reveal" }, [
            el("span", { class: "eyebrow", text: "Model Selection Playbook" }),
            el("h2", { text: "The right model for the workload" }),
            el("p", { class: "section-lead", text: TO.data.playbook.intro })
          ]),
          el("div", { class: "pb-card reveal" }, [stage])
        ])
      ]));
      view.render();
    },

    render: function () {
      var stage = document.getElementById("pb-stage");
      if (!stage) return;
      TO.utils.clear(stage);
      var questions = TO.data.playbook.questions;
      if (view.step >= questions.length) view.renderResult(stage);
      else view.renderQuestion(stage, view.step);
    },

    renderProgress: function (current, total) {
      var dots = [];
      for (var i = 0; i < total; i++) {
        dots.push(el("span", { class: "pb-dot" + (i < current ? " is-done" : i === current ? " is-active" : "") }));
      }
      return el("div", { class: "pb-progress" }, [
        el("div", { class: "pb-dots" }, dots),
        el("span", { class: "pb-step-count", text: "Step " + (current + 1) + " of " + total })
      ]);
    },

    renderQuestion: function (stage, index) {
      var q = TO.data.playbook.questions[index];
      var chosen = view.answers[q.id];

      var options = el("div", { class: "pb-options" }, q.options.map(function (opt, i) {
        var card = el("button", { type: "button",
          class: "pb-option" + (chosen === opt ? " is-chosen" : "") }, [
          el("span", { class: "pb-option-check" }),
          el("span", { class: "pb-option-body" }, [
            el("span", { class: "pb-option-label", text: opt.label }),
            el("span", { class: "pb-option-desc", text: opt.desc })
          ])
        ]);
        card.addEventListener("click", function () {
          view.answers[q.id] = opt;
          if (view.step < TO.data.playbook.questions.length) view.step++;
          view.render();
        });
        return card;
      }));

      var nav = el("div", { class: "pb-nav" });
      if (index > 0) {
        var back = el("button", { type: "button", class: "btn btn--ghost btn--sm", text: "← Back" });
        back.addEventListener("click", function () { view.step--; view.render(); });
        nav.appendChild(back);
      }

      stage.appendChild(view.renderProgress(index, TO.data.playbook.questions.length));
      stage.appendChild(el("div", { class: "pb-question" }, [
        el("span", { class: "pb-q-header", text: q.header }),
        el("h3", { class: "pb-q-text", text: q.question }),
        options
      ]));
      stage.appendChild(nav);
    },

    /** Score the answers and resolve a concrete recommendation. */
    score: function () {
      var totals = { lightweight: 0, versatile: 0, powerful: 0 };
      var tags = {};
      Object.keys(view.answers).forEach(function (qid) {
        var opt = view.answers[qid];
        Object.keys(opt.weights).forEach(function (tier) {
          totals[tier] += opt.weights[tier];
        });
        (opt.tags || []).forEach(function (t) { tags[t] = true; });
      });
      var winner = Object.keys(totals).sort(function (a, b) {
        return totals[b] - totals[a];
      })[0];

      var strategies = TO.data.playbook.strategies.filter(function (s) {
        return s.triggerTags.some(function (t) { return tags[t]; });
      });
      return { totals: totals, winner: winner, tags: tags, strategies: strategies };
    },

    /** Pick a primary + value model for the winning tier from pricing data. */
    resolveModels: function (tier) {
      var inTier = TO.data.pricing.models.filter(function (m) { return m.tier === tier; });
      if (!inTier.length) return { primary: null, value: null };
      var primary = inTier.filter(function (m) { return m.id === TIER_PRIMARY[tier]; })[0] || inTier[0];
      var value = inTier.slice().sort(function (a, b) { return a.output - b.output; })[0];
      return { primary: primary, value: value };
    },

    renderResult: function (stage) {
      var result = view.score();
      var verdict = TO.data.playbook.tierVerdicts[result.winner];
      var tier = TO.data.pricing.tiers.filter(function (t) { return t.id === result.winner; })[0];
      var models = view.resolveModels(result.winner);
      var effort = TO.data.pricing.effortLevels.filter(function (e) {
        return e.id === verdict.effort;
      })[0];

      // tier score bars
      var maxScore = Math.max(result.totals.lightweight, result.totals.versatile, result.totals.powerful) || 1;
      var scoreBars = TO.data.pricing.tiers.map(function (t) {
        var fill = el("div", { class: "pb-score-fill" });
        fill.style.background = t.color;
        fill.style.width = "0%";
        fill.dataset.target = (result.totals[t.id] / maxScore * 100).toFixed(0);
        return el("div", { class: "pb-score-row" + (t.id === result.winner ? " is-winner" : "") }, [
          el("span", { class: "pb-score-name", text: t.name }),
          el("div", { class: "pb-score-track" }, [fill]),
          el("span", { class: "pb-score-num", text: String(result.totals[t.id]) })
        ]);
      });

      function modelChip(m, kind) {
        if (!m) return null;
        var chip = el("button", { type: "button", class: "pb-model-chip" }, [
          el("span", { class: "pb-model-kind", text: kind }),
          el("span", { class: "pb-model-name", text: m.name }),
          el("span", { class: "pb-model-rate", text: "$" + m.output + " out · $" + m.input + " in / 1M" })
        ]);
        chip.addEventListener("click", function () { TO.router.go("calculator"); });
        return chip;
      }

      var strategyList = el("div", { class: "pb-strategies" }, result.strategies.map(function (s) {
        var open = el("button", { type: "button", class: "pb-strategy-link", text: "See scenario →" });
        open.addEventListener("click", function () { TO.router.go("scenarios", s.scenario); });
        return el("div", { class: "pb-strategy" }, [
          el("div", { class: "pb-strategy-head" }, [
            el("span", { class: "pb-strategy-name", text: s.name }),
            open
          ]),
          el("p", { class: "pb-strategy-detail", text: s.detail })
        ]);
      }));

      var restart = el("button", { type: "button", class: "btn btn--ghost btn--sm", text: "↺ Start over" });
      restart.addEventListener("click", function () {
        view.step = 0; view.answers = {}; view.render();
      });
      var toCalc = el("button", { type: "button", class: "btn btn--primary btn--sm",
        text: "Price these models →" });
      toCalc.addEventListener("click", function () { TO.router.go("calculator"); });

      var card = el("div", { class: "pb-result" }, [
        el("div", { class: "pb-result-head" }, [
          el("span", { class: "pb-result-eyebrow", text: "Recommended strategy" }),
          el("h3", { class: "pb-result-title", text: verdict.headline })
        ]),
        el("p", { class: "pb-result-rationale", text: verdict.rationale }),

        el("div", { class: "pb-result-grid" }, [
          el("div", { class: "pb-result-col" }, [
            el("h4", { class: "detail-subhead", text: "Tier fit score" }),
            el("div", { class: "pb-scores" }, scoreBars)
          ]),
          el("div", { class: "pb-result-col" }, [
            el("h4", { class: "detail-subhead", text: "Suggested models — " + tier.name + " tier" }),
            el("div", { class: "pb-models" }, [
              modelChip(models.primary, "Primary pick"),
              modelChip(models.value, "Value pick")
            ]),
            el("div", { class: "pb-effort" }, [
              el("span", { class: "pb-effort-label", text: "Reasoning effort" }),
              el("span", { class: "pb-effort-value", text: effort ? effort.name : verdict.effort }),
              el("span", { class: "pb-effort-hint", text: effort ? effort.blurb : "" })
            ])
          ])
        ]),

        result.strategies.length ? el("div", { class: "pb-result-col" }, [
          el("h4", { class: "detail-subhead", text: "Optimization techniques for this workload" }),
          strategyList
        ]) : null,

        el("div", { class: "pb-result-actions" }, [restart, toCalc])
      ]);
      card.style.setProperty("--pillar-color", tier.color);
      stage.appendChild(card);

      requestAnimationFrame(function () {
        TO.utils.qsa(".pb-score-fill", stage).forEach(function (f) {
          f.style.width = f.dataset.target + "%";
        });
      });
    },

    show: function () {
      TO.utils.observeReveals(document.getElementById("view-playbook"));
    }
  };

  TO.views = TO.views || {};
  TO.views.playbook = view;
})(window.TO = window.TO || {});
