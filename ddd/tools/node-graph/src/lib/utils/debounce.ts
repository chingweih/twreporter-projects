export function debounce<Context, Args extends unknown[]>(
  func: (this: Context, ...args: Args) => void,
  wait: number,
) {
  let timeoutId: ReturnType<typeof setTimeout> | undefined

  return function (this: Context, ...args: Args) {
    if (timeoutId !== undefined) {
      clearTimeout(timeoutId)
    }

    timeoutId = setTimeout(() => {
      func.apply(this, args)
    }, wait)
  }
}
