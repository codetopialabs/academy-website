import { useEffect, useState } from 'react'
import { groups, startAges, type Group, type StartAges } from './content'

// The ages come from the academy portal, where an admin sets them (Squads, then Group ages), so the two never
// disagree. VITE_PORTAL_API is the live portal's address, set in Vercel. Without it, or when the portal can't be
// reached, the ages in content.ts are used
const portal = import.meta.env.VITE_PORTAL_API as string | undefined

const order = ['nova', 'orion', 'nyota', 'zenith', 'atlas'] as const

export type AgeGroup = Group & { min: number; max: number; ages: string }

function isStartAges(answer: unknown): answer is StartAges {
  if (typeof answer !== 'object' || answer === null) return false
  const ages = order.map((id) => (answer as Record<string, unknown>)[id])
  return ages.every((age, i) => Number.isInteger(age) && (age as number) > (i === 0 ? 0 : (ages[i - 1] as number)))
}

// asked once per visit, however many parts of the page need it
let asked: Promise<StartAges> | undefined
const askPortal = () =>
  (asked ??= fetch(`${portal}/v1/age-groups`, { credentials: 'omit', signal: AbortSignal.timeout(8000) })
    .then((response) => (response.ok ? response.json() : undefined))
    .then((answer: unknown) => (isStartAges(answer) ? answer : startAges))
    .catch(() => startAges))

const span = (min: number, max: number) => (min === max ? `${min}` : `${min} to ${max}`)

export function useAgeGroups(): { groups: AgeGroup[]; adultAge: number } {
  const [starts, setStarts] = useState(startAges)
  useEffect(() => {
    if (!portal) return
    let here = true
    void askPortal().then((ages) => here && setStarts(ages))
    return () => {
      here = false
    }
  }, [])
  return {
    adultAge: starts.atlas,
    groups: groups.map((group, i) => {
      const min = starts[group.id]
      const max = starts[order[i + 1]] - 1
      const ages = span(min, max)
      return {
        ...group,
        min,
        max,
        ages,
        meaning: { ...group.meaning, why: group.meaning.why.replace('{ages}', ages) },
      }
    }),
  }
}
