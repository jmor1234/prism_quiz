# Prism Design System

The colors, type and component rules the public pages follow. The source of truth is `app/globals.css` and `components/quiz/quiz-theme.ts`; this file explains them.

## Brand colors

| Token | Light | Dark | Use |
|---|---|---|---|
| `--quiz-gold` | `#C9A36A` | `#C9A36A` | Primary buttons, selected answers, progress, citation underlines, focus rings |
| `--quiz-gold-dark` | `#B8935D` | `#DAB87A` | Hover on gold surfaces |
| `--gold-ink` | `#7F622F` | `#D9B77C` | Gold used as text or icon color. Plain gold is too light to read on the light background. |
| `--quiz-cream` | `#EEDEC5` | `#3A3530` | Ambient fills |
| `--quiz-text-on-gold` | `#3D3225` | `#1a1815` | Text on a gold surface |

The gold is the same in both themes. Tailwind exposes these as `bg-gold`, `text-gold-ink`, `border-gold` and `bg-cream`.

## Neutrals

Every gray leans toward the gold, so borders, surfaces and text sit together.

| Token | Light | Dark |
|---|---|---|
| `--background` | `#FAF7F2` | `#1D1C1A` |
| `--card` | `#FFFFFF` | `#262522` |
| `--sidebar` | `#F3EDE4` | `#171614` |
| `--foreground` | `#211D18` | `#F4F0E9` |
| `--muted` | `#F1EBE2` | `#2E2C29` |
| `--muted-foreground` | `#6E655B` | `#ABA398` |
| `--border` | brown at 14% | warm white at 11% |
| `--input` | brown at 20% | warm white at 16% |

Borders are semi-transparent so they hold up on any surface.

The page background (`.quiz-background`) adds a faint gold glow at the top center.

## Type

| Role | Font |
|---|---|
| Body and UI | Geist Sans |
| Headings, questions, report headings | Libre Baskerville (`--font-display`) |
| Diagrams and code | Geist Mono |

The font variables are set on `<html>`. Tailwind resolves `--font-sans` there, so setting them on `<body>` leaves the page on the system font.

Report text is 17px with 1.75 line height, in a column of about 44rem.

## Components

Defined once in `components/quiz/quiz-theme.ts`:

- **Answer option** (`chipClass`): a pill. Unselected is an outlined card color; selected is filled gold.
- **Text field** (`fieldClass`): 16px text so iOS does not zoom on focus, gold border on focus.
- **Primary button** (`primaryButtonClass`): a gold pill, 48px tall. When disabled it stays visible as a muted shape.
- **Secondary button** (`secondaryButtonClass`): an outlined pill, gold border on hover.
- **Ghost button** (`ghostButtonClass`): text only, for Back and other actions that should not compete with the primary one.
- **Focus** (`focusRing`): a 2px gold ring on keyboard focus.

## Citations

A citation is body-colored text at body weight with a 1.5px gold underline. Hover turns the text `--gold-ink`. Result pages repeat every citation in a numbered list under the report, and each chat answer has the same list behind an "N sources" pill (`components/source-list.tsx`).

## Chat

The chat separates its parts by tone and space, with no dividing lines.

- **Sidebar:** the `--sidebar` surface, one step off the page. Rows are 36px with an 8px radius; the open conversation is a soft fill.
- **Header:** no rule under it. Messages fade out beneath it and above the composer.
- **Column:** messages and the composer share one 672px column, so the answer text, the visitor's bubble and the composer line up on both edges.
- **Messages:** the visitor's message is a rounded bubble on the right in `--secondary`, at most 85% of the column. Answers are plain text on the page with 1.7 line height.
- **Composer:** one rounded box with the send button inside it. It grows with the text. Gold border on focus; the send button is gold only when there is something to send, and becomes a stop button while a reply is arriving.

## Motion

- Step changes and the progress line are CSS transitions on `transform` and `opacity`.
- Nothing animates `width` or `height`, and nothing uses `transition: all`.
- Everything respects `prefers-reduced-motion`.
- No `backdrop-blur` anywhere: it forces a blur recompute every frame and has crashed Chrome on weaker GPUs. See `docs/animation-gpu-pitfalls.md`.

## Surfaces and separation

Parts of a page are separated by tone and space, not by lines.

- The header has no background or rule and scrolls with the page. The wordmark is at the left edge of the screen on every page.
- A question flow's Back and Next are pinned to the bottom with no bar; a long step fades out behind them. The chat's composer works the same way.
- Cards (quiz list, report, admin list) are the `--card` color with a soft shadow in light mode and no border. Rows inside one card are separated by hairlines.
- Corners: 16px on cards, 24px on the report and booking blocks, full pills on buttons, answer options and inputs that hold one line.
- Everything pads for the phone's safe-area insets.
