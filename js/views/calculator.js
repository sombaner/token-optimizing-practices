/**
 * calculator.js — Cost & Pricing Calculator.
 * Prices a turn across selected models, compares them, and recommends a fit.
 * All rates come from TO.data.pricing — no price is hard-coded here.
 */
(function (TO) {
  "use strict";

  var el = TO.utils.el;
  var fmtUsd = TO.utils.formatUsd;
  var fmtTok = TO.utils.formatTokens;
  var fmtNum = TO.utils.formatNumber;

  // Quick-fill presets — typical token mixes for common workloads.
  var PRESETS = [
    { id: "qa",     label: "Quick Q&A",     input: 1500,  cached: 8000,  output: 400,  turns: 1,  effort: "low" },
    { id: "refactor", label: "Daily refactor", input: 6000, cached: 20000, output: 1200, turns: 6,  effort: "medium" },
    { id: "agent",  label: "Agent task",    input: 15000, cached: 30000, output: 3000, turns: 20, effort: "medium" },
    { id: "session", label: "Long session", input: 50000, cached: 40000, output: 2000, turns: 30, effort: "medium" }
  ];

  var view = {
    id: "calculator",
    state: {
      input: 6000, cached: 20000, output: 1200, turns: 6,
      effort: "low", autoMode: true, planId: "business",
      selected: {} // modelId -> true
    },

    mount: function (root) {
      var pricing = TO.data.pricing;
      // default selection: one model per tier
      ["gpt-5-mini", "claude-sonnet-4-6", "claude-opus-4-7"].forEach(function (id) {
        view.state.selected[id] = true;
      });

      var resultsHost = el("div", { class: "calc-results", id: "calc-results" });

      root.appendChild(el("section", { class: "section" }, [
        el("div", { class: "container" }, [
          el("div", { class: "section-head reveal" }, [
            el("span", { class: "eyebrow", text: "Cost & Pricing Calculator" }),
            el("h2", { text: "Price a turn. Compare every model." }),
            el("p", { class: "section-lead",
              text: "Enter a token mix, pick the models to compare, and see cost, AI credits, and how much of a monthly allowance one session consumes." })
          ]),
          el("div", { class: "calc-layout reveal" }, [
            view.buildControls(),
            resultsHost
          ]),
          el("p", { class: "calc-disclaimer reveal", text:
            pricing.meta.note + " · Source: " + pricing.meta.source + " · " + pricing.meta.effective })
        ])
      ]));

      view.recalc();
    },

    /** Left-hand control column: token inputs, presets, options, model picker. */
    buildControls: function () {
      var pricing = TO.data.pricing;

      function tokenField(key, label, min, max, step) {
        var range = el("input", { type: "range", min: min, max: max, step: step,
          value: view.state[key], class: "calc-range", "aria-label": label });
        var number = el("input", { type: "number", min: min, max: max * 4, step: step,
          value: view.state[key], class: "calc-number", "aria-label": label + " (exact)" });
        function sync(v, fromNumber) {
          v = TO.utils.clamp(parseInt(v, 10) || 0, 0, max * 4);
          view.state[key] = v;
          if (!fromNumber) number.value = v;
          range.value = TO.utils.clamp(v, min, max);
          view.recalc();
        }
        range.addEventListener("input", function () { sync(range.value, false); });
        number.addEventListener("input", function () { sync(number.value, true); });
        return el("div", { class: "calc-field" }, [
          el("label", { class: "calc-field-label" }, [
            el("span", { text: label }),
            number
          ]),
          range
        ]);
      }

      // presets
      var presetRow = el("div", { class: "preset-row" }, PRESETS.map(function (p) {
        var b = el("button", { type: "button", class: "chip chip--preset", text: p.label });
        b.addEventListener("click", function () {
          view.state.input = p.input; view.state.cached = p.cached;
          view.state.output = p.output; view.state.turns = p.turns;
          view.state.effort = p.effort;
          view.refreshControls();
          view.recalc();
        });
        return b;
      }));

      // effort selector
      var effortSel = el("select", { class: "calc-select", "aria-label": "Reasoning effort" },
        pricing.effortLevels.map(function (e) {
          return el("option", { value: e.id }, e.name + " — " + e.blurb);
        }));
      effortSel.value = view.state.effort;
      effortSel.addEventListener("change", function () {
        view.state.effort = effortSel.value; view.recalc();
      });

      // plan selector
      var planSel = el("select", { class: "calc-select", "aria-label": "Subscription plan" },
        pricing.plans.map(function (p) {
          return el("option", { value: p.id }, p.name + " (" + fmtNum(p.includedCredits) + " credits/mo)");
        }));
      planSel.value = view.state.planId;
      planSel.addEventListener("change", function () {
        view.state.planId = planSel.value; view.recalc();
      });

      // turns
      var turnsInput = el("input", { type: "number", min: 1, max: 200, value: view.state.turns,
        class: "calc-number calc-number--wide", "aria-label": "Session turns" });
      turnsInput.addEventListener("input", function () {
        view.state.turns = TO.utils.clamp(parseInt(turnsInput.value, 10) || 1, 1, 999);
        view.recalc();
      });

      // auto mode toggle
      var autoToggle = el("input", { type: "checkbox", class: "calc-check" });
      autoToggle.checked = view.state.autoMode;
      autoToggle.addEventListener("change", function () {
        view.state.autoMode = autoToggle.checked; view.recalc();
      });

      // model picker grouped by tier
      var modelGroups = pricing.tiers.map(function (tier) {
        var rows = pricing.models.filter(function (m) { return m.tier === tier.id; })
          .map(function (m) {
            var cb = el("input", { type: "checkbox", class: "calc-check", "data-model": m.id });
            cb.checked = !!view.state.selected[m.id];
            cb.addEventListener("change", function () {
              view.state.selected[m.id] = cb.checked;
              view.recalc();
            });
            return el("label", { class: "model-pick" }, [
              cb,
              el("span", { class: "model-pick-name", text: m.name }),
              el("span", { class: "model-pick-rate",
                text: "$" + m.output + " out / 1M" }),
              m.included ? el("span", { class: "model-pick-badge", text: "included" }) : null
            ]);
          });
        return el("div", { class: "model-group" }, [
          el("div", { class: "model-group-head" }, [
            el("span", { class: "tier-dot", style: "background:" + tier.color }),
            el("span", { class: "model-group-name", text: tier.name }),
            el("span", { class: "model-group-blurb", text: tier.blurb })
          ]),
          el("div", { class: "model-group-list" }, rows)
        ]);
      });

      view._controls = {
        inputField: tokenField("input", "Input tokens", 0, 60000, 500),
        cachedField: tokenField("cached", "Cached tokens", 0, 60000, 500),
        outputField: tokenField("output", "Output tokens", 0, 8000, 100),
        effortSel: effortSel, planSel: planSel, turnsInput: turnsInput, autoToggle: autoToggle
      };

      return el("div", { class: "calc-controls" }, [
        el("h3", { class: "calc-block-title", text: "Token mix" }),
        el("div", { class: "preset-label", text: "Quick fill" }),
        presetRow,
        view._controls.inputField,
        view._controls.cachedField,
        view._controls.outputField,
        el("div", { class: "calc-options" }, [
          el("div", { class: "calc-opt" }, [
            el("span", { class: "calc-opt-label", text: "Reasoning effort" }), effortSel
          ]),
          el("div", { class: "calc-opt" }, [
            el("span", { class: "calc-opt-label", text: "Session turns" }), turnsInput
          ]),
          el("div", { class: "calc-opt" }, [
            el("span", { class: "calc-opt-label", text: "Plan" }), planSel
          ]),
          el("label", { class: "calc-opt calc-opt--toggle" }, [
            autoToggle,
            el("span", {}, [
              el("span", { class: "calc-opt-label", text: "Auto Mode discount" }),
              el("span", { class: "calc-opt-hint", text: "~10% token-multiplier discount" })
            ])
          ])
        ]),
        el("h3", { class: "calc-block-title", text: "Models to compare" }),
        el("div", { class: "model-picker" }, modelGroups)
      ]);
    },

    /** Reflect state back into the control DOM (used after a preset). */
    refreshControls: function () {
      var c = view._controls;
      ["input", "cached", "output"].forEach(function (key) {
        var field = c[key + "Field"];
        TO.utils.qs(".calc-range", field).value = view.state[key];
        TO.utils.qs(".calc-number", field).value = view.state[key];
      });
      c.effortSel.value = view.state.effort;
      c.turnsInput.value = view.state.turns;
    },

    /** Pure cost function for one model given current state. */
    computeModel: function (m) {
      var pricing = TO.data.pricing;
      var P = pricing.meta.rateUnit;
      var st = view.state;
      var effort = pricing.effortLevels.filter(function (e) { return e.id === st.effort; })[0];
      var mult = effort ? effort.multiplier : 1;
      var billedOutput = st.output * mult;

      var inCost = st.input / P * m.input;
      var cacheCost = st.cached / P * m.cached;
      var outCost = billedOutput / P * m.output;
      var discount = st.autoMode ? (1 - pricing.meta.autoModeDiscount) : 1;

      var perTurn = (inCost + cacheCost + outCost) * discount;
      var total = perTurn * st.turns;
      return {
        model: m,
        inCost: inCost * discount, cacheCost: cacheCost * discount, outCost: outCost * discount,
        perTurn: perTurn, total: total,
        credits: total / pricing.meta.creditValueUsd,
        billedOutput: billedOutput
      };
    },

    recalc: function () {
      var host = document.getElementById("calc-results");
      if (!host) return;
      TO.utils.clear(host);

      var pricing = TO.data.pricing;
      var chosen = pricing.models.filter(function (m) { return view.state.selected[m.id]; });

      if (!chosen.length) {
        host.appendChild(el("div", { class: "calc-empty" }, [
          el("p", { text: "Select one or more models to see a cost comparison." })
        ]));
        return;
      }

      var rows = chosen.map(view.computeModel).sort(function (a, b) {
        return a.total - b.total;
      });
      var cheapest = rows[0], priciest = rows[rows.length - 1];
      var maxTotal = priciest.total || 1;
      var plan = pricing.plans.filter(function (p) { return p.id === view.state.planId; })[0];

      // headline
      var spread = cheapest.total > 0 ? (priciest.total / cheapest.total) : 1;
      host.appendChild(el("div", { class: "calc-headline" }, [
        el("div", { class: "calc-headline-main" }, [
          el("span", { class: "calc-headline-label", text: "Lowest cost / session" }),
          el("span", { class: "calc-headline-value", text: fmtUsd(cheapest.total) }),
          el("span", { class: "calc-headline-model", text: cheapest.model.name })
        ]),
        el("div", { class: "calc-headline-sub" }, [
          el("div", { class: "calc-kpi" }, [
            el("span", { class: "calc-kpi-v", text: fmtNum(cheapest.credits, cheapest.credits < 10 ? 1 : 0) }),
            el("span", { class: "calc-kpi-l", text: "AI credits" })
          ]),
          el("div", { class: "calc-kpi" }, [
            el("span", { class: "calc-kpi-v", text: spread.toFixed(1) + "×" }),
            el("span", { class: "calc-kpi-l", text: "cheapest → priciest spread" })
          ]),
          el("div", { class: "calc-kpi" }, [
            el("span", { class: "calc-kpi-v",
              text: (cheapest.credits / plan.includedCredits * 100).toFixed(2) + "%" }),
            el("span", { class: "calc-kpi-l", text: "of monthly " + plan.name + " allowance" })
          ])
        ])
      ]));

      // comparison bars
      var bars = el("div", { class: "calc-bars" }, rows.map(function (r) {
        var tier = pricing.tiers.filter(function (t) { return t.id === r.model.tier; })[0];
        var fill = el("div", { class: "calc-bar-fill" });
        fill.style.background = tier ? tier.color : "#818cf8";
        fill.style.width = "0%";
        fill.dataset.target = (r.total / maxTotal * 100).toFixed(1);
        return el("div", { class: "calc-bar-row" + (r === cheapest ? " is-best" : "") }, [
          el("div", { class: "calc-bar-name" }, [
            el("span", { text: r.model.name }),
            r === cheapest ? el("span", { class: "best-tag", text: "best value" }) : null
          ]),
          el("div", { class: "calc-bar-track" }, [fill]),
          el("div", { class: "calc-bar-cost", text: fmtUsd(r.total) })
        ]);
      }));
      host.appendChild(el("div", { class: "calc-result-block" }, [
        el("h3", { class: "calc-block-title", text: "Session cost — " + view.state.turns + " turn" +
          (view.state.turns > 1 ? "s" : "") },),
        bars
      ]));

      // breakdown cards
      var cards = el("div", { class: "calc-breakdown" }, rows.map(function (r) {
        var sum = r.inCost + r.cacheCost + r.outCost || 1;
        function seg(cls, val) {
          var d = el("div", { class: "split-seg split-seg--" + cls });
          d.style.width = (val / sum * 100) + "%";
          return d;
        }
        return el("div", { class: "breakdown-card" }, [
          el("div", { class: "breakdown-head" }, [
            el("span", { class: "breakdown-name", text: r.model.name }),
            el("span", { class: "breakdown-vendor", text: r.model.vendor })
          ]),
          el("div", { class: "split-bar" }, [
            seg("in", r.inCost), seg("cache", r.cacheCost), seg("out", r.outCost)
          ]),
          el("dl", { class: "breakdown-list" }, [
            el("div", {}, [el("dt", { text: "Input" }), el("dd", { text: fmtUsd(r.inCost * view.state.turns) })]),
            el("div", {}, [el("dt", { text: "Cached" }), el("dd", { text: fmtUsd(r.cacheCost * view.state.turns) })]),
            el("div", {}, [el("dt", { text: "Output" }), el("dd", { text: fmtUsd(r.outCost * view.state.turns) })]),
            el("div", { class: "breakdown-total" }, [
              el("dt", { text: "Per turn" }), el("dd", { text: fmtUsd(r.perTurn) })])
          ])
        ]);
      }));
      host.appendChild(el("div", { class: "calc-result-block" }, [
        el("h3", { class: "calc-block-title", text: "Cost breakdown" }),
        el("div", { class: "split-legend" }, [
          el("span", { class: "lg lg--in", text: "Input" }),
          el("span", { class: "lg lg--cache", text: "Cached" }),
          el("span", { class: "lg lg--out", text: "Output" })
        ]),
        cards
      ]));

      // recommendation
      host.appendChild(view.buildRecommendation(rows, cheapest, priciest));

      requestAnimationFrame(function () {
        TO.utils.qsa(".calc-bar-fill", host).forEach(function (f) {
          f.style.width = f.dataset.target + "%";
        });
      });
    },

    buildRecommendation: function (rows, cheapest, priciest) {
      var st = view.state;
      var outShare = (cheapest.inCost + cheapest.cacheCost + cheapest.outCost) > 0
        ? cheapest.outCost / (cheapest.inCost + cheapest.cacheCost + cheapest.outCost) : 0;
      var lines = [];

      lines.push("For this token mix, " + cheapest.model.name + " is the lowest-cost option at "
        + fmtUsd(cheapest.total) + " per session — " + fmtUsd(priciest.total - cheapest.total)
        + " less than " + priciest.model.name + ".");

      if (outShare > 0.55) {
        lines.push("Output dominates (" + Math.round(outShare * 100) + "% of cost). "
          + "Constrain output with a format rule and consider lowering reasoning effort — see the Output control scenario.");
      } else if (st.cached > st.input * 1.5) {
        lines.push("Your cached share is healthy — a stable instruction prefix is doing real work. Keep that prefix byte-identical to hold the discount.");
      } else {
        lines.push("Input drives most of this cost. Tighten context scope with #-mentions before reaching for a cheaper model.");
      }

      if (st.effort === "high" || st.effort === "max") {
        lines.push("Reasoning effort is set to " + st.effort.toUpperCase()
          + " — that multiplies billed output heavily. Reserve it for genuinely hard tasks; decompose where you can.");
      }
      if (!st.autoMode) {
        lines.push("Auto Mode is off. Enabling it applies a documented ~10% token-multiplier discount across the board.");
      }

      var goPlaybook = el("button", { type: "button", class: "btn btn--primary btn--sm",
        text: "Get a guided recommendation →" });
      goPlaybook.addEventListener("click", function () { TO.router.go("playbook"); });

      return el("div", { class: "calc-recommend reveal" }, [
        el("div", { class: "recommend-mark", text: "◑" }),
        el("div", { class: "recommend-body" }, [
          el("h3", { text: "Recommendation" }),
          el("ul", { class: "recommend-list" }, lines.map(function (t) {
            return el("li", { text: t });
          })),
          goPlaybook
        ])
      ]);
    },

    show: function () {
      TO.utils.observeReveals(document.getElementById("view-calculator"));
      view.recalc();
    }
  };

  TO.views = TO.views || {};
  TO.views.calculator = view;
})(window.TO = window.TO || {});
