import axios, { type AxiosError } from 'axios'
import type { ApiErrorBody } from '../types'

export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL ?? '/api/v1',
  timeout: 120_000,
  headers: {
    'Content-Type': 'application/json',
  },
})

export function extractErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const axiosError = error as AxiosError<ApiErrorBody>
    const body = axiosError.response?.data
    if (body?.error) return body.error
    if (body?.detail) {
      if (typeof body.detail === 'string') return body.detail
      return 'Invalid request parameters'
    }
    return axiosError.message || 'Network error'
  }
  if (error instanceof Error) return error.message
  return 'Unexpected error'
}
