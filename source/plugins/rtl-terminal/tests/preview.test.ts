import { describe, expect, test } from 'claude-code/testing'

import { LRM, RLM } from '../hooks/bidi'
import { layoutPlainText, needsPreview, previewRows } from '../hooks/preview'

import { drawn } from './draw'

describe('needsPreview', () => {
  test('stays away from drafts the prompt box draws right', async () => {
    expect(needsPreview('fix the tests', 60)).toBe(false)
    expect(needsPreview('مرحبا كيفك', 60)).toBe(false)
  })

  test('shows for mixed words, brackets, several lines and wrapping', async () => {
    expect(needsPreview('بدي plugin جديد', 60)).toBe(true)
    expect(needsPreview('مرحبا (كيفك)', 60)).toBe(true)
    expect(needsPreview('سطر\nسطر', 60)).toBe(true)
    expect(needsPreview('كلام عربي طويل بيلف', 10)).toBe(true)
  })
})

describe('previewRows', () => {
  test('lays RTL rows out and leaves English ones alone', async () => {
    const rows = previewRows('بدي (تجربة)\nplain English', 40)
    expect(rows.map(r => [r.isRtl, r.isRtl ? drawn(r.spans) : r.spans.map(s => s.text).join('')])).toEqual([
      [true, '(ةبرجت) يدب'],
      [false, 'plain English'],
    ])
  })

  test('wraps to the width', async () => {
    expect(previewRows('كلمة كلمة كلمة كلمة', 10)).toHaveLength(2)
  })
})

describe('layoutPlainText', () => {
  test('with marks (Claude Code up to 2.1.347), wraps an RTL prompt by hand, each row opening with RLM', async () => {
    const rows = layoutPlainText('كلمة كلمة كلمة كلمة', 10, 'marks').split('\n')
    expect(rows).toEqual([`${RLM}كلمة كلمة${RLM}`, `${RLM}كلمة كلمة${RLM}`])
  })

  test('leaves an RTL prompt with nothing to mirror as typed, with no mark', async () => {
    expect(layoutPlainText('كلمة كلمة كلمة كلمة', 80)).toBe('كلمة كلمة كلمة كلمة')
  })

  test('writes brackets mirrored where the renderer draws them right to left', async () => {
    expect(layoutPlainText('شو (هاد) ok', 80)).toBe('شو )هاد( ok')
    expect(drawn([{ text: layoutPlainText('شو (هاد) ok', 80) }])).toBe('ok (داه) وش')
  })

  test('turns brackets typed backwards before laying the line out', async () => {
    // Written mirrored, these brackets would pair otherwise and move, so the
    // line keeps them as typed (turned the right way round): order right,
    // glyphs facing the other way.
    expect(layoutPlainText('وليش )hello( (some bugs( ??', 80)).toBe('وليش (hello) (some bugs) ??')
  })

  test('keeps punctuation that opens a Latin word on its left, with no mark', async () => {
    const lines: [string, string][] = [
      ['شغّل /rtl off هلق', 'قله /rtl off لّغش'],
      ['جرب --model و ~/notes كمان', 'نامك ~/notes و --model برج'],
      ['هو و /rtl off.', './rtl off و وه'],
    ]
    for (const [line, expected] of lines) {
      const written = layoutPlainText(line, 80)
      expect(written.includes(LRM) || written.includes(RLM)).toBe(false)
      expect(drawn([{ text: written }])).toBe(expected)
    }
  })

  test('leaves a prompt with no RTL alone', async () => {
    expect(layoutPlainText('fix (the) tests', 80)).toBe('fix (the) tests')
  })
})
