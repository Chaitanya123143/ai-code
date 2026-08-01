export type Language = 'python' | 'javascript'

export interface GenerateRequest {
  prompt: string
  language: Language
  task_type: string
}

export interface GenerateResponse {
  code: string
  explanation: string
  routed_model: string
  history_id: string | null
}

export interface AnalyzeRequest {
  code: string
  language: Language
  include_security: boolean
}

export interface StaticIssue {
  source: string
  severity: string
  line: number | null
  column: number | null
  message: string
  symbol: string | null
}

export interface StaticAnalysis {
  tool: string
  issues: StaticIssue[]
  issue_count: number
  summary: string
}

export interface AnalyzeResponse {
  static_analysis: StaticAnalysis[]
  llm_feedback: string
  ai_review_available: boolean
  ai_review_error: string | null
  routed_model: string
  primary_provider?: string | null
  fallback_provider?: string | null
  provider_used?: string | null
  fallback_triggered?: boolean
  llm_error?: string | null
  history_id: string | null
}

export interface HistoryQuery {
  limit?: number
  offset?: number
  q?: string
  language?: string
  model?: string
  task_type?: string
}

export interface HistoryItem {
  id: string
  endpoint_used: string
  language: string
  task_type: string
  user_input: string
  model_routed_to: string
  response_payload: Record<string, unknown>
  created_at: string
}

export interface HistoryList {
  items: HistoryItem[]
  total: number
}

export interface CountItem {
  key: string
  count: number
}

export interface RecentItem {
  id: string
  endpoint_used: string
  language: string
  task_type: string
  model_routed_to: string
  created_at: string
}

export interface StatsResponse {
  total_history: number
  total_generations: number
  total_analyses: number
  languages: CountItem[]
  models: CountItem[]
  endpoints: CountItem[]
  recent_activity: RecentItem[]
}

export interface ReRunPayload {
  prompt?: string
  code?: string
  language: string
  task_type: string
  include_security?: boolean
  mode: 'generate' | 'analyze'
}

export interface TaskTypeGroup {
  simple: string[]
  complex: string[]
}

export interface ApiErrorBody {
  error?: string
  detail?: string
}
