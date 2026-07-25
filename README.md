# ✨ Lucid Text Studio

**Clichés out. Clarity in.**

A free, private, in-browser writing studio that finds the phrasing which makes writing sound machine-generated — the clichés, the corporate jargon, the filler, the hedging, the monotonous sentence rhythm — rewrites it, and then **shows you every single edit with the reason behind it**.

Built with React + Vite. No API keys, no accounts, no server. Your text never leaves your device.

🌐 **[Live demo →](https://jahanzaibcheema01.github.io/lucid-text-studio/)**

---

## Why this exists

Most "AI humanizer" sites sell one thing: *bypassing AI detectors like Turnitin and GPTZero*. That's a tool for academic dishonesty, and this project deliberately does not do it.

The genuinely useful problem underneath is different and much more interesting: **AI-assisted drafts really do read badly.** They lean on the same few hundred phrases, hedge constantly, bury the point in filler, and produce sentence after sentence of identical length. Those are real, fixable writing problems — and fixing them is worth doing whether a machine or a person wrote the first draft.

So Lucid optimises for the writer, not the detector:

- Every edit is **logged with a plain-English reason** — you learn the pattern, not just the patch
- Every suggestion is **yours to reject** — the output pane is fully editable
- Nothing is hidden behind a black box or a "100% human score" claim it can't honour

## Features

| | |
|---|---|
| 🌿 **Six rewrite modes** | Natural, Casual, Formal, Simplify, Concise, Confident — each targets a different register |
| 🚩 **AI-cliché detection** | ~120 stock phrases ("delve into", "in today's fast-paced world", "it is important to note that", "leverage", "a myriad of") flagged and replaced |
| 📊 **Live writing analytics** | Flesch reading ease, US grade level, word/sentence counts, reading time |
| 🎵 **Sentence-rhythm score** | Machine prose has an even cadence; this measures your length variation and tells you when it's too uniform |
| 🤖 **Machine-like score** | A transparent 0–100 readability heuristic with a **full factor breakdown** so you can see exactly what drove it |
| 🌀 **Passive voice, hedging, repetition** | Detected and listed, with the offending text quoted |
| 📝 **Complete change log** | Every replacement as `before → after` plus why it was made |
| 🔍 **Word-level diff** | Colour-coded additions and removals |
| 🌗 **Light & dark themes** | Persisted between visits |
| 💾 **Draft autosave** | Your text is kept in `localStorage` — never uploaded |
| 📄 **Import / export** | Load a `.txt` or `.md`, copy or download the result |
| ⌨️ **Keyboard shortcut** | `Ctrl`/`Cmd` + `Enter` to rewrite |
| 📱 **Fully responsive** | Works down to 320px wide |

## What it is *not*

- **Not an AI-detector bypass.** It makes no claim about what Turnitin, GPTZero, Originality.ai or any other detector will say about your text, and it is not designed or tuned to fool them.
- **Not a way to pass off generated work as your own.** Submitting AI-written work as original is academic dishonesty at essentially every institution.
- **Not a replacement for your judgement.** It applies deterministic rules, not comprehension. Read every change before you accept it.

The honest use: text that is already yours, made clearer and less stiff.

## Getting started

```bash
git clone https://github.com/jahanzaibcheema01/lucid-text-studio.git
cd lucid-text-studio
npm install
npm run dev
```

Then open the printed localhost URL.

### Scripts

```bash
npm run dev      # Vite dev server with hot reload
npm run build    # Production build into dist/
npm run preview  # Serve the production build locally
npm test         # Run the engine test suite (30 tests, node:test)
npm run lint     # oxlint
```

## How the engine works

All the logic lives in [`src/engine/`](src/engine/) and is plain JavaScript with **no dependencies** — it runs identically in the browser and in Node, which is what makes it directly testable.

```
src/
  engine/
    rules.js            # The phrase dictionaries (clichés, jargon, filler, contractions…)
    humanize.js         # Analysis + rewriting + word-level diff
    humanize.test.mjs   # 30 tests covering both
  components/
    Logo.jsx            # The gradient prism mark
    ScoreRing.jsx       # Animated SVG score gauges
    Insights.jsx        # Metrics, factor breakdown, issue lists
    DiffView.jsx        # Colour-coded diff
  App.jsx               # Composition and state
  App.css               # Theme (CSS custom properties, light + dark)
```

**Analysis pipeline:** the text is split into sentences (abbreviation-aware), then scanned for clichés, passive constructions, hedges and over-repeated words. Readability comes from the standard Flesch formulas over a syllable-counting heuristic. The rhythm score is the standard deviation of sentence lengths, normalised — lively human prose typically lands around 8 words of deviation.

**Rewriting** applies ordered rule passes per mode, preserving the original capitalisation of each match, then tidies whitespace, punctuation and sentence capitalisation left behind by deletions. Paragraph breaks are preserved by processing each paragraph independently.

The **machine-like score** is a weighted sum of five factors (cliché density, passive density, hedging, rhythm uniformity, sentence length), each capped so no single factor dominates. It is a heuristic for the writer's benefit and is presented as such — the app shows the full breakdown rather than a bare number.

### Adding your own rules

Rules are `[pattern, replacement, reason]` triples in `src/engine/rules.js`:

```js
export const AI_CLICHES = [
  ['delve into', 'explore', 'Overused AI opener'],
  // add yours here — matched case-insensitively on word boundaries,
  // and the replacement inherits the original's capitalisation
];
```

An empty replacement deletes the phrase; `tidy()` then repairs the surrounding punctuation.

A deliberate design note: the `INFORMAL_TO_FORMAL` list is kept conservative. Context-dependent words like *stuff*, *things*, *get* and *big* are **not** swapped, because blind replacement produces broken sentences ("many material", "obtain up"). A missed edit costs the writer far less than a wrong one.

## Testing

```bash
npm test
```

30 tests cover word/syllable counting, sentence splitting with abbreviations, readability bounds, every rewrite mode, casing preservation, whitespace and punctuation tidiness, paragraph preservation, unicode/emoji safety, idempotence, diff correctness (including that the diff reconstructs the output exactly), and large-input handling.

## Deployment

The live site is published from the `gh-pages` branch. To ship a change:

```bash
npm test && npm run build
npx gh-pages -d dist        # or push dist/ to the gh-pages branch manually
```

`vite.config.js` uses `base: './'` so the build works both at a domain root and under a repository subpath — no config change needed between local preview and Pages.

### Optional: deploy from GitHub Actions

A workflow that tests, builds and deploys on every push to `master` is included at [`docs/deploy.workflow.yml`](docs/deploy.workflow.yml). To enable it, copy it to `.github/workflows/deploy.yml` and push. Note that pushing files under `.github/workflows/` requires a token with the `workflow` scope — if you use the GitHub CLI, run `gh auth refresh -s workflow` first.

## Privacy

Everything runs client-side. There is no backend, no analytics, and no network request for your content. The only things stored are your current draft and theme preference, in your own browser's `localStorage`, which you can clear with the **Clear** button.

## License

MIT — see [LICENSE](LICENSE).
