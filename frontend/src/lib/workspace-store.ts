import type { ReRunPayload } from '../types'

let pending: ReRunPayload | null = null
const listeners = new Set<(payload: ReRunPayload) => void>()

export function setReRun(payload: ReRunPayload): void {
  pending = payload
  listeners.forEach((listener) => listener(payload))
}

export function consumeReRun(): ReRunPayload | null {
  const value = pending
  pending = null
  return value
}

export function onReRun(listener: (payload: ReRunPayload) => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
