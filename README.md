# Prism Quiz

Free health assessments for [Prism Health](https://prism.miami). A visitor answers a short set of questions, an agent searches the research literature and writes a cited assessment of the patterns in their answers, and they can keep going in a chat with an agent that already knows what they said.

Live at [prism-quiz.vercel.app/quiz](https://prism-quiz.vercel.app/quiz).

Prism uses this as the top of its funnel: the assessment is the free sample, and every result ends with a button to book a call.

Designed and built by [Justin Morin](https://github.com/jmor1234).

| | |
|---|---|
| ![The list of assessments](docs/screenshots/landing.png) | ![A quiz question](docs/screenshots/question.png) |
| ![A cited assessment](docs/screenshots/result.png) | ![The chat](docs/screenshots/chat.png) |

The underlined phrases in an assessment and in the chat are citations: each links to the study the sentence came from.

## What's in it

| Surface | Route | What happens |
|---|---|---|
| Condition quizzes (12) | `/quiz/{variant}` | 10 to 12 questions, then a cited assessment. Ends with a booking button, a PDF, and a link into chat. |
| Partner assessment | `/quiz/prism-assessment` | 38 questions with skip logic, name and email required. For partners' audiences, reached by a tagged link. Stored separately. |
| Cold-traffic assessment | `/assessment` | 5 questions and a two-paragraph result written for people arriving from ads. One model call, no search. |
| Chat | `/explore/{quizId}`, `/chat` | A streaming agent with the same search tools. The first continues from a quiz result. The second starts cold and keeps multiple threads. |
| Admin | `/admin/*` | Password-protected lists of submissions with their answers, assessments, engagement events and chat transcripts, in three sections: condition quizzes, cold assessments and the partner assessment. |

## How an assessment is produced

1. The quiz page renders from a config object, one per quiz (`lib/quiz/variants/`).
2. On submit, `POST /api/quiz` validates the answers against a Zod schema built from that config and saves the submission.
3. Claude Sonnet 5.5 gets a system prompt holding Prism's knowledge files and instructions, and a user message holding the answers. It has two tools, `search` and `read`, and up to 10 steps.
4. It searches before it writes. A typical run makes 3 or 4 searches and takes about 20 seconds.
5. The result is saved and rendered. Citations are inline links, and the page lists them again under the assessment.

The prompt forbids citing anything the tools did not return, so when search fails the assessment comes back without citations and not with invented ones. `app/api/agent/lib/toolFailure.ts` logs those failures loudly, because a run with a dead Exa key otherwise looks the same as a healthy one.

## Exa

All retrieval goes through [Exa](https://exa.ai), in one client: `app/api/agent/tools/exaSearch/exaClient.ts`.

| Tool | Exa call | Returns to the model |
|---|---|---|
| `search` | `search`, type `lite`, category `publication`, 3 results | Title, URL, author, date and up to 1,250 characters of highlights per result |
| `read` | `getContents` on one URL with a query | Highlights from that page chosen for the query, up to 10,000 characters |
| `extract_findings` (chat only) | `getContents` for full text, up to 400,000 characters | Claude Haiku 5.5 reads the text and returns findings, each paired with a quote |

The tools are three levels of depth on the same index. Highlights keep the main model's context small: a search costs it about 1,150 tokens. Full text never reaches the main model. Haiku reads it and passes back only the findings.

The quiz and the chat build their tools from the same code and differ only in the tool descriptions, which is what tells each model when to use them.

### Why `lite`

Measured in December 2026 on 10 queries these agents wrote, with the settings above:

| | `auto` | `lite` |
|---|---|---|
| Same result as the other type | | 26 of 30 |
| Median search time | 969 ms | 342 ms |
| Cost per search | $0.007 | $0.004 |
| Average highlight length | 1,243 chars | 1,241 chars |

A person is waiting on these searches, so the faster type wins. `lite` rejects the `includeText` and `excludeText` filters, which Exa has deprecated, so the tools no longer offer them.

## Prompt caching

The system prompt is large (about 33,000 tokens for the quiz and 42,000 for the chat, mostly knowledge files) and each run makes several model calls. `app/api/agent/lib/cacheManager.ts` places three cache breakpoints: after the tool definitions, after the stable part of the system prompt, and at the end of the message history, moved forward on every step.

Per-visitor content (quiz answers, the date) sits after the cached part, so it never invalidates it.

From local runs in December 2026, as logged by `app/api/agent/lib/usageLog.ts`:

| Request | Input read from cache | Cost |
|---|---|---|
| Quiz assessment | 83 to 85% | about $0.03 |
| First chat message in a conversation | about 48% | about $0.12 |
| Later chat messages | 95 to 97% | about $0.02 |

The first chat message is expensive because the cache lasts five minutes: with no chat traffic in that window, the prompt is written to cache again.

## Config-driven quizzes

One `VariantConfig` object defines a quiz: its questions, copy, booking link and any condition-specific prompt guidance. The Zod schema, the wizard, the prompt formatting, the page metadata, the admin view and the admin PDF all derive from it. Adding a quiz is adding one file.

Questions are a discriminated union of six types (slider, yes/no, multi-select, single-select, free text, yes/no with notes). Two options work on any type: `hideWhen` skips a question based on an earlier answer and fills in a value for it, and `allowUnsure` adds a third choice to yes/no questions. The 38-question partner assessment runs on the same engine as the 11-question quizzes.

## Interface

The public pages, the chat and the admin share one small design system, written up in `PRISM_DESIGN_SYSTEM.md`: warm neutrals around a single gold, one pill shape for buttons and answer options, and parts of a page separated by tone and space instead of lines. Step changes are CSS transitions; there is no animation library.

## Storage

Upstash Redis in production. Without Redis credentials the same code writes JSON files under `storage/`, which is how it runs locally.

| Keys | Used by |
|---|---|
| `quiz-*` | The 12 condition quizzes and the chats |
| `bestlife-*` | The partner assessment, same Redis database |
| `assessment-*` | The cold-traffic assessment, in a second Redis database |

The partner assessment's internal names say `bestlife` because it was first built for one partner. The public slug was renamed twice as it became general (`best-life-care`, `best-life-harbor`, `prism-assessment`). The Redis keys and internal routes were left alone because they hold live data. Old slugs still resolve through `lib/quiz/slugAliases.ts`. `docs/architecture.md` has the rules for working with those names.

## Running locally

```bash
npm install
npm run dev
```

`.env.local` needs:

| Variable | Purpose |
|---|---|
| `ANTHROPIC_API_KEY` | Model calls |
| `EXA_API_KEY` | Search and page contents |
| `PRISM_BOOKING_LINK` | The link the chat gives out and the cold assessment's button |
| `ADMIN_PASSWORD` | Admin pages, at `/admin/results`. Sent in a request header and checked by `server/adminAuth.ts` |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Optional. Without them, data goes to `storage/` |
| `UPSTASH_ASSESSMENT_REDIS_REST_URL`, `UPSTASH_ASSESSMENT_REDIS_REST_TOKEN` | Optional, for the cold assessment |

In development each quiz has a Fill Test button that answers every question.

To try a prompt change against a saved submission without saving anything:

```bash
npx tsx --env-file=.env.local scripts/try-quiz-prompt.ts <submissionId>
```

## Stack

Next.js 15 (App Router), React 19, TypeScript, Tailwind 4, AI SDK 6 with Claude Sonnet 5.5 and Haiku 5.5, `exa-js`, Upstash Redis, Puppeteer for PDFs, Dexie for chat history in the browser.

## Layout

```
app/
  quiz/, assessment/, explore/, chat/   Public pages
  admin/                                Dashboards
  api/quiz/                             Quiz generation, result, PDF, engagement
  api/agent/                            Chat route, prompts, tools, caching, rate limiting
  api/assessment/                       Cold-traffic generation
components/
  site-header.tsx, wizard-shell.tsx     Shared page frame
  quiz/, assessment/, chat/             Question flow, results, conversation
  admin/                                Admin frame and submission view
lib/
  quiz/                                 Config types, schema builder, the 13 variants
  knowledge/                            Prism's framework files, loaded into the prompts
  pdf/                                  PDF rendering
server/                                 Storage (Redis or files), admin password check
docs/architecture.md                    Full reference
PRISM_DESIGN_SYSTEM.md                  Colors, type, components
```
