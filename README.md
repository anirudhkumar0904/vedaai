# VedaAI — AI Assessment Extraction & Answer Mapping

Upload a question paper and one student's handwritten answer sheet. Get every question in printed
order, each answer highlighted exactly where it sits on the sheet, and a clear list of what was left
blank.

| | |
| --- | --- |
| **Live app** | **https://vedaai-dusky.vercel.app** |
| **Repository** | https://github.com/anirudhkumar0904/vedaai |
| **AI model** | Google **`gemini-2.5-flash`** on the deployed instance. OpenAI and Groq are also supported — see [Model](#model). |
| **Stack** | Next.js 14 (App Router), TypeScript, Tailwind, `pdf.js`. No database, no auth. |

**Try it without an API key:** [`/preview`](https://vedaai-dusky.vercel.app/preview) renders the
mapping screen against fixture data, so the interface can be reviewed without spending quota.
The real flow lives at [`/exams`](https://vedaai-dusky.vercel.app/exams).

---

## The goal, and how it is met

> A teacher should be able to upload a question paper and answer sheet and quickly understand:
> which question was answered, where the answer is, and which questions were left unanswered.

- **Which question was answered** — the left panel lists every question in printed order. Answered
  ones carry a score pill; unanswered ones are greyed with *Not attempted*.
- **Where the answer is** — clicking a question jumps the viewer to the right page, scrolls the
  region into view and draws a green box tagged `Q2`. Clicking a box selects its question.
- **Which were left unanswered** — counted in the header strip and filterable with one chip.

---

## Requirements checklist

| Requirement | Where it is met |
| --- | --- |
| Upload both files, show processing progress | `components/Uploader.tsx` takes PDFs and images for each slot; `components/Extracting.tsx` shows a live stage, note and percentage driven by `lib/pipeline.ts` |
| Extract every question in printed order | Pages sent in order with `--- PAGE n ---` markers; prompt rule 1 fixes top-to-bottom, left-column-before-right |
| Sub-parts as separate questions | Prompt rule 2 — `11 (a)` and `11 (b)` are two entries, never merged |
| Preserve original numbering | Prompt rule 3 forbids renumbering and gap-filling; `parent` is stored separately so sub-parts group without rewriting the label |
| Answers out of order | Matched on the written label first, content second — **never position** |
| Unanswered questions | Absence of a block, not a guess; counted and filterable |
| Answers matching no question | `questionId: null`, kept rather than force-fitted, shown in amber |
| Exact region highlighted | Model returns a rough box, `lib/snap.ts` snaps it to the ink on the page bitmap |
| Answers spanning pages | `regions` is an array — one box per page, tagged `1/2`, `2/2` |
| Deployed live URL | https://vedaai-dusky.vercel.app |

Full detail on each edge case is in [How each required edge case is handled](#how-each-required-edge-case-is-handled).

---

## Run it locally

```bash
npm install
cp .env.example .env.local     # add your API key
npm run dev
```

Three providers are supported; pick one in `.env.local`.

```
AI_PROVIDER=gemini
GEMINI_API_KEY=...          # https://aistudio.google.com/apikey
GEMINI_MODEL=gemini-2.5-flash
```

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

With `AI_PROVIDER` unset, the first key found wins, in the order openai, groq, gemini.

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
grouped under a 3.2 MB budget; and providers cap images per request (Groq 1, OpenAI 6, Gemini 8 as
configured in `lib/ai.ts`), so batches are also capped by count. The browser reads the active limit
from `GET /api/limits`, since only the server knows which provider is configured. Page and ID offsets
are passed through so numbering stays global, and answer batches carry one page of overlap so an
answer crossing a batch edge survives.

---

## How each required edge case is handled

| Case | Handling |
| --- | --- |
| Sub-parts as separate entries | Prompt rule 2: `11 (a)` and `11 (b)` are two entries, never merged. Deepest labelled level only; a stem that just introduces parts never becomes its own entry. |
| Original numbering preserved | Rule 3 forbids renumbering or gap-filling. Labels are copied verbatim, brackets and roman numerals included. `parent` is stored separately so sub-parts can be grouped without rewriting the label. |
| Printed order | Pages are sent in order with explicit `--- PAGE n ---` markers, and the prompt specifies column order for two-column layouts. |
| Answered out of order | Matching is on the written label first, content second — never position. The prompt says so explicitly. Answers are keyed to question IDs, so the list renders in paper order regardless of where on the sheet the work sits. |
| Unanswered questions | Absence of a block, not a guess. Rendered in the list greyed out with "Not attempted", counted in the header, filterable via the **Unanswered** chip. |
| Answers matching no question | `questionId: null`. Kept, never force-fitted. Shown under the **Unmatched** filter and highlighted in amber rather than green, so the distinction is visible on the page itself. |
| Answers spanning pages | `regions` is an array with one box per page. The viewer draws all of them and tags each `1/2`, `2/2`, and offers a "continues on page n" jump. |
| Duplicate attempts | One block per question, enforced server-side across batches. The extra attempt is kept as an unmatched block rather than dropped. |
| Illegible handwriting | Transcribed as `[illegible]`; the marking prompt is told not to guess and to award nothing instead. |

---

## Architecture

```
Uploader ──► pipeline.run() ──► Extracting ──► Workspace
                  │
                  ├─ GET  /api/limits            ← provider, max images, max edge
                  ├─ rasterise(questionFiles)    ← browser, pdf.js + canvas
                  ├─ rasterise(answerFiles)
                  ├─ POST /api/extract-questions (batched)          → Question[]
                  ├─ POST /api/extract-answers   (batched, overlap) → AnswerBlock[]
                  ├─ snapAnswers()               ← browser, ink-profile refinement
                  └─ POST /api/grade                                → Grade[] + Overall
```

Rasterisation and snapping both need a canvas, so the orchestrator runs in the browser and the
server never stores anything. In-memory for the length of the session, as the brief allows.

### Routes

| Route | What it does |
| --- | --- |
| `/exams` | **The assignment flow**: upload → extract → question/answer mapping |
| `/preview` | The mapping screen against fixture data — no API quota spent |
| `/` | Home — counts, recently marked papers, upcoming assignments |
| `/classroom` | Classes and their student rosters |
| `/assignments` | Assignments with due dates and open/done state |
| `/library` | Every marked paper, filed automatically when marking finishes |
| `/settings` | Profile, the live provider config, export and clear |

The marking session itself is in-memory. The surrounding sections persist to `localStorage`
(`lib/store.ts`) so the app has a classroom in it rather than empty screens; page bitmaps are
deliberately **not** stored, since a four-page sheet is over a megabyte of base64 and would exhaust
the quota after two or three papers.

---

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

### The teacher illustration

The whole mark — both peach rings, the character and the four orange badges — is a single exported
asset at `public/teacher-mark.png`, rendered by `components/TeacherMark.tsx`. See `public/README.md`
for how the raw Figma export was cleaned up.

The asset is probed with `new Image()` in an effect rather than rendered with an `onError` fallback,
because a missing image errors while the server HTML is still parsing, before React attaches the
handler; a broken image would show and never recover. Until the file exists, an inline SVG teacher
stands in, so the page always looks finished.

---

## Model

Provider-agnostic. `lib/ai.ts` holds the transport, the box convention and the per-request image
limit; the three prompts are shared. **The deployed instance runs Gemini.**

- **Gemini** — `gemini-2.5-flash` via `generateContent`, JSON response mode. The only one natively
  trained for grounded boxes, and the most usable free tier of the three. This is what the live URL
  uses.
- **OpenAI** — any vision-capable id (`gpt-5.4` by default), `chat/completions`, `detail: high` on
  every image, `response_format: json_object`. GPT-5 series are reasoning models, so the request uses
  `max_completion_tokens` and omits `temperature` entirely — they reject any value but the default.
  Strongest at transcription and marking; weakest at boxes, which the snapping step covers.
- **Groq** — `qwen/qwen3.6-27b` or `qwen/qwen3.8-27b`, OpenAI-compatible `chat/completions`. Far
  faster per call, but each call carries fewer pages, so a long sheet makes more round trips.
  `<think>` blocks from reasoning mode are stripped before parsing.

Temperature 0 for extraction and mapping, 0.2 for feedback, where the provider allows it. All retry
twice on 429 or 5xx with backoff, honouring `retry-after`, which matters on free tiers.

---

## Assumptions and limitations

- **One student per session.** Batch marking is out of scope.
- **Handwriting quality is the accuracy ceiling.** Faint pencil, heavy skew and dense crossing-out
  all degrade both the transcription and the box.
- **Boxes are axis-aligned rectangles.** A badly rotated photo produces a box that covers the answer
  but with slack around it. Deskewing before upload gives noticeably tighter highlights.
- **Marking is text-only**, so a question answered mainly through a diagram is described rather than
  read, and should be reviewed by hand.
- **Vercel Hobby caps serverless functions at 60 seconds.** A long answer sheet where one batch of
  pages takes longer than that will time out on the deployed instance. Running locally has no such
  limit, and Vercel Pro allows 300s.
- **Groq's free tier is barely viable for this app.** It allows 8,000 tokens per minute, and Groq
  bills roughly 10,000 tokens for a full-page image at 1500px — a single page exceeds the whole
  per-minute budget. The Groq path therefore sends one page per request at 900px (about 5,900 tokens
  including the prompt) and waits 62s between calls for the budget to reset. A 2-page paper plus a
  4-page sheet takes around seven minutes. It completes, but it is not a good demo. Gemini's free
  tier or a paid Groq Dev Tier both remove this entirely.
- **Long papers make many sequential calls** and can hit free-tier rate limits generally.
- **Snapping assumes dark writing on light paper.** A photo with heavy shadow gradient, a coloured
  background, or very faint pencil will weaken the ink profile; boxes then fall back to the model's
  own estimate.
- **Snapping cannot rescue a box on the wrong part of the page.** If the model puts a box somewhere
  entirely wrong, snapping will confidently tighten it around the wrong answer. Compare providers
  before blaming the prompt.
- **Question papers with answers printed in a key** are not filtered out beyond the prompt rule.
- **Saved papers keep marks and feedback, not images.** Reopening one from the library shows the
  report, not the highlighted sheet.

---

## Deploy

The live instance is on Vercel, connected to this repository — every push to `main` redeploys.

To deploy your own: import the repo at [vercel.com/new](https://vercel.com/new), add
`GEMINI_API_KEY` under Environment Variables, and deploy. No database, no auth, no storage bucket.
`.vercelignore` keeps any local `.env` out of the upload, so the provider configured in the project
always wins.
