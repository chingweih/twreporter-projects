export function parse<T>(
  value: unknown,
  parser: (value: string) => T,
  fallback: T,
): T {
  try {
    return typeof value === 'string' ? parser(value) : fallback
  } catch {
    return fallback
  }
}
