import { describe, expect, test } from 'claude-code/testing'

import { asMode, drawingFor, hasHyperlinks, isConhost, reorderedBy } from '../hooks/target'

describe('reorderedBy', () => {
  test('Claude Code reorders on Windows and in VS Code, the terminal elsewhere', async () => {
    expect(reorderedBy('auto', { os: 'Windows_NT' })).toBe('claude')
    expect(reorderedBy('auto', { termProgram: 'vscode' })).toBe('claude')
    expect(reorderedBy('auto', { termProgram: 'Apple_Terminal' })).toBe('terminal')
    expect(reorderedBy('auto', {})).toBe('terminal')
  })

  test('a chosen mode wins over the environment', async () => {
    expect(reorderedBy('terminal', { os: 'Windows_NT' })).toBe('terminal')
    expect(reorderedBy('claude', {})).toBe('claude')
  })
})

describe('asMode', () => {
  test('reads a stored mode, auto for anything else', async () => {
    expect(asMode('claude')).toBe('claude')
    expect(asMode('terminal')).toBe('terminal')
    expect(asMode(undefined)).toBe('auto')
    expect(asMode('rtl')).toBe('auto')
  })
})

describe('hasHyperlinks', () => {
  test('Windows Terminal and JetBrains show links, conhost and VS Code do not', async () => {
    expect(hasHyperlinks({ wtSession: '3e2c973d' })).toBe(true)
    expect(hasHyperlinks({ terminalEmulator: 'JetBrains-JediTerm' })).toBe(true)
    expect(hasHyperlinks({})).toBe(false)
    expect(hasHyperlinks({ termProgram: 'vscode' })).toBe(false)
  })

  test('FORCE_HYPERLINK decides when set', async () => {
    expect(hasHyperlinks({ forceHyperlink: '1' })).toBe(true)
    expect(hasHyperlinks({ forceHyperlink: '0', wtSession: '3e2c973d' })).toBe(false)
  })
})

describe('isConhost', () => {
  test('a Windows console that names no terminal of its own is conhost', async () => {
    expect(isConhost({ os: 'Windows_NT' })).toBe(true)
    expect(isConhost({ os: 'Windows_NT', wtSession: '3e2c973d' })).toBe(false)
    expect(isConhost({ os: 'Windows_NT', termProgram: 'vscode' })).toBe(false)
    expect(isConhost({ os: 'Windows_NT', terminalEmulator: 'JetBrains-JediTerm' })).toBe(false)
    expect(isConhost({ termProgram: 'vscode' })).toBe(false)
  })
})

describe('drawingFor', () => {
  test('marks up to 2.1.347, pieces from 2.1.348, marks when the version is unknown', async () => {
    expect(drawingFor('2.1.294')).toBe('marks')
    expect(drawingFor('2.1.347')).toBe('marks')
    expect(drawingFor('2.1.348')).toBe('pieces')
    expect(drawingFor('2.1.351')).toBe('pieces')
    expect(drawingFor('2.2.0')).toBe('pieces')
    expect(drawingFor('3.0.0')).toBe('pieces')
    expect(drawingFor('2.1.350-dev')).toBe('pieces')
    expect(drawingFor(undefined)).toBe('marks')
  })
})
