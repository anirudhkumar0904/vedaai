# VedaAI — Question & Answer Mapping

Upload a question paper and one student's handwritten answer sheet. Get every question in printed
order, each answer highlighted exactly where it sits on the sheet, and a clear list of what was left
blank.

Built to the provided Figma: VedaAI shell (sidebar, top bar, school badge), orange brand, the upload
empty/filled states, the `Extracting...` screen with the collapsed icon rail, and the
question–answer mapping screen with green answer highlights and `Q2`-style tags.

`/preview` renders the mapping screen with fixture data — useful for reviewing the interface
without spending API quota.

## Run it

```bash
npm install
cp .env.example .env.local     # add your API key
npm run dev
```

Three providers are supported; pick one in `.env.local`.

```
AI_PROVIDER=openai
OPENAI_API_KEY=...          # https://platform.openai.com/api-keys
OPENAI_MODEL=gpt-5.4
```

```
AI_PROVIDER=groq
GROQ_API_KEY=...            # https://console.groq.com/keys
GROQ_MODEL=qwen/qwen3.6-27b
```

```
AI_PROVIDER=gemini
GEMINI_API_KEY=...          # https://aistudio.google.com/apikey
GEMINI_MODEL=gemini-2.5-flash
```

With `AI_PROVIDER` unset, the first key found wins, in the order openai, groq, gemini.

## Deploy

Push to GitHub, import into Vercel, set `GEMINI_API_KEY` in project settings, deploy. No database,
no auth, no storage bucket. The marking session itself lives in React state; the surrounding sections
(classes, students, assignments, marked papers) persist to `localStorage` in the teacher's own
browser.

## Sections

The sidebar routes to real pages, all sharing the same shell.

| Route | What it does |
| --- | --- |
| `/` | Home — counts, recently marked papers, upcoming assignments, all derived from saved data |
| `/exams` | The marking flow: upload → extract → question/answer mapping |
| `/classroom` | Classes and their student rosters |
| `/assignments` | Assignments with due dates, overdue tracking and done/open state |
| `/library` | Every marked paper, filed automatically when marking finishes |
| `/settings` | Your name and school (feeds the shell), the live provider config, export and clear |
| `/preview` | The mapping screen against fixture data, no API quota spent |

`lib/store.ts` holds the persistence. Two things it deliberately does not do: page bitmaps are never
stored, because a four-page sheet is over a megabyte of base64 and would exhaust the quota after two
or three papers — a saved paper keeps its marks, feedback and summary and drops the images; and there
is no server, so the data is per-browser and cannot be shared or synced. Settings can export it as
JSON.

---

## Approach

**Everything becomes a page bitmap first.** Before any model call, PDFs are rasterised in the
browser with `pdf.js` and loose images are normalised to the same size and format. This is the
decision the highlighting accuracy rests on: the coordinates the model returns are in the same
space as the image the teacher is looking at, so a highlight can never drift because of a PDF text
layer or a differently-scaled render. Page order for multi-file uploads follows natural filename
sort (`page2.jpg` before `page10.jpg`).

**Three passes, not one.** Extraction, mapping and marking are separate calls with separate
prompts. Asking one call to do all three degrades all three, and it means a marking failure can't
destroy mapping work the teacher can already use — grading is wrapped so the workspace still opens
if it fails.

1. `POST /api/extract-questions` — question paper pages in, ordered question list out.
2. `POST /api/extract-answers` — answer sheet pages **plus the question list** in; answer blocks
   with bounding boxes out. The model can only map to IDs it was given.
3. `POST /api/grade` — text only, no images. Cheaper and it keeps marking honest, since the marker
   sees the same transcription the teacher sees.

**Localisation is not left to the model.** This is the part that decides whether highlighting works.
Vision-language models read a page well and measure it badly — OpenAI's own guidance is not to make a
VLM responsible for precise localisation, and GPT models fail box benchmarks that Gemini and Qwen
pass. So responsibility is split. The model decides *which* answer belongs where and returns a rough
box; `lib/snap.ts` then decides the exact rectangle from the page bitmap itself.

It builds an ink profile of each page in a canvas: estimate the paper's background luminance from the
histogram, cut well below it so pen registers but printed rules don't, drop any column dark down more
than half the page (margin rules, ruled paper), group the remaining inked rows into bands of writing,
and record the ink extent of each row. A model box is then snapped outward to the bands it overlaps,
and inward to the true ink extent across those rows. On the sample sheet this turns a 95%-wide box
into a 45.6%-wide one that hugs the answer. Where the profile can't corroborate a box, the model's
box is kept untouched — nothing is invented.

The practical result: highlight accuracy is roughly provider-independent, so OpenAI can be used
without the boxes falling apart.

**Coordinates.** The providers were trained on different conventions — Gemini emits
`[ymin, xmin, ymax, xmax]` on a 0–1000 scale; Qwen-VL and GPT take `[x_min, y_min, x_max, y_max]`, and
both often ignore the requested scale in favour of absolute pixels. The OpenAI prompt uses the strict
contract from OpenAI's own cookbook: `[x_min, y_min, x_max, y_max]`, fixed 0–999 space, top-left
origin. `toRegion` in `lib/ai.ts` then *verifies* rather than trusts it: it infers the scale from the magnitude
of the values (0–1 floats, 0–1000, or pixels measured against the page dimensions, which are sent
with each image) and reorders swapped corners. Everything lands as percentages, so highlights stay
correct at any zoom or viewport width.

**Batching.** Two limits apply at once. Serverless request bodies cap around 4.5 MB, so pages are
grouped under a 3.2 MB budget; and providers cap images per request (Groq 3–5, OpenAI 10, Gemini
effectively unbounded), so batches are also capped by count. The browser reads the active limit from `GET /api/limits`, since
only the server knows which provider is configured. Page and ID offsets are passed through so
numbering stays global, and answer batches carry one page of overlap so an answer crossing a batch
edge survives.

## How each required edge case is handled

| Case | Handling |
| --- | --- |
| Sub-parts as separate entries | Prompt rule 2: `11 (a)` and `11 (b)` are two entries, never merged. Deepest labelled level only; a stem that just introduces parts never becomes its own entry. |
| Original numbering preserved | Rule 3 forbids renumbering or gap-filling. Labels are copied verbatim, brackets and roman numerals included. `parent` is stored separately so sub-parts can be grouped without rewriting the label. |
| Printed order | Pages are sent in order with explicit `--- PAGE n ---` markers, and the prompt specifies column order for two-column layouts. |
| Answered out of order | Matching is on the written label first, content second — never position. The prompt says so explicitly. Answers are keyed to question IDs, so the list renders in paper order regardless of where on the sheet the work sits. |
| Unanswered questions | Absence of a block, not a guess. Rendered in the list greyed out with "Not attempted", counted in the header, filterable via the **Blank** chip. |
| Answers matching no question | `questionId: null`. Kept, never force-fitted. Shown under the **Unmatched** filter and highlighted in rose rather than amber so the distinction is visible on the page itself. |
| Answers spanning pages | `regions` is an array with one box per page. The viewer draws all of them and tags each `1/2`, `2/2`. |
| Duplicate attempts | One block per question, enforced server-side across batches. The extra attempt is kept as an unmatched block rather than dropped. |
| Illegible handwriting | Transcribed as `[illegible]`; the marking prompt is told not to guess and to award nothing instead. |

## The teacher illustration

The whole mark — both peach rings, the character and the four orange badges — is a single exported
asset at `public/teacher-mark.png`, rendered by `components/TeacherMark.tsx`. See `public/README.md`
for how the raw Figma export was cleaned up.

The asset is probed with `new Image()` in an effect rather than rendered with an `onError` fallback,
because a missing image errors while the server HTML is still parsing, before React attaches the
handler; a broken image would show and never recover. Until the file exists, an inline SVG teacher
stands in, so the page always looks finished.

## Interface

Follows the Figma: Plus Jakarta Sans, `#FF6B35` brand orange, white cards on a light canvas, pill
buttons, green (`#22C55E`) answer highlights.

- **Left panel** — *Extracted Questions (from question paper)*. Numbered badge, sub-part letter
  beside it (`11` + `a.`), question text, score pill, chevron. Expanding a card reveals AI Feedback
  plus where the answer was found and why it was matched. Expand All toggles every card.
- **Right panel** — *Answer Sheet*, one page at a time with the zoom stepper and `Page n of m`
  pager. Selecting a question jumps to the correct page, scrolls the region into view and draws the
  green box with its `Q2` tag. Clicking a box selects its question. Hovering any box reveals its tag.
- **Below `lg`** the two panels become the Questions / Answer Sheet segmented control from the
  mobile frames.

Additions beyond the Figma, needed for the brief's edge cases: filter chips (All / Answered /
Unanswered / Unmatched), a summary strip, and an amber treatment for blocks that match no question,
so they stay visually distinct from mapped green answers.

Keyboard focus is visible throughout and `prefers-reduced-motion` disables the highlight and sparkle
animations.

## Model

Provider-agnostic. `lib/ai.ts` holds the transport, the box convention and the per-request image
limit; the three prompts are shared.

- **OpenAI** — any vision-capable id (`gpt-5.4` by default), `chat/completions`, `detail: high` on
  every image, `response_format: json_object`. GPT-5 series are reasoning models, so the request uses
  `max_completion_tokens` and omits `temperature` entirely — they reject any value but the default.
  Strongest at transcription and marking; weakest at boxes, which the snapping step covers.
- **Groq** — `qwen/qwen3.6-27b` (5 images/request) or `qwen/qwen3.8-27b` (3), OpenAI-compatible
  `chat/completions`. Far faster per call, but each call carries fewer pages, so a long sheet makes
  more round trips. `<think>` blocks from reasoning mode are stripped before parsing.
- **Gemini** — `gemini-2.5-flash` via `generateContent`, JSON response mode. The only one natively
  trained for grounded boxes.

Temperature 0 for extraction and mapping, 0.2 for feedback, where the provider allows it. All retry
twice on 429 or 5xx with backoff, which matters on free tiers.

## Assumptions and limitations

- One student per session. Batch marking is out of scope.
- Handwriting quality is the accuracy ceiling. Faint pencil, heavy skew and dense crossing-out all
  degrade both the transcription and the box.
- Boxes are axis-aligned rectangles. A badly rotated photo produces a box that covers the answer
  but with slack around it. Deskewing before upload gives noticeably tighter highlights.
- Marking is text-only, so a question answered mainly through a diagram is described rather than
  read, and should be reviewed by hand.
- **Groq's free tier is barely viable for this app.** It allows 8,000 tokens per minute, and Groq
  bills roughly 10,000 tokens for a full-page image at 1500px — a single page exceeds the whole
  per-minute budget. The Groq path therefore sends one page per request at 900px (about 5,900 tokens
  including the prompt) and waits 62s between calls for the budget to reset. A 2-page paper plus a
  4-page sheet takes around seven minutes. It completes, but it is not a good demo. Gemini's free
  tier or a paid Groq Dev Tier both remove this entirely.
- Long papers make many sequential calls and can hit free-tier rate limits generally; 429s are
  retried honouring the provider's `retry-after`, up to a full window.
- Highlight tightness depends mostly on the ink profile, not the provider, but the model still has
  to put the box on roughly the right lines for snapping to have something to snap to. If a box lands
  on the wrong part of the page entirely, snapping will confidently tighten it around the wrong
  answer. Compare providers before blaming the prompt.
- Snapping assumes dark writing on light paper. A photo with heavy shadow gradient, a coloured
  background, or very faint pencil will weaken the ink profile; boxes then fall back to the model's
  own estimate.
- Question papers with answers printed in a key are not filtered out beyond the prompt rule.
