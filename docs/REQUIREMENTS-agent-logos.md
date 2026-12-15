# Requirements: each agent choice shows its maker's mark (Windows)

*Feature files: the agent row (`agent-opt-claude`, `agent-opt-codex`, `agent-opt-copilot`, `agent-opt-antigravity`) in
`source/folder-picker.hta` (and the generated `.html`), `THIRD-PARTY-NOTICES.md`. Test: `UT_AgentLogos.js`.*

## Business intent

Noam, 2026-12-15, after reading another multi-agent tool's page: "make the user interface more inviting, for example by
putting the logos of the agents next to the radio buttons". A person sees at a glance which agent each choice opens.
Noam chose the makers' own marks on 2026-12-15, after reading their terms (Anthropic asks for approval before its marks
are used; OpenAI: only as provided and only where it names OpenAI's service; GitHub's Copilot terms are unclear;
Google's Antigravity press page states none).

## Invariants

- AL1. Each of the four agent choices shows its maker's mark right before the agent's name, inside the choice's label,
  so a click on the mark picks that agent: Claude Code (the Claude mark, its own color), Codex (the OpenAI mark), Copilot
  (GitHub's Copilot icon), Antigravity (the Antigravity mark, one color).
- AL2. A mark is 16 pixels high, no larger than the name beside it, and keeps its shape and proportions (its own
  `viewBox`, never stretched).
- AL3. A mark is drawn in the page itself, as shapes only: no script, link, image, external file, style block, event
  handler or element that loads anything; nothing is fetched from the internet.
- AL4. A mark is hidden from screen readers (`aria-hidden="true"`, `focusable="false"`), so the name is read once.
- AL5. Nothing else in the agent row changes: each choice keeps its id, its radio's name, value and click handler, its
  name and its maker note ("(OpenAI)", "(GitHub)", "(Google)").
- AL6. The project names where each mark comes from and its licence in `THIRD-PARTY-NOTICES.md`, and states that the
  marks belong to their owners and name the agents only (no word in Launchpad says a maker endorses it).

## Money and data consequences

- A mark used against its owner's wishes could bring a request to remove it: AL1-AL2 keep each mark as its maker draws
  it, and AL6 says whose it is. Removing them is one change in one row.

## Out of scope

- Marks on profile chips, Project history rows, the website or posts.
- Asking the makers for approval (Noam decides; Anthropic's address: marketing@anthropic.com).

## Known misuse paths

- A person with one agent installed does not see the agent row at all (it shows when two or more are set up), so the
  marks show only where there is a choice to make.
