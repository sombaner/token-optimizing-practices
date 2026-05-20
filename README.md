# Token-optimizer

A lightweight, static web application that helps technical and business audiences
**understand, visualize, and cost token optimization** for AI coding workloads under
usage-based billing.

Built with **plain HTML, CSS, and JavaScript** — no framework, no build step, no backend.
Open `index.html` directly, or host the folder anywhere static.

---

## What the app does

| Section | What it gives you |
|---|---|
| **Home** | An animated token-flow hero, headline outcome metrics, and the three token types (input / cached / output) with their cost behaviors. |
| **Scenario Explorer** | 14 token-optimization scenarios — filterable and searchable. Each has a problem statement, why usage is high, the optimization techniques, a before/after token visualization, a worked example, a recommendation, and a business takeaway. |
| **Framework** | An interactive three-stage diagram: six ranked **cost drivers** → six clickable **pillars of token discipline** → measurable **outcomes**. Each pillar links to the scenarios that support it. |
| **Cost Calculator** | Enter a token mix (input / cached / output), pick models, and compare cost, AI credits, and how much of a monthly allowance one session consumes. Pricing-aware and data-driven. |
| **Playbook** | A six-question guided wizard that scores capability tiers, recommends a model strategy, and surfaces the optimization techniques relevant to your workload. |
| **Extensibility** | Documents the data-driven architecture and how to extend the app. |

The content is synthesised from a GitHub Copilot token-optimization framework and two
companion decks. Pricing follows the official
[GitHub Copilot models-and-pricing reference](https://docs.github.com/en/copilot/reference/copilot-billing/models-and-pricing).
All figures are illustrative — measure your own baseline before quoting numbers.

---

## Running locally

The app works two ways:

**Option A — open directly.** Double-click `index.html`. Data files are plain `.js`
modules (not fetched JSON), so the app runs from the `file://` protocol with no server.

**Option B — static server** (recommended; mirrors production):

```bash
cd token-optimizer
python3 -m http.server 4178
# then open http://localhost:4178
```

Any static server works (`npx serve`, `php -S`, etc.).

---

## Project structure

```
token-optimizer/
├── index.html              # single entry point; loads scripts in dependency order
├── README.md
├── assets/
│   └── favicon.svg
├── styles/
│   └── main.css            # all styling; CSS-variable theming (dark + light)
├── data/                   # ← declarative content & configuration
│   ├── scenarios.js        # the 14 scenarios
│   ├── pricing.js          # model rate card, tiers, plans, effort multipliers
│   ├── playbook.js         # guided questions, weights, strategy patterns
│   └── ui-config.js        # navigation, landing copy, diagram pillars, cost drivers
└── js/
    ├── core/               # ← plumbing (no content, no rendering)
    │   ├── utils.js        # DOM helpers, formatting, count-up, reveal-on-scroll
    │   ├── store.js        # tiny observable state container
    │   └── router.js       # hash-based router
    ├── views/              # ← one module per section, each reads only data + store
    │   ├── hero.js
    │   ├── scenarios.js
    │   ├── diagram.js
    │   ├── calculator.js
    │   ├── playbook.js
    │   └── extensibility.js
    └── app.js              # bootstrap: chrome, view lifecycle, router wiring
```

**Three layers, one direction of dependency:** `views/` reads `data/` and `core/`;
`core/` depends on nothing; `data/` is pure content. This keeps each concern editable
in isolation.

---

## Updating content

All content lives in `data/` — no view code changes are needed for any of the below.

### Add or edit a scenario

Edit `data/scenarios.js` and append an object to the array:

```js
{
  id: "my-scenario",            // unique slug
  title: "My optimization scenario",
  category: "Context",          // becomes a gallery filter automatically
  pillars: ["context"],         // links it into the Framework diagram
  tagline: "One-line hook.",
  problem: "…",
  whyHigh: ["…", "…"],
  techniques: [{ name: "…", detail: "…" }],
  impact: { headline: "30% less", metricLabel: "Tokens/turn",
            before: 20000, after: 14000, unit: "tokens" },  // drives the bar chart
  example: { type: "diff",      // 'diff' | 'prompt' | 'code'
             label: "…", before: "…", after: "…" },
  recommendation: "…", takeaway: "…", modelFit: "…", source: "…"
}
```

A new `category` value also appears as a filter — add it to
`uiConfig.categories` in `data/ui-config.js` if you want it in the filter row.

### Update model pricing

Edit `data/pricing.js`. To change a rate, edit the model's `input` / `cached` /
`output` values (USD per 1M tokens). To add a model, append an object to `models`
with the same shape — it appears in the Calculator and Playbook automatically:

```js
{ id: "new-model", name: "New Model", vendor: "Vendor", tier: "versatile",
  included: false, input: 2.00, cached: 0.20, output: 10.00, cacheWrite: null,
  note: "…" }
```

Billing constants (credit value, Auto Mode discount, reasoning-effort multipliers)
also live in `data/pricing.js`.

### Update the playbook

Edit `data/playbook.js`. Add a question to `questions`, tune the tier `weights`
on any answer, or add a `strategy` (matched by `triggerTags`). The recommendation
engine re-scores automatically — no model names are hard-coded.

### Change structure or copy

Edit `data/ui-config.js` for navigation, landing-page copy, the framework's
pillars and cost drivers, and the extensibility content.

---

## Deploying

It is a static site — deploy the `token-optimizer/` folder as-is:

- **GitHub Pages** — push the folder and enable Pages on the branch/path.
- **Azure Static Web Apps** — set the app location to this folder; no build command, no API.
- **Netlify / Vercel / S3 / any CDN** — upload the folder; no build step.

No environment variables, no server runtime, no dependencies to install.

---

## Engineering notes

- **No dependencies, no build.** Plain ES5-compatible JavaScript loaded via ordered
  `<script>` tags. Nothing to compile or audit.
- **Data-driven UI.** The interface is a function of the `data/` files; content is
  never hard-coded in markup or logic (SOLID — open for extension, closed for modification).
- **Separation of concerns.** Data / core / views are independent layers.
- **Accessibility.** Keyboard-navigable, focus-visible styling, reduced-motion support,
  semantic landmarks, `noscript` fallback.
- **Theming.** Dark and light themes via CSS custom properties; the choice persists to
  `localStorage`.
- **Performance.** Lightweight SVG/CSS animations, `IntersectionObserver` reveals,
  `requestAnimationFrame` count-ups — no animation libraries.

---

*Token-optimizer is a showcase/education tool. Figures are illustrative and synthesised
from the cited source material; always measure your own baseline before quoting numbers.*
