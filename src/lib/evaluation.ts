import type { EvaluationCriterion, JobEvaluationEntry } from '../types'

export interface WeightedFitResult {
  percent: number | null
  avgScore: number | null
  ratedCount: number
  totalCount: number
}

export function computeWeightedFit(
  criteria: EvaluationCriterion[],
  evaluations?: Record<string, JobEvaluationEntry>
): WeightedFitResult {
  const totalCount = criteria.length
  if (!evaluations || totalCount === 0) {
    return { percent: null, avgScore: null, ratedCount: 0, totalCount }
  }

  let weightedSum = 0
  let maxWeightedSum = 0
  let ratedCount = 0

  for (const crit of criteria) {
    const score = evaluations[crit.id]?.score
    if (typeof score === 'number' && score >= 1 && score <= 5) {
      weightedSum += score * crit.weight
      maxWeightedSum += 5 * crit.weight
      ratedCount += 1
    }
  }

  if (ratedCount === 0 || maxWeightedSum === 0) {
    return { percent: null, avgScore: null, ratedCount: 0, totalCount }
  }

  const ratio = weightedSum / maxWeightedSum
  return {
    percent: Math.round(ratio * 100),
    avgScore: Math.round(ratio * 50) / 10,
    ratedCount,
    totalCount,
  }
}

export function formatCriteriaForCopy(criteria: EvaluationCriterion[]): string {
  const lines = ['【企業選びの評価軸（重要度）】']
  for (const crit of criteria) {
    lines.push(`・${crit.label}: ${crit.weight}/5`)
  }
  return lines.join('\n')
}
