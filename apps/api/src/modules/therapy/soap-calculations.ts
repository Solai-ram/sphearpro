export type TrendDirection = 'IMPROVING' | 'STABLE' | 'DECLINING' | 'INSUFFICIENT_DATA';

export interface TaskAnalysisStep {
  step: string;
  assistLevel: 'INDEPENDENT' | 'VERBAL' | 'GESTURAL' | 'MODEL' | 'PHYSICAL';
}

export function calculateAccuracyPercent(
  trialsCorrect?: number | null,
  trialsTotal?: number | null,
): number | null {
  if (trialsTotal === undefined || trialsTotal === null || trialsTotal <= 0) return null;
  if (trialsCorrect === undefined || trialsCorrect === null) return null;
  if (trialsCorrect < 0 || trialsCorrect > trialsTotal) {
    throw new Error(`trialsCorrect (${trialsCorrect}) must be between 0 and trialsTotal (${trialsTotal})`);
  }
  return Math.round((trialsCorrect / trialsTotal) * 10000) / 100;
}

export function calculateTaskAnalysisSummary(steps: TaskAnalysisStep[] | null | undefined) {
  if (!Array.isArray(steps) || steps.length === 0) {
    return { independentCount: 0, totalCount: 0, percentIndependent: null as number | null };
  }
  const totalCount = steps.length;
  const independentCount = steps.filter((s) => s.assistLevel === 'INDEPENDENT').length;
  const percentIndependent = Math.round((independentCount / totalCount) * 10000) / 100;
  return { independentCount, totalCount, percentIndependent };
}

export function computeGoalComparisonAndTrend(params: {
  currentValue: number | null;
  baselineValue?: number | null;
  previousValues: number[]; // Ordered oldest -> newest prior to current
  targetValue?: number | null;
  targetConsecutiveSessions?: number | null;
  tolerance?: number;
}) {
  const {
    currentValue,
    baselineValue = null,
    previousValues,
    targetValue = null,
    targetConsecutiveSessions = 3,
    tolerance = 2,
  } = params;

  const previousValue =
    previousValues.length > 0 ? previousValues[previousValues.length - 1] : null;
  const changeFromPrevious =
    currentValue !== null && previousValue !== null
      ? Math.round((currentValue - previousValue) * 100) / 100
      : null;
  const changeFromBaseline =
    currentValue !== null && baselineValue !== null
      ? Math.round((currentValue - baselineValue) * 100) / 100
      : null;

  let trend: TrendDirection = 'INSUFFICIENT_DATA';
  if (currentValue !== null && previousValues.length >= 1) {
    const window = [...previousValues.slice(-2), currentValue];
    const first = window[0];
    const last = window[window.length - 1];
    const delta = last - first;
    if (delta > tolerance) trend = 'IMPROVING';
    else if (delta < -tolerance) trend = 'DECLINING';
    else trend = 'STABLE';
  }

  let consecutiveMasteryCount = 0;
  if (targetValue !== null && currentValue !== null) {
    const series = [...previousValues, currentValue];
    for (let i = series.length - 1; i >= 0; i--) {
      if (series[i] >= targetValue) consecutiveMasteryCount++;
      else break;
    }
  }

  const requiredConsecutive = targetConsecutiveSessions ?? 3;
  const masteryCriterionMet =
    targetValue !== null && consecutiveMasteryCount >= requiredConsecutive;

  return {
    previousValue,
    changeFromPrevious,
    changeFromBaseline,
    trend,
    consecutiveMasteryCount,
    masteryCriterionMet,
  };
}

export function detectAccuracyMismatch(
  reportedAccuracy?: number | null,
  calculatedAccuracy?: number | null,
  tolerance = 1.5,
): boolean {
  if (reportedAccuracy === undefined || reportedAccuracy === null) return false;
  if (calculatedAccuracy === undefined || calculatedAccuracy === null) return false;
  return Math.abs(reportedAccuracy - calculatedAccuracy) > tolerance;
}

export function calculateAttendanceSummary(
  sessions: Array<{ status: string; attendance?: { status: string } | null }>,
) {
  const totalScheduled = sessions.length;
  let attended = 0;
  let cancelled = 0;
  let noShow = 0;

  for (const s of sessions) {
    const att = s.attendance?.status;
    if (att === 'PRESENT' || att === 'LATE' || s.status === 'COMPLETED') {
      attended++;
    } else if (att === 'CANCELLED' || s.status === 'CANCELLED') {
      cancelled++;
    } else if (att === 'ABSENT' || s.status === 'NO_SHOW') {
      noShow++;
    }
  }

  const attendancePercent =
    totalScheduled > 0 ? Math.round((attended / totalScheduled) * 10000) / 100 : 0;

  return {
    totalScheduled,
    attended,
    cancelled,
    noShow,
    attendancePercent,
  };
}

