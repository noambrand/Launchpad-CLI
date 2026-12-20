// What Claude Code's renderer draws for a laid-out row, with a full
// implementation of the Unicode Bidirectional Algorithm standing in for it.

import type { Span } from '../hooks/markdown'
import { getEmbeddingLevels, getReorderSegments } from '../hooks/vendor/bidi-js/index.js'

// Claude Code's own on Windows terminals: each Text of a row reordered by the
// rules on its own, base direction from its first strong character, mirrors
// nothing; the Texts drawn side by side, left to right.
export function drawn(row: Span[]): string {
  return row.map(span => drawnText(span.text)).join('')
}

function drawnText(text: string): string {
  const chars = text.split('')
  const embedding = getEmbeddingLevels(text)
  for (const [start, end] of getReorderSegments(text, embedding)) {
    chars.splice(start, end - start + 1, ...chars.slice(start, end + 1).reverse())
  }
  return chars.join('')
}
