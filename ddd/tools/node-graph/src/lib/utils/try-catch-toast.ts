import { toast } from 'svelte-sonner'

export function tryCatchToast<Args extends unknown[], Result>(
  func: (...args: Args) => Promise<Result>,
) {
  return async (...args: Args): Promise<Result | null> => {
    try {
      return await func(...args)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '發生錯誤')
      return null
    }
  }
}
