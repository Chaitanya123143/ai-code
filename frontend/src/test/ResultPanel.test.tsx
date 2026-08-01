import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import ResultPanel from '../components/ResultPanel'
import type { AnalyzeResponse } from '../types'

const degradedResult: AnalyzeResponse = {
  static_analysis: [
    {
      tool: 'pylint',
      issues: [
        {
          source: 'pylint',
          severity: 'warning',
          line: 3,
          column: 0,
          message: 'Unused import os',
          symbol: 'unused-import',
        },
      ],
      issue_count: 1,
      summary: '1 issue found',
    },
  ],
  llm_feedback: 'AI Review unavailable.\n\nReason:\n429 RESOURCE_EXHAUSTED',
  ai_review_available: false,
  ai_review_error: '429 RESOURCE_EXHAUSTED: daily quota exhausted',
  routed_model: 'gemini-flash-latest',
  history_id: 'abc',
}

const fallbackResult: AnalyzeResponse = {
  static_analysis: [
    {
      tool: 'pylint',
      issues: [],
      issue_count: 0,
      summary: 'No issues found',
    },
  ],
  llm_feedback: 'Review: fell back to Groq successfully.',
  ai_review_available: true,
  ai_review_error: null,
  routed_model: 'gemini-flash-latest',
  primary_provider: 'gemini',
  fallback_provider: 'groq',
  provider_used: 'groq',
  fallback_triggered: true,
  llm_error: '429 RESOURCE_EXHAUSTED: daily quota exhausted (gemini-3.6-flash)',
  history_id: 'def',
}

describe('ResultPanel (degraded analysis)', () => {
  it('shows static analysis even when the AI review is unavailable', () => {
    render(
      <ResultPanel
        generateResult={null}
        analyzeResult={degradedResult}
        language="python"
        loading={false}
      />,
    )

    expect(screen.getByText('pylint')).toBeInTheDocument()
    expect(screen.getByText('Unused import os')).toBeInTheDocument()
    expect(screen.getByText(/AI Review unavailable/i)).toBeInTheDocument()
    expect(
      screen.getByText(/daily quota exhausted/i),
    ).toBeInTheDocument()
  })

  it('shows the fallback badge when the review was served by Groq', () => {
    render(
      <ResultPanel
        generateResult={null}
        analyzeResult={fallbackResult}
        language="python"
        loading={false}
      />,
    )

    expect(
      screen.getByText(/Reviewed using Groq \(Gemini unavailable\)/i),
    ).toBeInTheDocument()
    expect(screen.getByText('Fallback')).toBeInTheDocument()
    expect(screen.queryByText(/AI Review unavailable/i)).not.toBeInTheDocument()
    expect(screen.getByText(/fell back to Groq/i)).toBeInTheDocument()
  })

  it('shows the empty state when nothing has been run', () => {
    render(
      <ResultPanel
        generateResult={null}
        analyzeResult={null}
        language="python"
        loading={false}
      />,
    )
    expect(screen.getByText(/Results will appear here/i)).toBeInTheDocument()
  })
})
