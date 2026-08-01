import { apiClient } from './api'
import type {
  AnalyzeRequest,
  AnalyzeResponse,
  GenerateRequest,
  GenerateResponse,
  TaskTypeGroup,
} from '../types'

export async function generateCode(
  request: GenerateRequest,
): Promise<GenerateResponse> {
  const { data } = await apiClient.post<GenerateResponse>('/generate/', request)
  return data
}

export async function analyzeCode(
  request: AnalyzeRequest,
): Promise<AnalyzeResponse> {
  const { data } = await apiClient.post<AnalyzeResponse>('/analyze/', request)
  return data
}

export async function getTaskTypes(): Promise<TaskTypeGroup> {
  const { data } = await apiClient.get<TaskTypeGroup>('/generate/task-types')
  return data
}
