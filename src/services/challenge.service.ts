import type { AdminChallengeDetail, AdminChallengeNotFound } from '@/types/challenge'
import { api } from './api'

export type ChallengeBatchType = 'daily' | 'supplement'

export async function fetchChallengeByDate(
  date: string,
  shopId?: string,
  batchType: ChallengeBatchType = 'daily',
) {
  const { data } = await api.get<AdminChallengeDetail | AdminChallengeNotFound>(
    `/admin/challenges/date/${date}`,
    { params: { ...(shopId ? { shopId } : {}), batchType } },
  )
  return data
}

export async function generateChallenge(payload: {
  date: string
  shopId?: string
  codeCount?: number
  codeLength?: number
  batchType?: ChallengeBatchType
}) {
  const { data } = await api.post<AdminChallengeDetail>(
    '/admin/challenges/generate',
    payload,
  )
  return data
}

export async function regenerateChallenge(
  challengeId: string,
  payload?: { codeCount?: number; codeLength?: number },
) {
  const { data } = await api.post<AdminChallengeDetail>(
    `/admin/challenges/${challengeId}/regenerate`,
    payload,
  )
  return data
}

export async function lockChallenge(challengeId: string) {
  const { data } = await api.post<AdminChallengeDetail>(
    `/admin/challenges/${challengeId}/lock`,
  )
  return data
}

export async function unlockChallenge(challengeId: string) {
  const { data } = await api.post<AdminChallengeDetail>(
    `/admin/challenges/${challengeId}/unlock`,
  )
  return data
}

export async function exportChallengeCodesByDate(
  date: string,
  shopId?: string,
  batchType: ChallengeBatchType = 'daily',
) {
  const { data, headers } = await api.get<Blob>(
    `/admin/challenges/date/${date}/codes/export`,
    {
      responseType: 'blob',
      params: { ...(shopId ? { shopId } : {}), batchType },
    },
  )

  const disposition = headers['content-disposition'] as string | undefined
  const filenameMatch = disposition?.match(/filename="(.+)"/)
  const filename = filenameMatch?.[1] ?? `challenge-codes-${date}.csv`

  return { blob: data, filename }
}
