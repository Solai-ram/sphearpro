import { useEffect, useState } from 'react';
import ReactECharts from 'echarts-for-react';
import {
  AlertCircle,
  Download,
  FileBarChart2,
  Plus,
  Printer,
  Target,
  Trash2,
} from 'lucide-react';
import { soapApi } from '../../services/soap';
import type {
  GoalMetricType,
  PeriodicSummaryResponse,
  SoapDiscipline,
  TherapyLongTermGoal,
} from '../../types/soap';
import { CardSkeleton, EmptyState } from '../ui';

const METRIC_LABELS: Record<GoalMetricType, string> = {
  TRIALS_CORRECT: 'Trials & Correct (%)',
  OPPORTUNITIES: 'Opportunities (%)',
  SAMPLE_PERCENTAGE: 'Sample Percentage (%)',
  DURATION: 'Duration (seconds)',
  MEASUREMENT_WITH_UNIT: 'Measurement with Unit',
  RATING_SCALE: 'Rating Scale',
  COUNT: 'Count',
  TASK_ANALYSIS: 'Task Analysis (Steps)',
  RATE: 'Rate (WPM / min)',
};

const DISCIPLINES: SoapDiscipline[] = [
  'SPEECH_LANGUAGE',
  'OCCUPATIONAL_THERAPY',
  'PHYSIOTHERAPY',
  'SPECIAL_EDUCATION',
  'BEHAVIOUR_THERAPY',
  'CUSTOM',
];

export function CaseSoapGoalsPanel({ caseId }: { caseId: string }) {
  const [goals, setGoals] = useState<TherapyLongTermGoal[]>([]);
  const [summary, setSummary] = useState<PeriodicSummaryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showLtgForm, setShowLtgForm] = useState(false);
  const [ltgDiscipline, setLtgDiscipline] = useState<SoapDiscipline>('SPEECH_LANGUAGE');
  const [ltgDomain, setLtgDomain] = useState('');
  const [ltgText, setLtgText] = useState('');

  const [addingStgForLtg, setAddingStgForLtg] = useState<string | null>(null);
  const [stgText, setStgText] = useState('');
  const [stgMetric, setStgMetric] = useState<GoalMetricType>('TRIALS_CORRECT');
  const [stgBaseline, setStgBaseline] = useState('');
  const [stgTarget, setStgTarget] = useState('');
  const [stgCriterion, setStgCriterion] = useState('80% over 3 consecutive sessions');

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [g, s] = await Promise.all([
        soapApi.listCaseGoals(caseId),
        soapApi.getPeriodicSummary(caseId, { reportType: 'PROGRESS_REVIEW' }),
      ]);
      setGoals(g);
      setSummary(s);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load goals');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [caseId]);

  const handleCreateLtg = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await soapApi.createLongTermGoal(caseId, {
        discipline: ltgDiscipline,
        domain: ltgDomain.trim(),
        goalText: ltgText.trim(),
      });
      setLtgDomain('');
      setLtgText('');
      setShowLtgForm(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create LTG');
    }
  };

  const handleCreateStg = async (e: React.FormEvent, ltgId: string) => {
    e.preventDefault();
    setError(null);
    try {
      await soapApi.createShortTermGoal(ltgId, {
        goalText: stgText.trim(),
        metricType: stgMetric,
        baselineValue: stgBaseline ? Number(stgBaseline) : null,
        targetValue: stgTarget ? Number(stgTarget) : null,
        targetCriterion: stgCriterion.trim() || undefined,
      });
      setAddingStgForLtg(null);
      setStgText('');
      setStgBaseline('');
      setStgTarget('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create STG');
    }
  };

  const handleDeleteLtg = async (id: string) => {
    try {
      await soapApi.deleteLongTermGoal(id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete LTG');
    }
  };

  const handleDeleteStg = async (id: string) => {
    try {
      await soapApi.deleteShortTermGoal(id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete STG');
    }
  };

  const handleExportJson = async () => {
    try {
      const payload = await soapApi.exportCaseSoapJson(caseId);
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `soap-case-${caseId}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Export failed');
    }
  };

  const chartSeries = (summary?.goalProgressTable || [])
    .filter((g) => g.series.length > 0)
    .map((g) => ({
      name: g.goalText.slice(0, 32),
      type: 'line',
      smooth: true,
      data: g.series.map((p) => [p.date.slice(0, 10), p.value]),
    }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Target className="w-5 h-5 text-indigo-600" />
          <h3 className="text-lg font-semibold text-gray-900">Long-Term & Short-Term Goals</h3>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-secondary text-xs" onClick={handleExportJson}>
            <Download className="w-3.5 h-3.5 mr-1" /> Export JSON
          </button>
          <button type="button" className="btn-secondary text-xs" onClick={() => window.print()}>
            <Printer className="w-3.5 h-3.5 mr-1" /> Print Review
          </button>
          <button
            type="button"
            className="btn-primary text-xs"
            onClick={() => setShowLtgForm(!showLtgForm)}
          >
            <Plus className="w-3.5 h-3.5 mr-1" /> Add Long-Term Goal
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-red-50 text-red-700 text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {showLtgForm && (
        <form onSubmit={handleCreateLtg} className="card p-4 space-y-3 border border-indigo-200">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <select
              className="input"
              value={ltgDiscipline}
              onChange={(e) => setLtgDiscipline(e.target.value as SoapDiscipline)}
            >
              {DISCIPLINES.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
            <input
              required
              className="input"
              value={ltgDomain}
              onChange={(e) => setLtgDomain(e.target.value)}
              placeholder="Domain (e.g. Articulation and phonology)"
            />
            <input
              required
              className="input"
              value={ltgText}
              onChange={(e) => setLtgText(e.target.value)}
              placeholder="Long-term goal statement"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-ghost text-xs" onClick={() => setShowLtgForm(false)}>
              Cancel
            </button>
            <button type="submit" className="btn-primary text-xs">
              Save LTG
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <CardSkeleton rows={4} />
      ) : goals.length === 0 ? (
        <div className="card p-6">
          <EmptyState
            icon={<Target className="w-5 h-5" />}
            title="No Long-Term or Short-Term Goals yet"
            description="Add an LTG to start tracking per-goal SOAP metrics."
          />
        </div>
      ) : (
        <div className="space-y-4">
          {goals.map((ltg) => (
            <div key={ltg.id} className="card p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-xs font-medium text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded">
                    {ltg.discipline} • {ltg.domain}
                  </span>
                  <h4 className="font-semibold text-gray-900 mt-1">{ltg.goalText}</h4>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setAddingStgForLtg(ltg.id)}
                    className="btn-secondary text-xs"
                  >
                    <Plus className="w-3.5 h-3.5 mr-1" /> Add STG
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteLtg(ltg.id)}
                    className="text-gray-400 hover:text-red-600 p-1"
                    title="Delete LTG"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {addingStgForLtg === ltg.id && (
                <form
                  onSubmit={(e) => handleCreateStg(e, ltg.id)}
                  className="p-3 rounded-lg bg-gray-50 border border-gray-200 space-y-3"
                >
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <input
                      required
                      className="input"
                      value={stgText}
                      onChange={(e) => setStgText(e.target.value)}
                      placeholder="Short-term goal (e.g. Produce /s/ in initial position)"
                    />
                    <select
                      className="input"
                      value={stgMetric}
                      onChange={(e) => setStgMetric(e.target.value as GoalMetricType)}
                    >
                      {Object.entries(METRIC_LABELS).map(([k, label]) => (
                        <option key={k} value={k}>
                          {label}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      step="0.01"
                      className="input"
                      value={stgBaseline}
                      onChange={(e) => setStgBaseline(e.target.value)}
                      placeholder="Baseline value (e.g. 30)"
                    />
                    <input
                      type="number"
                      step="0.01"
                      className="input"
                      value={stgTarget}
                      onChange={(e) => setStgTarget(e.target.value)}
                      placeholder="Target value (e.g. 80)"
                    />
                  </div>
                  <input
                    className="input w-full"
                    value={stgCriterion}
                    onChange={(e) => setStgCriterion(e.target.value)}
                    placeholder="Target criterion rule (e.g. 80% over 3 consecutive sessions)"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      className="btn-ghost text-xs"
                      onClick={() => setAddingStgForLtg(null)}
                    >
                      Cancel
                    </button>
                    <button type="submit" className="btn-primary text-xs">
                      Save STG
                    </button>
                  </div>
                </form>
              )}

              {ltg.shortTermGoals.length > 0 && (
                <div className="divide-y divide-gray-100 border-t border-gray-100 pt-2">
                  {ltg.shortTermGoals.map((stg) => (
                    <div key={stg.id} className="py-2 flex items-center justify-between gap-3 text-sm">
                      <div>
                        <p className="font-medium text-gray-800">{stg.goalText}</p>
                        <p className="text-xs text-gray-500">
                          Metric: {METRIC_LABELS[stg.metricType]}
                          {stg.baselineValue != null ? ` • Baseline: ${stg.baselineValue}` : ''}
                          {stg.targetValue != null ? ` • Target: ${stg.targetValue}` : ''}
                          {stg.targetCriterion ? ` (${stg.targetCriterion})` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="px-2 py-0.5 rounded-full text-xs bg-gray-100 text-gray-700">
                          {stg.status}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDeleteStg(stg.id)}
                          className="text-gray-400 hover:text-red-600 p-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {summary && (
        <div className="card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FileBarChart2 className="w-5 h-5 text-emerald-600" />
              <h4 className="font-semibold text-gray-900">Periodic Progress Summary</h4>
            </div>
            <span className="text-xs text-gray-600">
              Attendance: <strong>{summary.attendance.attended}/{summary.attendance.totalScheduled}</strong> ({summary.attendance.attendancePercent}%)
            </span>
          </div>

          {summary.goalProgressTable.length > 0 && (
            <div className="overflow-x-auto">
              <table className="min-w-full text-xs">
                <thead>
                  <tr className="border-b text-left text-gray-500">
                    <th className="py-2 pr-3">Goal</th>
                    <th className="py-2 pr-3">Baseline</th>
                    <th className="py-2 pr-3">Current</th>
                    <th className="py-2 pr-3">Trend</th>
                    <th className="py-2 pr-3">Mastery</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {summary.goalProgressTable.map((row) => (
                    <tr key={row.goalId}>
                      <td className="py-2 pr-3 font-medium text-gray-800">{row.goalText}</td>
                      <td className="py-2 pr-3">{row.baselineValue ?? '—'}</td>
                      <td className="py-2 pr-3">{row.currentValue ?? '—'}</td>
                      <td className="py-2 pr-3">{row.trend}</td>
                      <td className="py-2 pr-3">
                        {row.masteryCriterionMet ? (
                          <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">Met</span>
                        ) : (
                          <span>{row.consecutiveMasteryCount} streak</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {chartSeries.length > 0 && (
            <div className="pt-2">
              <ReactECharts
                style={{ height: 260 }}
                option={{
                  tooltip: { trigger: 'axis' },
                  legend: { bottom: 0 },
                  xAxis: { type: 'category' },
                  yAxis: { type: 'value' },
                  series: chartSeries,
                }}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

