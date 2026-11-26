import { mkdir, rm, writeFile } from 'node:fs/promises'
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path'
import { IdempotencyStrategy, Storage } from '@google-cloud/storage'
import { env } from '../env'

export const storageBucket = env.STORAGE_BUCKET
  ? new Storage({
      retryOptions: { idempotencyStrategy: IdempotencyStrategy.RetryAlways },
    }).bucket(env.STORAGE_BUCKET)
  : undefined

export const storageMaxAgeSeconds = 60
export const draftCacheControl = `private, max-age=${storageMaxAgeSeconds}`

export const storagePath = (name: string) => {
  const root = resolve(env.STORAGE_PATH)
  const path = resolve(root, name)
  const fromRoot = relative(root, path)
  if (
    !fromRoot ||
    isAbsolute(fromRoot) ||
    fromRoot === '..' ||
    fromRoot.startsWith(`..${sep}`)
  ) {
    throw new Error('Invalid storage path')
  }
  return path
}

export const writeStorageFile = async (
  name: string,
  contents: string | Buffer,
  cacheControl = `public, max-age=${storageMaxAgeSeconds}`,
) => {
  if (storageBucket) {
    await storageBucket
      .file(name)
      .save(contents, { resumable: false, metadata: { cacheControl } })
    return
  }
  const path = storagePath(name)
  await mkdir(dirname(path), { recursive: true })
  await writeFile(path, contents)
}

export const removeStorageDirectory = async (directory: string) => {
  if (storageBucket) {
    await storageBucket.deleteFiles({ prefix: `${directory}/` })
    return
  }
  await rm(storagePath(directory), { recursive: true, force: true })
}
