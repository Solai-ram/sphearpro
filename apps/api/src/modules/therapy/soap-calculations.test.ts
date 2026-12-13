import { describe, expect, it } from 'vitest';
import {
  calculateAccuracyPercent,
  calculateAttendanceSummary,
  calculateTaskAnalysisSummary,
  computeGoalComparisonAndTrend,
  detectAccuracyMismatch,
} from './soap-calculations';

describe('soap-calculations', () => {
  it('calculates accuracy percentage deterministically', () => {
    expect(calculateAccuracyPercent(7, 10)).toBe(70);
    expect(calculateAccuracyPercent(2, 3)).toBe(66.67);
    expect(calculateAccuracyPercent(null, 10)).toBeNull();
    expect(calculateAccuracyPercent(0, 0)).toBeNull();
    expect(() => calculateAccuracyPercent(11, 10)).toThrow();
  });

  it('summarizes task analysis independent steps', () => {
    const res = calculateTaskAnalysisSummary([
      { step: 'Button 1', assistLevel: 'INDEPENDENT' },
      { step: 'Button 2', assistLevel: 'INDEPENDENT' },
      { step: 'Button 3', assistLevel: 'VERBAL' },
      { step: 'Button 4', assistLevel: 'PHYSICAL' },
      { step: 'Button 5', assistLevel: 'PHYSICAL' },
    ]);
    expect(res).toEqual({
      independentCount: 2,
      totalCount: 5,
      percentIndependent: 40,
    });
  });

  it('computes previous/baseline delta, improving trend, and consecutive mastery', () => {
    const res = computeGoalComparisonAndTrend({
      currentValue: 80,
      baselineValue: 30,
      previousValues: [50, 80, 85],
      targetValue: 80,
      targetConsecutiveSessions: 3,
    });
    expect(res).toEqual({
      previousValue: 85,
      changeFromPrevious: -5,
      changeFromBaseline: 50,
      trend: 'STABLE',
      consecutiveMasteryCount: 3,
      masteryCriterionMet: true,
    });

    const improving = computeGoalComparisonAndTrend({
      currentValue: 70,
      baselineValue: 30,
      previousValues: [50],
    });
    expect(improving.trend).toBe('IMPROVING');
    expect(improving.changeFromPrevious).toBe(20);
  });

  it('detects accuracy mismatches beyond tolerance', () => {
    expect(detectAccuracyMismatch(80, 70)).toBe(true);
    expect(detectAccuracyMismatch(70.5, 70)).toBe(false);
    expect(detectAccuracyMismatch(null, 70)).toBe(false);
  });

  it('calculates attendance summary', () => {
    const summary = calculateAttendanceSummary([
      { status: 'COMPLETED', attendance: { status: 'PRESENT' } },
      { status: 'COMPLETED', attendance: { status: 'LATE' } },
      { status: 'CANCELLED', attendance: { status: 'CANCELLED' } },
      { status: 'NO_SHOW', attendance: { status: 'ABSENT' } },
    ]);
    expect(summary).toEqual({
      totalScheduled: 4,
      attended: 2,
      cancelled: 1,
      noShow: 1,
      attendancePercent: 50,
    });
  });
});

