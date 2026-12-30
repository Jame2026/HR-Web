import { useEffect, useState } from 'react'
import { useBranchScope } from '@/context/BranchContext'
import { api } from '@/shared/lib/apiClient'

type Change = Readonly<{ value: number; previous: number }>

export type CoreHrSummary = Readonly<{
  active: Change
  hires: Change
  exits: Change
  openRoles: number
  renewals: number
  awaitingReview: number
  payroll: { status: string; period: string } | null
  coursesDue: number
  teams: { name: string; count: number }[]
  turnover: { month: string; rate: number }[]
}>

export function useCoreHrSummary() {
  const { targetBranch, selectedBranchId, visibleBranches } = useBranchScope()
  const branch = visibleBranches.find(row => row.id === targetBranch && row.id === selectedBranchId)?.id
  const [attempt, setAttempt] = useState(0)
  const key = `${branch}:${attempt}`
  const [result, setResult] = useState<{ key: string; data?: CoreHrSummary }>()

  useEffect(() => {
    if (!branch) return
    const controller = new AbortController()
    const timer = window.setTimeout(() => controller.abort(), 20000)
    let current = true
    async function load() {
      try {
        const url = `/dashboard/core-hr?branchId=${encodeURIComponent(branch!)}`
        const data = await api.get<CoreHrSummary>(url, { signal: controller.signal })
        if (current) setResult({ key, data })
      } catch {
        if (current) setResult({ key })
      } finally {
        window.clearTimeout(timer)
      }
    }
    // apiClient shares in-flight GETs, so a mount that is torn down at once must not start one and abort it.
    queueMicrotask(() => { if (current) void load() })
    return () => {
      current = false
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [branch, key])

  // A result from another branch or attempt is never shown.
  const fresh = result?.key === key ? result : undefined
  return {
    data: fresh?.data,
    hasBranch: !!branch,
    loading: !!branch && !fresh,
    failed: !!fresh && !fresh.data,
    refresh: () => setAttempt(value => value + 1),
  }
}
