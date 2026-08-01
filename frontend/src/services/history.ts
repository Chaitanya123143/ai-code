import { apiClient } from './api'
import type { HistoryItem, HistoryList, HistoryQuery } from '../types'

export async function getHistory(query: HistoryQuery = {}): Promise<HistoryList> {
  const { data } = await apiClient.get<HistoryList>('/history/', {
    params: {
      limit: query.limit ?? 50,
      offset: query.offset ?? 0,
      ...(query.q ? { q: query.q } : {}),
      ...(query.language ? { language: query.language } : {}),
      ...(query.model ? { model: query.model } : {}),
      ...(query.task_type ? { task_type: query.task_type } : {}),
    },
  })
  return data
}

export async function deleteHistoryItem(id: string): Promise<void> {
  await apiClient.delete(`/history/${id}`)
}

export function getHistoryItem(id: string): Promise<HistoryItem> {
  return apiClient.get(`/history/${id}`).then((res) => res.data)
}
