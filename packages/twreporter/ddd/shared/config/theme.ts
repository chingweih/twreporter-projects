export const theme = {
  background: '#ffffff',
  backgroundHover: '#f1f1f1',
  textPrimary: '#262626',
  textSecondary: '#666666',
  textMuted: '#bbbbbb',
  textSubtle: '#cdcdcd',
  textError: '#9b051e',
} as const

export type ThemeOverrides = Partial<Record<keyof typeof theme, string>>

export function themeToStyle(tokens?: ThemeOverrides) {
  if (!tokens) return undefined
  const declarations: string[] = []
  for (const [name, value] of Object.entries(tokens)) {
    if (value === undefined) continue
    declarations.push(
      `--ddd-${name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}: ${value}`,
    )
  }
  return declarations.length ? declarations.join('; ') : undefined
}
