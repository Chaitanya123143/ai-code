import { afterEach, describe, expect, it, vi } from 'vitest'
import { analyzeCode, generateCode, getTaskTypes } from '../services/code'
import { deleteHistoryItem, getHistory } from '../services/history'
import { getStats } from '../services/stats'

vi.mock('../services/api', () => ({
  apiClient: {
    post: vi.fn(),
    get: vi.fn(),
    delete: vi.fn(),
  },
  extractErrorMessage: (error: unknown) =>
    error instanceof Error ? error.message : String(error),
}))

import { apiClient } from '../services/api'

afterEach(() => {
  vi.clearAllMocks()
})

describe('generateCode', () => {
  it('posts to /generate/ and returns the payload', async () => {
    const response = {
      code: 'print(1)',
      explanation: 'ok',
      routed_model: 'llama-3.3-70b-versatile',
      history_id: 'abc',
    }
    vi.mocked(apiClient.post).mockResolvedValue({ data: response })

    const result = await generateCode({
      prompt: 'hello',
      language: 'python',
      task_type: 'boilerplate',
    })

    expect(apiClient.post).toHaveBeenCalledWith('/generate/', {
      prompt: 'hello',
      language: 'python',
      task_type: 'boilerplate',
    })
    expect(result.routed_model).toBe('llama-3.3-70b-versatile')
  })
})

describe('analyzeCode', () => {
  it('posts to /analyze/ with include_security', async () => {
    const response = {
      static_analysis: [],
      llm_feedback: 'fine',
      ai_review_available: true,
      ai_review_error: null,
      routed_model: 'gemini-flash-latest',
      history_id: null,
    }
    vi.mocked(apiClient.post).mockResolvedValue({ data: response })

    await analyzeCode({
      code: 'print(1)',
      language: 'python',
      include_security: true,
    })

    expect(apiClient.post).toHaveBeenCalledWith('/analyze/', {
      code: 'print(1)',
      language: 'python',
      include_security: true,
    })
  })
})

describe('history services', () => {
  it('fetches history with pagination params', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({
      data: { items: [], total: 0 },
    })

    await getHistory({ limit: 10, offset: 20 })

    expect(apiClient.get).toHaveBeenCalledWith('/history/', {
      params: { limit: 10, offset: 20 },
    })
  })

  it('passes search and filter params when provided', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({
      data: { items: [], total: 0 },
    })

    await getHistory({
      limit: 10,
      offset: 0,
      q: 'sort',
      language: 'python',
      model: 'gemini-flash-latest',
      task_type: 'review',
    })

    expect(apiClient.get).toHaveBeenCalledWith('/history/', {
      params: {
        limit: 10,
        offset: 0,
        q: 'sort',
        language: 'python',
        model: 'gemini-flash-latest',
        task_type: 'review',
      },
    })
  })

  it('deletes a history record', async () => {
    vi.mocked(apiClient.delete).mockResolvedValue({ data: undefined })

    await deleteHistoryItem('xyz')

    expect(apiClient.delete).toHaveBeenCalledWith('/history/xyz')
  })
})

describe('stats service', () => {
  it('fetches aggregated statistics', async () => {
    const response = {
      total_history: 4,
      total_generations: 3,
      total_analyses: 1,
      languages: [{ key: 'python', count: 4 }],
      models: [{ key: 'llama-3.3-70b-versatile', count: 3 }],
      endpoints: [{ key: '/api/v1/generate', count: 3 }],
      recent_activity: [],
    }
    vi.mocked(apiClient.get).mockResolvedValue({ data: response })

    const result = await getStats()

    expect(apiClient.get).toHaveBeenCalledWith('/stats/')
    expect(result.total_generations).toBe(3)
  })
})

describe('task types', () => {
  it('fetches routing groups', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({
      data: { simple: ['boilerplate'], complex: ['review'] },
    })

    const result = await getTaskTypes()

    expect(result.simple).toContain('boilerplate')
  })
})
