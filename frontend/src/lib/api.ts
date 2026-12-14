export function getBaseURL(): string {
  if (typeof window === 'undefined') return 'http://localhost:3001'
  const host = window.location.hostname
  return `http://