import { describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import ToastProvider from '../components/ToastProvider'
import History from '../pages/History'

vi.mock('../services/history', () => ({
  getHistory: vi.fn().mockResolvedValue({
    items: [
      {
        id: 'rec-1',
        endpoint_used: '/api/v1/generate',
        language: 'python',
        task_type: 'boilerplate',
        user_input: 'write a function',
        model_routed_to: 'llama-3.3-70b-versatile',
        response_payload: { code: 'print(1)' },
        created_at: '2026-08-01T10:00:00Z',
      },
    ],
    total: 1,
  }),
  deleteHistoryItem: vi.fn().mockResolvedValue(undefined),
}))

describe('History page', () => {
  it('renders history records', async () => {
    render(
      <MemoryRouter>
        <ToastProvider>
          <History />
        </ToastProvider>
      </MemoryRouter>,
    )

    expect(
      screen.getByRole('heading', { name: /Request History/i }),
    ).toBeInTheDocument()
    await waitFor(() =>
      expect(screen.getByText(/write a function/i)).toBeInTheDocument(),
    )
    expect(screen.getByText(/1 record/i)).toBeInTheDocument()
  })
})
