# Architecture Overview

## System Summary

A config-driven health assessment platform with three pillars:

- **Quiz flow** (`/quiz/{variant}`) — warm audiences with condition-specific quizzes (12 variants) leading to booking calls. Standard storage namespace (`quiz-*`).
- **Assessment flow** (`/assessment`) — cold traffic from paid ads, 5-question intake, brief personalized 2-paragraph assessment, direct purchase CTA. Separate Redis database via `UPSTASH_ASSESSMENT_REDIS_REST_URL`.
- **Partner assessment** (`/quiz/prism-assessment`) — extended 38-question deep health intake with fully isolated storage namespace (`bestlife-*` keys, same Redis instance) and dedicated admin (`/admin/best-life-harbor`). Reuses the same `/api/quiz` route, prompt scaffolding, Exa tools, and 3-tier caching as standard variants — the route branches storage by variant. No chat handoff in v1.

**Stack:** Next.js 15 (App Router), TypeScript, TailwindCSS v4, Claude Sonnet 5.5 (adaptive thinking, medium effort), AI SDK v6, Exa (search type `lite`), Claude Haiku 5.5 (extraction), Upstash Redis, Puppeteer (PDF), Dexie (IndexedDB)

---

## Data Flow

```
User visits /quiz/{variant}
    │
    ▼
Server component resolves VariantConfig from registry
    │
    ▼
QuizWizard renders questions from config
(forward navigation auto-skips and auto-fills questions whose
hideWhen rule matches; back navigation skips backward likewise)
    │
    ▼
User answers N questions per variant config (11 for standard, 38 for prism-assessment)
    │
    ▼
POST /api/quiz { variant, answers, [submissionId for retry] }
    │
    ├─► Resolve storage namespace by variant
    │     ├─► prism-assessment → bestlife-* keyspace
    │     └─► all others     → standard quiz-* keyspace
    ├─► Validate against dynamic Zod schema (built from config)
    ├─► Save submission to Redis/filesystem
    ├─► Build system prompt (knowledge + instructions) + user message (answers)
    ├─► Call Claude Sonnet 5.5 with evidence tools (search + read)
    │     └─► Agent searches Exa for research, optionally reads sources
    │         └─► Up to 10 agentic steps (tool calls + final generation)
    └─► Return { id, report }
            │
            ▼
    QuizResult renders markdown assessment with inline citations
    (variant-aware: tracking + PDF endpoint branch on variant.slug)
            │
            ▼
    Book a Free Call (gold CTA) | Ask our health agent | Download as PDF
            │                              │
            ▼                              ▼
    /api/{quiz|bestlife}/pdf        Opens booking URL (UTM-tagged)
            │
            ▼
    /explore/{quizId} (standard variants only — not prism-assessment in v1)
            │
            ▼
    Multi-turn streaming agent conversation
    (Sonnet 5.5, Exa tools, evidence-based)
            │
            ▼
    Conversation saved to IndexedDB + server
    Engagement events tracked
```

### Assessment Flow (Cold Traffic → Direct Purchase)

```
User clicks paid ad → /assessment
    │
    ▼
Intro screen (framing + "Get Started")
    │
    ▼
5 static preset questions (instant navigation, no API calls between steps)
    Q1: What have you been dealing with? (multi-select)
    Q2: What have you tried so far? (multi-select)
    Q3: How long has this been going on? (single-select)
    Q4: Where are things at right now? (multi-select)
    Q5: Do you feel like you can figure this out on your own? (single-select)
    │  ← Each: chip options + optional free text
    │  ← Progress bar + "X of 5" indicator
    │
    ▼
POST /api/assessment/generate { steps }
    │
    ├─► Validate input
    ├─► Build system prompt (3 knowledge files + task instructions)
    ├─► Call Claude Sonnet 5.5 (single-turn, no tools, no thinking)
    ├─► Save result to Redis/filesystem
    └─► Return { id, report }
            │
            ▼
    AssessmentResult renders the 2-paragraph assessment
            │
            ▼
    Take the Next Step With Prism → booking URL (UTM-tagged via localStorage)
```

---

## Frontend

### Routes

```
/                           → redirect to /quiz (via next.config)

Slug redirects (next.config.ts) — a SECOND continuity mechanism, distinct from
SLUG_ALIASES. Aliases resolve stored variant strings at runtime; these keep
already-distributed URLs working. Removing them breaks every partner link
already sent, including shareable result links:
  /quiz/best-life-care            → /quiz/best-life-harbor        308 (pre-existing)
  /quiz/best-life-harbor          → /quiz/prism-assessment        307
  /quiz/best-life-harbor/result/:quizId
                                  → /quiz/prism-assessment/result/:quizId  307
  /admin/best-life-care           → /admin/best-life-harbor       307 (pre-existing)
The two 307s are intentionally temporary; see the comment in next.config.ts.

/quiz                       → landing page (card grid of visible variants + standalone chat link)
                              Filters out variants with `hidden: true` (prism-assessment)
/quiz/[variant]             → intro screen → quiz wizard (server component → client)
                              Includes /quiz/prism-assessment (38-question deep intake; reachable via direct URL even when hidden)
/quiz/prism-assessment/result/[quizId]
                            → PUBLIC, unauthenticated viewer for a stored partner report
                              (noindex). This is the shareable "copy link to your results"
                              target built by lib/quiz/resultUrl.ts.
                              Old links at /quiz/best-life-harbor/result/{id} survive ONLY
                              via the next.config redirect listed above — there is no app
                              route at the old path.
/assessment                 → 5 static questions → AI assessment → purchase CTA
/admin/assessments          → password-protected assessment submissions dashboard
/admin/results              → password-protected admin dashboard (Quiz Results | Conversations tabs)
                              Variant filter dropdown excludes hidden variants (prism-assessment)
                              API also defensively excludes prism-assessment submissions
/admin/best-life-harbor       → password-protected dedicated dashboard for prism-assessment submissions
                              (same ADMIN_PASSWORD env var, isolated from /admin/results)

Admin auth: the pages keep the password in sessionStorage and send it in the
Authorization header (lib/adminFetch.ts). Every /api/admin route checks it with
server/adminAuth.ts. It is never put in the address.
/explore/[quizId]           → post-quiz agent chat (server component → client)
                              Standard variants only — prism-assessment has no chat handoff in v1
/chat                       → redirect to latest thread or create new
/chat/[threadId]            → standalone agent chat with sidebar (server → client)
```

### Component Hierarchy

```
app/quiz/page.tsx                    Server component — landing page
  └─ getAllVariants()                Card grid linking to each /quiz/{slug}

app/quiz/[variant]/page.tsx          Server component
  └─ generateMetadata()              Per-variant SEO (title, description, OG, Twitter)
  └─ generateStaticParams()          Pre-renders all 13 variant routes (incl. the hidden partner one)
  └─ Strips server-only fields       promptOverlay, description
app/quiz/[variant]/opengraph-image.tsx  Dynamic OG image (edge, 1200x630)
app/quiz/[variant]/twitter-image.tsx    Re-exports OG image for Twitter
  └─ QuizClient                      "use client" boundary
       └─ QuizWizard                 Core engine — takes VariantConfig
            ├─ Intro screen (inline)  Headline + subtitle + question count + Start button
            ├─ QuestionStep          Dispatcher → routes to type-specific component
            │   ├─ SliderQuestion           Range slider with value display
            │   ├─ YesNoQuestion            Toggle (Yes/No) + optional 3rd "Unsure" button (allowUnsure)
            │   │                           + optional conditional follow-up multi-select
            │   ├─ MultiSelectQuestion      Pill-style multi-select buttons
            │   ├─ SingleSelectQuestion     Radio-style single select
            │   ├─ FreeTextQuestion         Textarea with hint
            │   └─ YesNoWithTextQuestion    Toggle + conditional textarea (shown on Yes/Unsure, hidden on No)
            ├─ QuizLoading           GeneratingScreen: spinner, a status line that steps through
            │                        the stages of the work, and the usual wait time
            └─ QuizResult            Report + numbered list of the research cited + booking block
                                     + chat and PDF buttons
                                     Variant-aware: tracking + PDF endpoint branch on variant.slug
                                     (prism-assessment → /api/bestlife/*, others → /api/quiz/*)

app/assessment/page.tsx              Server component (metadata, passes bookingUrl from env)
  └─ AssessmentClient                "use client" orchestrator
       ├─ useAssessmentWizard        Core hook (useReducer state machine, 5 static questions)
       ├─ IntroScreen                Framing screen + Get Started button
       ├─ AssessmentStep             Chips + free text (reused for all 5 questions)
       ├─ StepTransition             CSS transition wrapper (react-transition-group)
       ├─ AssessmentLoading          GeneratingScreen, as above
       └─ AssessmentResult           2-paragraph report + single purchase CTA (UTM-tagged)
```

### Assessment Wizard (`use-assessment-wizard.ts`)

A `useReducer`-based state machine driving 5 static preset questions with no API calls between steps:

- **Static questions:** All 5 questions defined in `ASSESSMENT_QUESTIONS` array with question text, chip options (`value`/`label`), placeholder, and `multiSelect` flag. Current question derived from `ASSESSMENT_QUESTIONS[stepIndex]` — not stored in state.
- **State machine phases:** `intro` → `answering` (steps 0-4) → `generating` → `result` (with `error` reachable from generation). No name collection — Q5 Next goes straight to generation.
- **Synchronous navigation:** `next()` saves the current answer into `answers[stepIndex]`, builds an `IntakeStep`, and advances to the next question instantly. No API calls, no loading states between questions. Only async call is `generateAssessment()` at the end.
- **Back navigation:** Saves current answer, decrements `stepIndex`, restores previous answer from `answers[]`. Step 0 goes back to intro.
- **Progress:** Computed as `(stepIndex + 1) / 5`. UI shows progress bar + "X of 5" indicator.
- **Persistence:** `lib/assessmentStorage.ts` with versioned schema (v3) storing `name`, `steps`, `answers[]`, `stepIndex`, `resultId`, `result`. Graceful `QuotaExceededError` handling. Hydration restores to the step the user was on.
- **Animation:** CSS transitions via react-transition-group (`StepTransition` wrapper) for step navigation. No framer-motion in the step lifecycle.

### Quiz Wizard Engine (`quiz-wizard.tsx`)

The central state machine. Driven entirely by `VariantConfig`:

- **State:** `answers: Record<string, unknown>` initialized from config via `buildInitialAnswers()` → `initialAnswerFor(q)` (per-type fresh value, also reused by the cascade-reset below)
- **Intro:** `started` boolean — shows headline/subtitle/Start before questions begin
- **Navigation with hideWhen:** `findNextVisibleStep()` walks forward from the next step, auto-filling any hidden question with its `setAnswerTo` value, until landing on a visible one (or returns null to trigger submit). `findPrevVisibleStep()` walks backward past hidden questions. Cascading is automatic: an auto-filled value can satisfy the next question's hideWhen rule.
- **Cascade-reset:** when the user manually changes an answer via `updateAnswer()`, downstream questions whose `hideWhen` references it are recursively reset to their initial values — prevents stale auto-fills from showing pre-selected on questions that just became visible.
- **Validation:** per-type via `isQuestionValid()` — gates the Next button. Auto-filled hidden questions always pass (their `setAnswerTo` is schema-valid).
- **Submit:** POST `{ variant, answers }` to `/api/quiz` (variant always sent — drives storage routing). On retry, sends `{ variant, submissionId }`. Name sent as empty string (collected later by intake agent if needed).
- **Last-step detection:** `isLastVisibleStep` = `findNextVisibleStep() === null`. Drives the Next vs. "Get Your Assessment" button label.
- **Retry:** if submission fails, stores `submissionId` in localStorage for retry
- **Persistence:** variant-scoped localStorage (`prism-quiz:{variant}`)
- **Dev tools:** "Fill Test" button generates random valid data per question type and lands on the last visible step
- **Progress UI:** `WizardShell` draws a thin gold progress line along the top edge of the screen and an "X of N" label beside the header controls. The partner assessment hides the label (long quiz; a raw count discourages completion): the wizard passes no `stepLabel` when `config.slug === "prism-assessment"`.
- **Animation:** Step transitions use `react-transition-group` + CSS (`step-transition.tsx`). The progress line is a CSS `scaleX` transition. The app does not use Framer Motion anywhere. `prefers-reduced-motion` is respected throughout.

### Shared frame and styling

Every public page uses the same pieces:

- `components/site-header.tsx`: wordmark at the left edge, page actions and theme toggle at the right. It has no background or rule and scrolls with the page, so the wordmark sits in the same place on every screen. `homeHref` is null on the partner assessment and the cold-traffic assessment, whose visitors should not be routed into the quiz list.
- `components/wizard-shell.tsx`: progress line, header, centered step, and Back and Next pinned to the bottom with no bar or rule (a long step fades out behind them). Used by the quizzes, the intake form and the cold-traffic assessment.
- `components/status-screen.tsx`: the full-page message behind `app/error.tsx`, `app/assessment/error.tsx` and `app/not-found.tsx`. `app/global-error.tsx` is styled inline because the site's stylesheet may not have loaded when it shows.
- `components/admin/admin-ui.tsx`: the admin frame with its three sections, the sign-in screen, search, tabs and list styling. `components/admin/submission.tsx`: one quiz submission as a row and what it opens to (answers, assessment, engagement, transcript), shared by the condition-quiz and partner admin pages.
- `components/generating-screen.tsx`: the wait screen for both generation flows.
- `components/quiz/quiz-theme.ts`: the one definition of an answer option (`chipClass`), text fields, and primary and secondary buttons.
- `components/chat/chat-thread.tsx`: messages, the working status line, the sources under each answer and the composer, shared by both chats. Messages and composer sit in one column so their edges line up. Before the first message a wide screen centers the opening question with the composer under it; a phone keeps the composer at the bottom.
- `components/chat/chat-header.tsx`: the chat's top bar. It has no rule under it; messages fade out beneath it and above the composer.
- `components/chat/chat-sidebar.tsx`: the standalone chat's conversation list, on a surface one step off the page (`--sidebar`) instead of behind a dividing line. Threads nobody has written in are not listed. Rename and delete sit behind a row menu, and delete confirms in the row. It listens for the `THREADS_CHANGED` event that `lib/chat/thread-store.ts` fires, so a thread is titled as soon as its first message is sent.
- `components/source-list.tsx`: the numbered list of cited studies, under a quiz result and under each chat answer.

Colors are CSS custom properties in `app/globals.css`. The brand gold and cream (`--quiz-gold`, `--quiz-cream`) are fixed; the neutrals lean toward the gold in both themes. `--gold-ink` is the gold dark enough to use as text. See `PRISM_DESIGN_SYSTEM.md`. Dark mode via `next-themes`.

Assessment markdown renders through Streamdown (`components/ai-elements/response.tsx`). Citations are body-colored links with a gold underline. The plain-text cause-and-effect diagrams the model draws are styled as figures, with the code-block toolbar hidden.

---

## Backend

### API Routes

```
POST /api/quiz                            Quiz submission + LLM generation (rate-limited, cached)
                                          Branches storage by variant: prism-assessment → bestlife-*,
                                          all others → standard quiz-*. Same prompt/tools/caching
                                          for every variant.
GET  /api/quiz/result?quizId=             Fetch stored result (standard quiz storage)
POST /api/quiz/pdf                        Generate user-facing PDF (standard quiz storage)
POST /api/quiz/engagement                 Engagement tracking (events + conversations) [standard]

POST /api/bestlife/result                 Fetch stored result (prism-assessment storage)
POST /api/bestlife/pdf                    Generate user-facing PDF (prism-assessment storage)
POST /api/bestlife/engagement             Engagement tracking [prism-assessment]
                                          (parallel routes exist because /api/quiz/{result,pdf,engagement}
                                          only receive quizId — they can't know which keyspace to read)

POST /api/assessment/generate             Assessment generation (Sonnet 5.5, single-turn, no tools, cached)
POST /api/assessment/engagement           Assessment engagement tracking (booking clicks)

POST /api/agent                           Streaming agent conversation (Sonnet 5.5, dual-mode: quiz/standalone)

POST /api/chat/engagement                 Standalone chat tracking (events + conversations)

GET  /api/admin/results                   Paginated quiz submissions + engagement (password-protected)
                                          Defensively excludes prism-assessment from listings;
                                          frontend dropdown filters by VariantConfig.hidden
POST /api/admin/results/pdf               Admin PDF export (standard storage)
POST /api/admin/results/summary           AI conversation summary (Sonnet 5.5) [standard]
GET  /api/admin/assessments               Paginated assessment submissions + engagement (password-protected)
GET  /api/admin/best-life-harbor            Paginated prism-assessment submissions + engagement
POST /api/admin/best-life-harbor/pdf        Admin PDF export (prism-assessment storage)
POST /api/admin/best-life-harbor/summary    AI conversation summary [prism-assessment, parity for future use]
GET  /api/admin/chats                     Standalone chat sessions (password-protected)
POST /api/admin/chats/summary             Generate standalone chat summary (Sonnet 5.5)
```

### Prompt Architecture

The prompt is split into a **system message** and a **user message**. The system message contains all stable context (knowledge, instructions, tools guidance). The user message contains only the quiz answers. Three-tier Anthropic prompt caching via `CacheManager`: tool schemas, system prompt (`cacheControl: ephemeral`, 5-min TTL), and conversation history (`prepareStep` → `applyHistoryCacheBreakpoint`). The system message (about 33K tokens for the quiz) caches after step 1 and reads at a fraction of the input price on later steps. Measured on local runs in 12/2026: a quiz generation reads 83 to 85% of its input from cache and costs about $0.03. `app/api/agent/lib/usageLog.ts` logs the cache split and cost of every generation.

```
System Message
├── Context (Prism identity as evidence-based practice)
├── Knowledge Foundation
│   ├── <bioenergetic_knowledge>         knowledge.md
│   ├── <symptom_interpretation>         questionaire.md
│   └── <diet_lifestyle>                 diet_lifestyle_standardized.md
├── Deep Mechanistic Framework
│   ├── <energy_metabolism_framework>    metabolism_deep_dive.md
│   └── <gut_health_framework>          gut_deep_dive.md
├── Condition-Specific Guidance          variant.promptOverlay (when non-empty)
├── Task Instructions
├── Evidence Guidance                    Why to cite, format, source quality, fabrication rule
├── Output Format
├── Closing Guidance
└── Constraints

User Message
└── Client's Quiz Answers                formatAnswers(variant, name, answers)
```

Five knowledge files are shared across all variants. The first three provide the interpretive lens. The two deep dives provide mechanistic reasoning frameworks -- injected with explicit framing ("use it to think, not to quote") so the LLM internalizes principles rather than regurgitating content. All five are loaded in parallel via `Promise.all` and cached after first load.

The `promptOverlay` steers interpretation toward condition-specific mechanisms. `formatAnswers()` uses `promptLabel` fields from the config for concise, LLM-readable output.

### Assessment Prompt Architecture

Single agent, single-turn generation (`app/api/assessment/generate/prompt.ts`):

- Model: Claude Sonnet 5.5 via `generateText` (no tools, no thinking, no multi-step)
- Knowledge: 3 files -- `knowledge.md` (bioenergetic framework), `metabolism_deep_dive.md` (energy metabolism reasoning), `gut_deep_dive.md` (gut health reasoning). No process details — the landing page handles that.
- Task: 2 paragraphs + closing sentence (conversion-focused, not educational)
  - P1: Connect symptoms through bioenergetic lens, then land on the daily life toll and trajectory — make them feel it
  - P2: Why they can't solve this alone, what continuing the current path means — create conviction to act
  - Closing: direct them to learn about the program (landing page handles process, team, pricing)
- Constraints: plain prose, phone-readable in ~1 minute, "we" as Prism, tough love tone — honest about severity, not hype
- Input: `formatIntake(name, steps)` converts 5 static question answers to markdown
- System prompt caching: `cacheControl: ephemeral` on system message (knowledge files are stable)
- Max duration: 60s (typically completes in 10-20s)
- Logging: token usage, cache breakdown (read/write/uncached/hit%), cost with savings

### Evidence Tools (Quiz + Conversational Agent only)

Tools built on Exa give the quiz and the chat agent access to the scientific literature while they write. The cold-traffic assessment uses none (speed over depth).

All Exa calls go through one client, `app/api/agent/tools/exaSearch/exaClient.ts`, behind one rate limiter (10 dispatches a second). The quiz and the chat build their tools from the same factories (`createSearchTool`, `createReadTool`) and pass their own tool descriptions.

```
search            exa.search, type lite, category publication, 3 results,
                  highlights up to 1,250 characters each
read              exa.getContents on one URL, highlights chosen by a query,
                  up to 10,000 characters
extract_findings  chat only: exa.getContents full text (up to 400,000 characters),
                  read by Claude Haiku 5.5, returned as findings with quotes
```

`lite` was chosen over `auto` on a measurement (12/2026, 10 queries these agents wrote): the same URL for 26 of 30 results, median 342 ms against 969 ms, $0.004 a search against $0.007. `lite` rejects the deprecated `includeText` and `excludeText` filters, so the tools take a query only.

A failed tool call is logged with `FAILED` (`app/api/agent/lib/toolFailure.ts`) and rethrown. The model then writes without citations, since the prompt forbids citing anything the tools did not return.

### Conversational Agent

Single route (`/api/agent`) serves two modes based on whether `quizId` is present in the request body:

**Post-quiz mode** (`/explore/{quizId}`): Agent already knows the person from quiz answers + assessment. Deepening posture.
**Standalone mode** (`/chat/{threadId}`): Agent starts from zero. Discovery posture. Accessible from quiz index page.

**Shared configuration** (`app/api/agent/route.ts`):
- Model: Claude Sonnet 5.5 with adaptive thinking, medium effort (at low it skips the searches). The prompt's Evidence section asks for a search before each reply that discusses the person's health; with softer wording, 2 of 8 first replies came back without one.
- Tools: search + read + extract_findings
- Steps: up to 10 (`stopWhen: stepCountIs(10)`)
- Three-tier prompt caching (tool schemas, stable system prompt, conversation history)
- Context management: `clear_thinking`, `clear_tool_uses`, `compact`
- Rate limiting + input validation
- Max duration: 300s

**Agent prompt** (`app/api/agent/systemPrompt.ts`):
- Two builders: `buildAgentPrompt()` (post-quiz) and `buildStandalonePrompt()` (standalone)
- Shared: 8 knowledge files, behavioral sections (Consultation, Boundaries, Scope, Evidence, Tone)
- Mode-specific: The Situation, Your Purpose, The Conversation
- Post-quiz dynamic: quiz context (variant, name, answers, assessment) + date
- Standalone dynamic: date only

**Post-quiz frontend** (`app/explore/[quizId]/agent-page.tsx`):
- Auto-trigger hidden first message, hydration-safe
- Chat UI (`ChatThread`): messages, a one-line working status ("Thinking…", "Searching the research…"), sources for the latest answer, composer. The model's thinking is not shown.
- Header links back to the person's results and to booking
- Dual persistence: IndexedDB (client) + server (admin)

**Standalone frontend** (`app/chat/[threadId]/chat-page.tsx`):
- No auto-trigger, opening question in empty state
- Thread management sidebar (create, rename, delete)
- Header link to booking, tagged `utm_content=chat`
- Same chat UI components as post-quiz
- Dual persistence: IndexedDB via `lib/chat/thread-store.ts` + server via `server/chatSessions.ts`

### Engagement Tracking

Three parallel tracking systems:

**Quiz engagement** (`server/quizEngagement.ts`): Tracks `pdf_download`, `booking_click` (assessment or agent), `agent_opened`. Keyed by `quiz-engagement:{quizId}`. Visible in `/admin/results`.

**Assessment engagement** (`server/assessmentEngagement.ts`): Tracks `booking_click` from assessment result page. Keyed by `assessment-engagement:{id}` (same Redis instance as assessment results). Visible in `/admin/assessments`.

**Standalone chat** (`server/chatSessions.ts`): Tracks `booking_click` from chat. Keyed by `chat-sessions:{threadId}`. Visible in `/admin/results` (Conversations tab).

Both store conversation transcripts server-side (serialized user/assistant text only).

**On-demand AI summaries** via admin button — Sonnet 5.5 generates concise prose. Quiz summaries include full quiz context; chat summaries are conversation-only.

**Client:** `lib/tracking.ts` — fire-and-forget with `keepalive: true`. Separate functions for quiz (`trackEvent`, `saveConversationRemote`) and chat (`trackChatEvent`, `saveChatConversationRemote`).

### Storage

**Dual-mode:** Upstash Redis in production, filesystem JSON in local dev.

**Standard quiz storage** (12 variants share this namespace):
```
Submissions:    quiz-submissions:{uuid}     → { id, createdAt, variant, name, answers }
Results:        quiz-results:{uuid}         → { quizId, report, createdAt }
Engagement:     quiz-engagement:{uuid}      → { quizId, events, conversation, summary, updatedAt }
Chat sessions:  chat-sessions:{threadId}    → { threadId, events, conversation, summary, createdAt, updatedAt }
Index:          quiz-index                  → sorted set (timestamp → uuid) — global
                quiz-index:{variant}        → sorted set (timestamp → uuid) — per-variant
                chat-sessions-index         → sorted set (timestamp → threadId)
```

On save, submissions are dual-indexed to both the global and per-variant sorted sets. Listing with a variant filter uses the per-variant index (Redis) or filters in-memory (filesystem).

**Partner assessment storage** (fully isolated, same Redis instance, separate key prefix):
```
Submissions:    bestlife-submissions:{uuid}  → { id, createdAt, variant, name, email, source?, answers }
Results:        bestlife-results:{uuid}      → { id, report, createdAt }
Engagement:     bestlife-engagement:{uuid}   → { quizId, events, conversation, summary, updatedAt }
Index:          bestlife-index               → sorted set (timestamp → uuid)
```
Filesystem fallback: `storage/bestlife-{submissions,results,engagement}/{uuid}.json`.

Same `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` env vars as the standard quiz — no new infrastructure required. The `/api/quiz` route branches storage by variant via a small `getStorage(variant)` helper. The `/admin/results` API defensively filters out `prism-assessment` records (belt-and-suspenders since they should never land in `quiz-*` keys anyway).

### Partner attribution (`source`)

Because one assessment now serves many partners, each submission records which partner sent the lead. Partners are onboarded by handing them a link — no code change per partner, and no allowlist.

```
/quiz/prism-assessment?source=basedsupps
/quiz/prism-assessment?utm_source=basedsupps     equivalent
```

`source` takes precedence over `utm_source` when both appear. Both spellings are accepted because partner email platforms emit `utm_source` natively while hand-built links tend to use the shorter form.

The wizard reads the parameter off `window.location.search` at submit time rather than persisting it. That works because the wizard never navigates — steps are React state, so the landing URL is still current at submit, and it survives a refresh. It is intentionally **not** sourced from `lib/utmStorage.ts`: that capture is first-touch and site-wide, so a visitor who previously arrived from a Prism ad would carry that ad's `utm_source` instead of the partner's.

Normalization happens server-side in `buildSubmissionSchema` (lowercase, stripped to `[a-z0-9_-]`, capped at 64 chars) and is **total** — every input maps to a string or to `undefined`, and nothing rejects. The submission schema is one flat object, so a field that could fail validation would discard a completed 38-answer intake over a tracking value. Normalizing to a fixed charset server-side also makes the value safe by construction wherever it is later rendered.

Records written before this shipped have no `source` and display blank in the admin.

### Slug history and the `bestlife` naming divergence

This pillar has been renamed twice at the public layer as it generalized from one partner to any partner:

```
best-life-care  →  best-life-harbor  →  prism-assessment
```

Internal names were deliberately **not** renamed along with it. The Redis key prefix (`bestlife-*`), the storage modules (`server/bestLife*.ts`), and the internal route paths (`/api/bestlife/*`, `/api/admin/best-life-harbor/*`) all still carry the old naming, because they hold live partner data and renaming keys would mean a migration that buys nothing a user can see. Expect to find `lib/quiz/variants/prism-assessment.ts` writing to `bestlife-*` keys through routes named `best-life-harbor`. That is intentional.

**Old slugs stay resolvable.** Stored `record.variant` values are never rewritten, so pre-rename submissions still carry `best-life-harbor` or `best-life-care`; retries and result lookups need those strings to resolve to the current config. `SLUG_ALIASES` in `lib/quiz/variants/index.ts` maps them:

- Resolution is a **single hop** (`variants[slug] ?? variants[ALIASES[slug]]`). Every alias must therefore point *directly* at the canonical slug. Chaining `best-life-care → best-life-harbor → prism-assessment` would silently return `undefined` for the oldest slug, and live records at that slug exist.
- Records written after the rename carry `prism-assessment`, so the keyspace holds a mix. This is inert as long as nothing hardcodes a slug list.

**Any *stored* `record.variant` value must go through `isPrismAssessmentSlug()`** — never a direct string comparison. Stored values can be any of the three historical slugs, so only alias-aware resolution answers correctly. This is what `getStorage()` in `/api/quiz` and the exclusion filter in `/api/admin/results` both call. The failure mode it prevents is silent: `getStorage()` has no error branch, so a slug it fails to recognize falls through to the standard `quiz-*` keyspace, writing partner PII where the pillar's admin will never look for it and the standard admin actively filters it out. The lead would simply appear to vanish.

Comparing `VariantConfig.slug` is a different case and is safe, because a config's slug is canonical by construction — it can never hold a legacy value. Two UI branches do this deliberately:

| Site | Effect if it silently goes false |
|---|---|
| `components/quiz/quiz-result.tsx` (`isPrismAssessment`) | engagement events and PDF requests hit the standard endpoints, so the PDF 404s on a bestlife-only id, the copy-result-link disappears, and the chat CTA this pillar hides reappears |
| `components/quiz/quiz-wizard.tsx` (progress-counter gate) | the "X of 38" counter comes back on a long intake where it discourages completion |

Both are **rename touchpoints**: a future rename must update them alongside `SLUG_ALIASES`, and neither fails loudly. If that lockstep ever feels risky, the durable fix is a flag on `VariantConfig` (e.g. `isolatedStorage`) so the behavior derives from config instead of a slug literal.

**Backward compatibility:** `normalizeRecord()` on every standard quiz read converts pre-variant submissions to the new shape. No data migration needed. Old entries only exist in the global index. The bestlife storage modules don't need this since the namespace is new.

**Assessment storage** (separate Redis database via `UPSTASH_ASSESSMENT_REDIS_REST_URL`):
```
Assessment results:      assessment-results:{uuid}      → { id, name, steps, report, createdAt }
Assessment engagement:   assessment-engagement:{uuid}   → { assessmentId, events, updatedAt }
Assessment index:        assessment-index                → sorted set (timestamp → uuid)
```
Filesystem fallback: `storage/assessment-results/{uuid}.json`, `storage/assessment-engagement/{uuid}.json`

Backwards compatible: old records missing `name`/`steps` are normalized with empty defaults on read.

**Client storage:** variant-scoped localStorage keys (`prism-quiz:{variant}`). V1→V2 migration for root-cause. Assessment uses `prism-assessment` key with versioned schema (v3) storing name, steps, answers[], stepIndex, and result.

### PDF Generation

Two PDF pipelines, using Puppeteer with serverless-aware Chromium (`@sparticuz/chromium` on Vercel):

- **User PDF** (`/api/quiz/pdf` and `/api/bestlife/pdf`, via `lib/pdf/renderAssessmentPdf.ts`): the v2 design from prism_reports, copied into `lib/pdf/v2/` (10/24). The assessment markdown is converted to the design's blocks, paginated by measuring in Chromium, and printed with IBM Plex fonts embedded (shipped through `outputFileTracingIncludes` in `next.config.ts`). The frame is the assessment's own: a cover with the person's name and the quiz's name, then the content; prism_reports' Read This First and contents pages are dropped. It prints only when every word of the markdown is on the pages (`v2/verbatim.ts`); on any failure the route prints the previous design (`markdownToHtml` + `buildQuizHtml`) instead. Preview a file locally: `npx tsx scripts/render-assessment-pdf.ts <assessment.md> <outDir> [name]`.
- **Admin PDF** (`/api/admin/results/pdf`, `/api/admin/best-life-harbor/pdf`): variant config → config-driven answer rendering + report + conversation summary (if exists) → admin template → PDF. Internal, so it keeps the previous design.

---

## Config-Driven Quiz Engine

### VariantConfig — the single source of truth

Everything derives from one object per variant:

```
VariantConfig
├── slug, name, description          Identity + SEO
├── questions: QuestionConfig[]      Ordered wizard steps
├── nameField                        Name collection config
├── headline, subtitle               Page metadata
├── resultBanner, ctaText, ctaUrl    Result display
├── promptOverlay                    LLM condition-specific guidance
├── estimatedTime?                   Shown on intro screen (e.g., "About 10 minutes").
│                                    Used by prism-assessment; omit on shorter variants.
├── bookingTransition?               1-2 sentence bridge rendered between the assessment
│                                    and the booking CTA. Used by prism-assessment.
└── hidden?                          Omits variant from /quiz card grid and admin variant
                                     filters; direct URL still works. Used by prism-assessment.
```

### QuestionConfig — 6 types

| Type | UI Component | Initial State | Validation |
|------|-------------|--------------|------------|
| `slider` | Range slider + value display | `default` value | Always valid |
| `yes_no` | 2-button toggle (+ optional 3rd "Unsure" via `allowUnsure`, + optional follow-up multi-select) | `null` or `{ answer: null, followUp: [] }` | Answer selected (`!== null`) |
| `multi_select` | Pill buttons | `[]` | At least 1 (unless `required: false`) |
| `single_select` | Radio-style buttons | `null` | Option selected |
| `free_text` | Textarea | `""` | Non-empty (unless `required: false`) |
| `yes_no_with_text` | Toggle (Yes/No, + optional Unsure) + conditional textarea | `{ answer: null, text: "" }` | Answer selected (`!== null`); text always optional |

**Cross-cutting optional fields** (available on every type):

- **`hideWhen?: { questionId, is, setAnswerTo }`** — declarative conditional skip. When the upstream question's answer matches `is` (string or string[]), the wizard skips this question and auto-fills its answer with `setAnswerTo`. Cascades naturally through the answer graph. Schema-, prompt-, and admin-compatible (auto-filled values render normally everywhere). Used in prism-assessment to hide the wake-up cascade (Q3-Q5) when the user reports they don't wake up, and to hide Q11 when Q10 is N/A.

- **`allowUnsure?: boolean`** *(yes_no and yes_no_with_text only)* — adds a third "Unsure" button between Yes and No. Answer type widens to `boolean | "unsure"`. For `yes_no_with_text`, the textarea shows on Yes OR Unsure (hidden only on No), since notes are useful when the user is uncertain. Used in prism-assessment on Q23 (mental health history), Q24 (white tongue coating), Q28 (trigger foods).

### How config flows through the system

```
VariantConfig
  ├─► schema.ts             buildSubmissionSchema()    → Zod validator
  ├─► formatAnswers.ts      formatAnswers()            → markdown for LLM prompt
  ├─► systemPrompt.ts       promptOverlay injection    → condition-specific guidance
  ├─► quiz-wizard.tsx       buildInitialAnswers()      → React state
  │                         isQuestionValid()          → step validation
  │                         generateTestData()         → dev test data
  ├─► question-step.tsx     type dispatcher            → correct UI component
  ├─► [variant]/page.tsx    generateMetadata()         → SEO tags
  ├─► quiz-result.tsx       resultBanner, ctaText      → result display
  ├─► admin/results         AnswerField by type        → config-driven admin display
  └─► adminPdfTemplate.ts   formatAnswerValue by type  → config-driven PDF
```

### Variant Registry

```typescript
// lib/quiz/variants/index.ts
getVariant(slug)         → VariantConfig | undefined
getAllVariants()          → VariantConfig[]
getAllVariantSlugs()      → string[]
```

13 variants registered: `root-cause`, `gut`, `fatigue`, `hormones-women`, `testosterone`, `sleep`, `thyroid`, `brain-fog`, `weight`, `skin`, `anxiety`, `allergies`, `prism-assessment`.

`prism-assessment` is structurally a registered variant (so it gets the same routing, SEO, prompt, tools, caching, and wizard engine as the others) but is treated as a separate pillar at the storage and admin layers. Its 38 questions include the engine's full feature set: contextual Likert options (per-question phrasing instead of generic "bothersome"), 4 `hideWhen` cascades for skip-and-fill flow, 3 `allowUnsure` opt-ins, 4 `yes_no_with_text` questions for yes/no-plus-elaboration prompts.

---

## Directory Structure

```
app/
├── layout.tsx                          Root layout (fonts, theme, metadata)
├── globals.css                         Global styles + CSS custom properties
├── error.tsx                           Error boundary
├── quiz/
│   ├── page.tsx                        Landing page (card grid + standalone chat link)
│   └── [variant]/
│       ├── page.tsx                    Server component (metadata + static params)
│       ├── opengraph-image.tsx         Dynamic OG image (edge, 1200x630)
│       └── twitter-image.tsx           Re-exports OG image for Twitter
├── explore/
│   └── [quizId]/
│       ├── page.tsx                    Post-quiz agent server component
│       └── agent-page.tsx              Post-quiz agent client component
├── chat/
│   ├── layout.tsx                      Standalone chat layout
│   ├── page.tsx                        Redirect to latest thread
│   └── [threadId]/
│       ├── page.tsx                    Thread server component
│       └── chat-page.tsx               Thread client component (chat + sidebar)
├── assessment/
│   ├── page.tsx                        Server component (metadata)
│   └── error.tsx                       Error boundary
├── admin/
│   ├── results/
│   │   └── page.tsx                    Quiz admin dashboard (Quiz Results | Conversations tabs)
│   ├── assessments/
│   │   └── page.tsx                    Assessment admin dashboard (submissions + engagement)
│   └── best-life-harbor/
│       └── page.tsx                    Dedicated prism-assessment admin (no chat tab, no variant filter)
└── api/
    ├── quiz/
    │   ├── route.ts                    Submission + LLM generation (with tools)
    │   ├── tools.ts                    The quiz's search and read tools (shared implementation, own descriptions)
    │   ├── systemPrompt.ts             System/user message builder
    │   ├── result/route.ts             Result retrieval
    │   ├── engagement/route.ts         Engagement tracking endpoint
    │   └── pdf/
    │       ├── route.ts                User PDF generation
    │       └── lib/quizTemplateBuilder.ts
    ├── assessment/
    │   ├── types.ts                    Shared IntakeStep type
    │   ├── generate/
    │   │   ├── route.ts                Assessment generation (Sonnet 5.5, single-turn, no tools, cached)
    │   │   └── prompt.ts               Assessment prompt + 3 knowledge file loader
    │   └── engagement/
    │       └── route.ts                Assessment engagement tracking endpoint
    ├── bestlife/                       Parallel routes for prism-assessment (variant-naive endpoints)
    │   ├── result/route.ts             Result fetch from bestlife-results storage
    │   ├── pdf/route.ts                User-facing PDF (reuses shared template builder)
    │   └── engagement/route.ts         Engagement tracking → bestlife-engagement
    ├── chat/
    │   └── engagement/route.ts         Standalone chat tracking endpoint
    ├── agent/
    │   ├── route.ts                    Streaming agent (Sonnet 5.5, dual-mode, caching, logging)
    │   ├── systemPrompt.ts             Shared sections + dual prompt builders
    │   ├── tools/
    │   │   ├── index.ts                Exports agentTools
    │   │   ├── searchTool.ts           Exa semantic search
    │   │   ├── readTool.ts             Exa focused highlights
    │   │   ├── exaSearch/              The one Exa client + rate limiter
    │   │   └── depthTool/              Full text → Haiku 5.5 extraction
    │   └── lib/
    │       ├── cacheManager.ts         Three-tier prompt caching
    │       ├── usageLog.ts             Cache split and cost of each generation
    │       ├── toolFailure.ts          Loud logging for failed evidence tools
    │       ├── rateLimit.ts            IP-based rate limiting
    │       ├── inputValidation.ts      Message validation
    │       ├── llmRetry.ts             Exponential backoff
    │       └── retryConfig.ts          Retry config
    └── admin/
        ├── results/
        │   ├── route.ts                Admin quiz results listing (+ engagement join)
        │   ├── summary/route.ts        AI quiz conversation summary (Sonnet 5.5)
        │   └── pdf/
        │       ├── route.ts            Admin PDF export
        │       └── lib/adminPdfTemplate.ts
        ├── assessments/
        │   └── route.ts                Admin assessment listing (+ engagement join)
        ├── best-life-harbor/             Dedicated admin endpoints for prism-assessment
        │   ├── route.ts                Listing (+ engagement join from bestlife storage)
        │   ├── summary/route.ts        AI summary (parity with /admin/results — used if chat is added later)
        │   └── pdf/route.ts            Admin PDF export (reuses shared adminPdfTemplate)
        └── chats/
            ├── route.ts                Admin standalone chat sessions listing
            └── summary/route.ts        AI standalone chat summary (Sonnet 5.5)

components/
├── quiz/
│   ├── quiz-client.tsx                 "use client" boundary wrapper
│   ├── quiz-wizard.tsx                 Core wizard engine
│   ├── quiz-loading.tsx                Wait screen (stages + usual wait time)
│   ├── quiz-result.tsx                 Result display + PDF download + action CTAs
│   ├── quiz-theme.ts                   Answer option, field and button styles
│   ├── question-step.tsx               Question type dispatcher
│   └── questions/
│       ├── slider-question.tsx
│       ├── yes-no-question.tsx                    (supports allowUnsure 3-button mode)
│       ├── multi-select-question.tsx
│       ├── single-select-question.tsx
│       ├── free-text-question.tsx
│       └── yes-no-with-text-question.tsx          (toggle + conditional textarea on Yes/Unsure)
├── ui/                                 Radix UI primitives + shadcn
│   ├── button.tsx
│   ├── textarea.tsx
│   ├── slider.tsx
│   ├── toggle.tsx
│   ├── toggle-group.tsx
│   ├── dropdown-menu.tsx
│   ├── mode-toggle.tsx
│   └── theme-provider.tsx
├── ai-elements/
│   ├── response.tsx                    Markdown renderer (Streamdown)
│   └── loader.tsx                      Loading spinner
├── assessment/
│   ├── assessment-client.tsx           "use client" orchestrator (phase switch + layout)
│   ├── use-assessment-wizard.ts        Core hook (useReducer state machine, 5 static questions)
│   ├── intro-screen.tsx                Framing screen + Get Started button
│   ├── assessment-step.tsx             Chips + free text question UI
│   ├── step-transition.tsx             CSS transition wrapper (react-transition-group)
│   ├── assessment-loading.tsx          Wait screen
│   └── assessment-result.tsx           2-paragraph report + single purchase CTA (UTM-tagged)
├── chat/
│   ├── chat-thread.tsx                 Conversation shared by both chats
│   ├── composer.tsx                    Message box with send and stop
│   ├── chat-header.tsx                 Top bar of both chats
│   ├── chat-sidebar.tsx                Standalone chat's conversation list
│   └── booking-link.tsx                Header booking link
├── admin/
│   ├── admin-ui.tsx                    Admin frame, sign-in, search, tabs, list styling
│   └── submission.tsx                  A quiz submission: row, answers, engagement, transcript
├── site-header.tsx                     Header shared by every page outside the chat
├── source-list.tsx                     Numbered list of cited studies
├── status-screen.tsx                   Error and not-found screens
├── wizard-shell.tsx                    Frame for every question flow
└── generating-screen.tsx               Wait screen for both generation flows

hooks/
├── use-agent-persistence.ts            Post-quiz IndexedDB + server persistence
└── use-chat-persistence.ts             Standalone chat IndexedDB + server persistence

lib/
├── quiz/
│   ├── types.ts                        Core type definitions
│   ├── slugAliases.ts                  Slug rename history (leaf module — no imports,
│   │                                   shared by the registry and client storage)
│   ├── schema.ts                       Dynamic Zod schema builder
│   ├── formatAnswers.ts                Answer formatter for prompts
│   └── variants/
│       ├── index.ts                    Registry (13 variants)
│       ├── prism-assessment.ts           38-question deep intake (uses hideWhen, allowUnsure,
│       │                               yes_no_with_text, contextual Likert options)
│       └── [12 standard variant configs]
├── agent/
│   └── thread-store.ts                 Post-quiz Dexie IndexedDB (keyed by quizId)
├── chat/
│   └── thread-store.ts                 Standalone Dexie IndexedDB (threads + messages)
├── pdf/
│   ├── generatePdf.ts                  Puppeteer PDF generation
│   ├── markdownToHtml.ts              Remark/rehype pipeline
│   ├── pdfStyles.ts                    PDF CSS
│   └── prism_transparent.png           Logo asset
├── assessment/
│   └── formatIntake.ts                Intake steps → markdown for assessment prompt
├── assessmentStorage.ts               Assessment localStorage persistence (versioned)
├── knowledge/                          9 knowledge files
│   ├── knowledge.md                    Bioenergetic health model
│   ├── questionaire.md                 Symptom interpretation guide
│   ├── diet_lifestyle_standardized.md  Diet/lifestyle framework
│   ├── metabolism_deep_dive.md         Energy metabolism reasoning framework
│   ├── gut_deep_dive.md               Gut health reasoning framework
│   ├── evidence_hierarchy.md           Evidence framework
│   ├── takehome.md                     Physiological markers
│   ├── prism_process.md               Prism's process
│   └── intake_intelligence.md         Distilled symptom probing guide for intake agent
├── tracking.ts                         Fire-and-forget tracking (quiz + standalone chat)
├── message-utils.ts                    Text extraction + citation parsing
├── quizStorage.ts                      Variant-scoped localStorage
├── utmStorage.ts                       UTM parameter capture
└── utils.ts                            cn() helper

server/
├── quizSubmissions.ts                  Quiz submission storage (Redis + filesystem)
├── quizResults.ts                      Quiz result storage (Redis + filesystem)
├── quizEngagement.ts                   Quiz engagement storage (Redis + filesystem)
├── bestLifeSubmissions.ts              Partner assessment submission storage (bestlife-* keys, same Redis)
├── bestLifeResults.ts                  Partner assessment result storage (bestlife-* keys)
├── bestLifeEngagement.ts               Partner assessment engagement storage (bestlife-* keys)
├── assessmentResults.ts                Assessment storage — name, steps, report (separate Redis DB + filesystem)
├── assessmentEngagement.ts             Assessment engagement — booking clicks (separate Redis DB + filesystem)
└── chatSessions.ts                     Standalone chat storage (Redis + filesystem)
```
