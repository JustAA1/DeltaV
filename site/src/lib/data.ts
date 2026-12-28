import { use } from 'react'
import type { SeasonFile, SeasonIndex } from '../engine/scoring'
import type { PodiumFile } from '../podigami/model'

const cache = new Map<string, Promise<unknown>>()

function load<T>(path: string): Promise<T> {
  let promise = cache.get(path) as Promise<T> | undefined
  if (!promise) {
    promise = fetch(`/data/${path}`).then((res) => {
      if (!res.ok) throw new Error(`${path}: ${res.status}`)
      return res.json() as Promise<T>
    })
    // Let a retry start over instead of replaying the failure.
    promise.catch(() => cache.delete(path))
    cache.set(path, promise)
  }
  return promise
}

export const useIndex = () => use(load<SeasonIndex>('index.json'))
export const useSeason = (year: number) => use(load<SeasonFile>(`season/${year}.json`))
export const usePodiumFile = () => use(load<PodiumFile>('podiums.json'))
