// Plain text the person wrote, as opposed to a reply's markdown: the draft in
// the prompt box and the prompt rows of the transcript. The box draws a draft
// left-aligned with brackets unmirrored, each wrapped row in its own
// direction, and its text is what gets sent, so it is left alone and
// previewed above; a prompt row is redrawn in place, the model's copy
// untouched.

import { LRM, hasRtl, mirroredAsDrawn, resolveAuto, strongOf, visualOrder, widthOf } from './bidi'
import { LATIN_LEAD, isRtlText, layoutRtl, prepareSpans, wrapSpans } from './markdown'
import type { Span } from './markdown'
import type { Drawing } from './target'

const MIRRORABLE = /[()[\]{}<>«»‹›]/

/**
 * Whether the prompt box would draw `draft` wrong at `width` cells: RTL text
 * mixed with Latin words, holding brackets, over several lines, or wrapping.
 */
export function needsPreview(draft: string, width: number): boolean {
  if (!hasRtl(draft)) return false
  if (draft.includes('\n') || MIRRORABLE.test(draft)) return true
  if (widthOf(draft) > width) return true
  return Array.from(draft).some(ch => strongOf(ch) === 'L')
}

export type PreviewRow = { isRtl: boolean; spans: Span[] }

/** The rows of plain `text` at `width` cells, each RTL row ready to draw. */
export function previewRows(text: string, width: number, drawing: Drawing = 'pieces'): PreviewRow[] {
  return text.split('\n').flatMap(line => {
    const isRtl = isRtlText(line)
    const rows = isRtl ? layoutRtl([{ text: line }], width, drawing) : wrapSpans([{ text: line }], width)
    return rows.map(spans => ({ isRtl, spans }))
  })
}

/**
 * Plain `text` rewritten for a renderer that keeps it as one Text. With
 * `marks`, each RTL line is laid out at `width` cells by hand, every row
 * pinned to the levels the Unicode Bidirectional Algorithm gives it. With
 * `pieces` no direction mark can go in (Claude Code draws them as text), and
 * the renderer wraps the text and reorders it by each line's first strong
 * letter, mirroring nothing: each RTL line gets its typed-backwards brackets
 * turned and every character the algorithm draws mirrored written mirrored.
 * Text with no RTL comes back unchanged.
 */
export function layoutPlainText(text: string, width: number, drawing: Drawing = 'pieces'): string {
  if (!hasRtl(text)) return text
  return text
    .split('\n')
    .map(line => {
      if (!isRtlText(line)) return line
      if (drawing === 'marks') {
        return layoutRtl([{ text: line }], width, 'marks')
          .map(row => row.map(span => span.text).join(''))
          .join('\n')
      }
      const prepared = prepareSpans([{ text: line }]).map(span => span.text).join('')
      return withLeadsKept(prepared) ?? mirroredAsDrawn(prepared)
    })
    .join('\n')
}

// What the renderer draws for `text`, left to right: reordered by the Unicode
// Bidirectional Algorithm from its first strong letter, nothing mirrored.
function drawnByRenderer(text: string): string {
  return visualOrder(text.split(''), resolveAuto(text).levels)
}

/**
 * `line` written so that the renderer draws punctuation that opens a Latin
 * word (`/rtl`, `--model`) on the word's left, as a reply's rows do, where on
 * its own the algorithm draws it on the far side (`rtl/`). With no mark to
 * hold it there, each such lead is written after the left-to-right run it
 * opens instead, backwards: at the right-to-left level that ends the run,
 * the algorithm draws it just left of the run, its characters reversed. The result is used only when the renderer
 * would draw it exactly as the line with the leads held by marks, brackets
 * mirrored; otherwise, or with no lead, it is undefined.
 */
function withLeadsKept(line: string): string | undefined {
  const leads: { at: number; length: number }[] = []
  for (const match of line.matchAll(LATIN_LEAD)) {
    leads.push({ at: (match.index ?? 0) + (match[1]?.length ?? 0), length: match[2]?.length ?? 0 })
  }
  if (leads.length === 0) return undefined

  // The line as it should look: each lead held by an LRM, mirrored as drawn.
  let held = ''
  const places: number[] = []
  const starts = new Set(leads.map(lead => lead.at))
  for (let i = 0; i < line.length; i++) {
    if (starts.has(i)) held += LRM
    places.push(held.length)
    held += line[i]
  }
  const { levels, mirrors } = resolveAuto(held)
  const wanted = visualOrder(held.split('').map((ch, i) => mirrors.get(i) ?? ch), levels)
    .split(LRM)
    .join('')

  // Each lead moved past the end of the run it opens.
  const moved = new Map<number, string>()
  const skipped = new Set<number>()
  for (const lead of leads) {
    const level = levels[places[lead.at] ?? 0] ?? 0
    if (level % 2 === 1) return undefined
    let end = lead.at + lead.length
    while (end < line.length && (levels[places[end] ?? 0] ?? 0) >= level) end++
    for (let i = lead.at; i < lead.at + lead.length; i++) skipped.add(i)
    // Drawn right to left there, so written backwards: `~/` as `/~`.
    const backwards = line.slice(lead.at, lead.at + lead.length).split('').reverse().join('')
    moved.set(end, (moved.get(end) ?? '') + backwards)
  }
  let written = ''
  for (let i = 0; i <= line.length; i++) {
    written += moved.get(i) ?? ''
    if (i < line.length && !skipped.has(i)) written += line[i]
  }
  const own = resolveAuto(written)
  written = written
    .split('')
    .map((ch, i) => own.mirrors.get(i) ?? ch)
    .join('')
  return drawnByRenderer(written) === wanted ? written : undefined
}
