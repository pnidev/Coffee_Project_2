---
description: Mandatory anti-AI-slop frontend design rules for CoffeeTime. Always active when creating or editing any UI component, page, or stylesheet.
---

# CoffeeTime UI & Anti-Slop Rules

Every time you create, modify, or review any UI file (`src/app/**/*.tsx`, `src/components/**/*.tsx`, `src/features/**/*.tsx`, `src/app/globals.css`), you **MUST** follow `.agents/skills/frontend-design/SKILL.md` (Anthropic Frontend Design) and `.agents/skills/antislop-ui/SKILL.md` (Anti-Slop UI), plus the strict project guardrails below.

## 1. Mandatory Pre-Edit Check
- Before building a new page, modal, or redesigning an existing screen, read `.agents/skills/frontend-design/SKILL.md` and plan the visual hierarchy against CoffeeTime's real business requirements (`nghiep_vu.pdf`, `uxui.pdf`).
- Never invent non-functional chrome, decorative widgets, placeholder staff profiles, notification bells, fake settings, or metrics outside CoffeeTime's scope.

## 2. Hard Anti-AI-Slop Prohibitions
Never ship these generic AI-template tells unless the user explicitly asks for them:
- **No decorative icon boxes on every KPI/stat card** (avoid repeating colored rounded-square icon containers across every metric card).
- **No ALL-CAPS tracked-out eyebrow labels** above headings or cards.
- **No fake dashed filler boxes** or redundant helper paragraphs repeating what the title already says.
- **No gradient washes, neon glows, or heavy shadows** used as decoration.
- **No scattered entrance animations** (do NOT put fade-and-slide-up animations on every card/section; use `motion` / Motion Primitives only for purposeful user-triggered feedback or a single focal transition, and respect `prefers-reduced-motion`).
- **No heavy bordered icon-pills in dense tables** when a clean subtle dot/tag communicates state more calmly.
- **No decorative numbering (`01 / 02 / 03`)** unless the content is genuinely a step-by-step sequence.

## 3. CoffeeTime Design System Discipline
- Preserve CoffeeTime's exact brand palette: Forest Green `#315C48` (Primary), Green Dark `#274A39`, Green Light `#E9F0EA`, Warm Cream `#F7F7F4`, White `#FFFFFF`, Dark Charcoal `#252B28`, Neutral Gray `#626B66`, Border `#E5E8E5`, Accent Warm Gold `#D99A42` (sparingly).
- Keep status colors distinct from brand color and **always pair color with text** (never color alone).
- Use `tabular-nums` on all timers, mica codes, dates, and VND currency figures.
- Maintain one clear primary action per screen/modal; keep destructive actions (`Hủy phiên`) visually distinct from neutral actions (`Checkout`).

## 4. Copywriting & Restraint
- Write short, plain, user-centered Vietnamese in sentence case — active verbs on CTAs (`Xác nhận checkout`, `Xuất Excel`), consistent labels from button to toast.
- Before finishing any UI change, self-critique and remove at least one unnecessary border, label, or decorative element that does not serve an actual user task.
