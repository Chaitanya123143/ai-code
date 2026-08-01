import type { Language, TaskTypeGroup } from '../types'

export const FALLBACK_TASK_TYPES: TaskTypeGroup = {
  simple: ['boilerplate', 'comments', 'documentation', 'unit-tests', 'simple'],
  complex: [
    'architecture',
    'security',
    'optimization',
    'bug-fixing',
    'review',
    'refactor',
  ],
}

export const GROQ_MODEL = 'llama-3.3-70b-versatile'
export const GEMINI_MODEL = 'gemini-flash-latest'

export interface TaskInfo {
  name: string
  provider: 'groq' | 'gemini'
  complexity: 'simple' | 'complex'
}

export function taskGroups(taskTypes: TaskTypeGroup | null): TaskTypeGroup {
  return taskTypes ?? FALLBACK_TASK_TYPES
}

export function taskInfo(taskType: string, taskTypes: TaskTypeGroup | null): TaskInfo | null {
  if (!taskType) return null
  const groups = taskGroups(taskTypes)
  if (groups.simple.includes(taskType)) {
    return { name: taskType, provider: 'groq', complexity: 'simple' }
  }
  if (groups.complex.includes(taskType)) {
    return { name: taskType, provider: 'gemini', complexity: 'complex' }
  }
  return null
}

export function displayTask(task: string): string {
  return task.replace(/-/g, ' ')
}

export function languageFile(language: Language): string {
  return language === 'python' ? 'main.py' : 'index.js'
}
