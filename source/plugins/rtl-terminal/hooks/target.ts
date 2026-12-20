// Who reorders RTL rows once drawn, and so whether this plugin lays them out.
//
// Claude Code reorders RTL rows itself, by the bidi rules from strong
// characters (RLM and LRM included), in the terminals with no bidi of their
// own: Windows Terminal and conhost (its changelog, 2.1.74) and VS Code's
// terminal on every system (seen in CI). There the plugin lays rows out.
//
// Elsewhere (Linux and macOS terminals) Claude Code writes rows in logical
// order and the terminal's own engine reorders them; Claude Code drops RLM and
// LRM on the way and turns isolates into U+FFFD (seen in CI), so no standard
// direction control reaches that engine, and the plugin leaves rows to it.

export type Mode = 'auto' | 'claude' | 'terminal'

export type Environment = { os?: string; termProgram?: string }

export function asMode(value: unknown): Mode {
  return value === 'claude' || value === 'terminal' ? value : 'auto'
}

/** Who reorders rows in `environment` under `mode`. */
export function reorderedBy(mode: Mode, environment: Environment): 'claude' | 'terminal' {
  if (mode !== 'auto') return mode
  const isWindows = environment.os === 'Windows_NT'
  const isVsCode = environment.termProgram === 'vscode'
  return isWindows || isVsCode ? 'claude' : 'terminal'
}

// Whether Claude Code draws links here as clickable spans (OSC 8). Where it
// can't, its Link element prints the URL after the text, which a laid-out row
// has no room for, so the plugin writes links out itself, as Claude Code's own
// markdown does there.
//
// Claude Code's check (2.1.296), for the terminals the plugin lays out in:
// FORCE_HYPERLINK decides when set; Windows Terminal and JetBrains' terminal
// have links; conhost and VS Code's terminal don't. Its `hyperlinks` setting
// isn't readable from a plugin. Unsure counts as no: a link written out stays
// readable, while a link drawn where there are none breaks the row.

export type LinkEnvironment = {
  forceHyperlink?: string
  wtSession?: string
  termProgram?: string
  terminalEmulator?: string
}

const LINKING_PROGRAMS = ['ghostty', 'Hyper', 'kitty', 'alacritty', 'iTerm.app', 'iTerm2', 'WarpTerminal']

/** Whether Claude Code shows clickable links in `environment`. */
export function hasHyperlinks(environment: LinkEnvironment): boolean {
  const force = environment.forceHyperlink
  if (force !== undefined && force !== '') return parseInt(force, 10) !== 0
  if (environment.wtSession !== undefined) return true
  if (environment.termProgram !== undefined && LINKING_PROGRAMS.includes(environment.termProgram)) return true
  return environment.terminalEmulator === 'JetBrains-JediTerm'
}

// Whether the window is conhost, the old Windows console. It draws a
// combining mark (Arabic harakat, Hebrew niqqud) and the zero-width
// non-joiner in a cell of their own, where Claude Code counts none, and
// Claude Code places each word of a laid-out row at the column it counts: so
// there such a character pushed its word into the next one, which was drawn
// over it.
//
// Windows Terminal sets WT_SESSION, VS Code TERM_PROGRAM and JetBrains'
// terminal TERMINAL_EMULATOR; a Windows console with none of them is taken
// for conhost. Unsure counts as conhost: a mark left out costs a diacritic,
// while a mark drawn there costs letters.

export type ConsoleEnvironment = {
  os?: string
  wtSession?: string
  termProgram?: string
  terminalEmulator?: string
}

/** Whether `environment` is conhost. */
export function isConhost(environment: ConsoleEnvironment): boolean {
  return (
    environment.os === 'Windows_NT' &&
    environment.wtSession === undefined &&
    environment.termProgram === undefined &&
    environment.terminalEmulator === undefined
  )
}

// How a laid-out row reaches Claude Code's renderer. Up to 2.1.347 it honors
// RLM and LRM, so a row goes out as one Text, each run pinned between marks
// (`marks`). From 2.1.348 it draws every direction mark as text (`<U+200F>`),
// so a row goes out as Texts side by side in visual order, with no mark
// (`pieces`). A build that can't say its version is older than both.
export type Drawing = 'marks' | 'pieces'

const FIRST_WITHOUT_MARKS = [2, 1, 348]

/** How rows are drawn for Claude Code `version` (`2.1.351`). */
export function drawingFor(version: string | undefined): Drawing {
  const parts = /^(\d+)\.(\d+)\.(\d+)/.exec(version ?? '')
  if (!parts) return 'marks'
  for (let i = 0; i < 3; i++) {
    const have = Number(parts[i + 1])
    const first = FIRST_WITHOUT_MARKS[i] ?? 0
    if (have !== first) return have > first ? 'pieces' : 'marks'
  }
  return 'pieces'
}
