import { apiClient } from './api'
import type { StatsResponse } from '../types'

export async function getStats(): Promise<StatsResponse> {
  const { data } = await apiClient.get<StatsResponse>('/stats/')
  return data
}
