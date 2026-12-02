export function safeParse<T>(data: string | undefined): T | null {
  if (!data) return null

  try {
    return JSON.parse(data)
  } catch {
    return null
  }
}
