import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle,
  Copy,
  Edit2,
  FileText,
  Plus,
  Star,
} from 'lucide-react';
import { soapApi } from '../../services/soap';
import { therapyApi } from '../../services/therapy';
import type { TherapyType } from '../../types/therapy';
import type {
  GoalMetricType,
  SoapDiscipline,
  SoapTemplateMaster,
  SoapTemplateSchemaConfig,
} from '../../types/soap';

const DISCIPLINES: Array<{ value: SoapDiscipline; label: string }> = [
  { value: 'SPEECH_LANGUAGE', label: 'Speech-Language Therapy' },
  { value: 'OCCUPATIONAL_THERAPY', label: 'Occupational Therapy' },
  { value: 'PHYSIOTHERAPY', label: 'Physiotherapy' },
  { value: 'SPECIAL_EDUCATION', label: 'Special Education' },
  { value: 'BEHAVIOUR_THERAPY', label: 'Behaviour Therapy' },
  { value: 'CUSTOM', label: 'Custom Therapy' },
];

const METRIC_OPTIONS: GoalMetricType[] = [
  'TRIALS_CORRECT',
  'OPPORTUNITIES',
  'SAMPLE_PERCENTAGE',
  'DURATION',
  'MEASUREMENT_WITH_UNIT',
  'RATING_SCALE',
  'COUNT',
  'TASK_ANALYSIS',
  'RATE',
];

export function SoapTemplateMastersPage() {
  const [templates, setTemplates] = useState<SoapTemplateMaster[]>([]);
  const [therapyTypes, setTherapyTypes] = useState<TherapyType[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [editing, setEditing] = useState<SoapTemplateMaster | null>(null);
  const [creating, setCreating] = useState(false);

  const [formName, setFormName] = useState('');
  const [formDiscipline, setFormDiscipline] = useState<SoapDiscipline>('SPEECH_LANGUAGE');
  const [formTherapyTypeId, setFormTherapyTypeId] = useState<string>('');
  const [formDescription, setFormDescription] = useState('');
  const [formIsDefault, setFormIsDefault] = useState(false);
  const [formDomainsText, setFormDomainsText] = useState('');
  const [formMetrics, setFormMetrics] = useState<GoalMetricType[]>(['TRIALS_CORRECT']);
  const [allowSafetyFlags, setAllowSafetyFlags] = useState(true);
  const [allowAbcRecords, setAllowAbcRecords] = useState(false);
  const [allowTeleFields, setAllowTeleFields] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [tpls, types] = await Promise.all([
        soapApi.listTemplates(),
        therapyApi.getTypes(),
      ]);
      setTemplates(tpls);
      setTherapyTypes(types);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load SOAP templates');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const flash = (msg: string) => {
    setSuccess(msg);
    setTimeout(() => setSuccess(null), 3500);
  };

  const openCreate = () => {
    setEditing(null);
    setCreating(true);
    setFormName('');
    setFormDiscipline('SPEECH_LANGUAGE');
    setFormTherapyTypeId('');
    setFormDescription('');
    setFormIsDefault(false);
    setFormDomainsText('Receptive language\nExpressive language');
    setFormMetrics(['TRIALS_CORRECT', 'OPPORTUNITIES', 'DURATION']);
    setAllowSafetyFlags(true);
    setAllowAbcRecords(false);
    setAllowTeleFields(true);
  };

  const openEdit = (tpl: SoapTemplateMaster) => {
    setCreating(false);
    setEditing(tpl);
    setFormName(tpl.name);
    setFormDiscipline(tpl.discipline);
    setFormTherapyTypeId(tpl.therapyTypeId || '');
    setFormDescription(tpl.description || '');
    setFormIsDefault(tpl.isDefault);
    setFormDomainsText((tpl.schemaConfig?.objectiveDomains || []).join('\n'));
    setFormMetrics(tpl.schemaConfig?.supportedMetricTypes || ['TRIALS_CORRECT']);
    setAllowSafetyFlags(Boolean(tpl.schemaConfig?.allowSafetyFlags));
    setAllowAbcRecords(Boolean(tpl.schemaConfig?.allowAbcRecords));
    setAllowTeleFields(tpl.schemaConfig?.allowTeleFields !== false);
  };

  const toggleMetric = (m: GoalMetricType) => {
    setFormMetrics((prev) =>
      prev.includes(m) ? prev.filter((x) => x !== m) : [...prev, m],
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const domains = formDomainsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);

      if (editing) {
        const nextConfig: SoapTemplateSchemaConfig = {
          ...editing.schemaConfig,
          objectiveDomains: domains,
          supportedMetricTypes: formMetrics,
          allowSafetyFlags,
          allowAbcRecords,
          allowTeleFields,
        };
        await soapApi.updateTemplate(editing.id, {
          name: formName.trim(),
          discipline: formDiscipline,
          therapyTypeId: formTherapyTypeId || null,
          description: formDescription.trim() || undefined,
          isDefault: formIsDefault,
          schemaConfig: nextConfig,
        });
        setEditing(null);
        flash(`Updated template "${formName}"`);
      } else {
        const created = await soapApi.createTemplate({
          name: formName.trim(),
          discipline: formDiscipline,
          therapyTypeId: formTherapyTypeId || null,
          description: formDescription.trim() || undefined,
          isDefault: formIsDefault,
        });
        if (domains.length > 0) {
          await soapApi.updateTemplate(created.id, {
            schemaConfig: {
              ...created.schemaConfig,
              objectiveDomains: domains,
              supportedMetricTypes: formMetrics,
              allowSafetyFlags,
              allowAbcRecords,
              allowTeleFields,
            },
          });
        }
        setCreating(false);
        flash(`Created template "${formName}"`);
      }
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save template');
    } finally {
      setSaving(false);
    }
  };

  const handleSetDefault = async (tpl: SoapTemplateMaster) => {
    setError(null);
    try {
      await soapApi.setDefaultTemplate(tpl.id);
      flash(`Set "${tpl.name}" as default`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to set default template');
    }
  };

  const handleDuplicate = async (tpl: SoapTemplateMaster) => {
    setError(null);
    try {
      await soapApi.duplicateTemplate(tpl.id);
      flash(`Duplicated "${tpl.name}"`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to duplicate template');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link to="/therapy/packages" className="btn-ghost">
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">SOAP Template Masters</h1>
            <p className="text-sm text-gray-500">
              Manage default and editable SOAP templates per discipline & therapy type. New therapies automatically get a default template.
            </p>
          </div>
        </div>
        <button className="btn-primary" onClick={openCreate}>
          <Plus className="w-4 h-4 mr-2" /> New Template
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-lg bg-red-50 text-red-700 flex items-center gap-2 text-sm">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {success && (
        <div className="p-3 rounded-lg bg-emerald-50 text-emerald-800 flex items-center gap-2 text-sm">
          <CheckCircle className="w-4 h-4 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {(creating || editing) && (
        <form onSubmit={handleSave} className="card p-6 space-y-4 border-2 border-indigo-200">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-gray-900">
              {editing ? `Edit Template: ${editing.name}` : 'Create SOAP Template Master'}
            </h2>
            <button
              type="button"
              className="text-sm text-gray-500 hover:text-gray-800"
              onClick={() => {
                setCreating(false);
                setEditing(null);
              }}
            >
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Template Name *</label>
              <input
                required
                className="input w-full"
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder="e.g. Speech-Language (Paediatric)"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Discipline</label>
              <select
                className="input w-full"
                value={formDiscipline}
                onChange={(e) => setFormDiscipline(e.target.value as SoapDiscipline)}
              >
                {DISCIPLINES.map((d) => (
                  <option key={d.value} value={d.value}>
                    {d.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Linked Therapy Type</label>
              <select
                className="input w-full"
                value={formTherapyTypeId}
                onChange={(e) => setFormTherapyTypeId(e.target.value)}
              >
                <option value="">-- Discipline-wide (No specific type) --</option>
                {therapyTypes.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
            <input
              className="input w-full"
              value={formDescription}
              onChange={(e) => setFormDescription(e.target.value)}
              placeholder="Short summary of when clinicians should use this template"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Objective Domains (one per line)
              </label>
              <textarea
                rows={6}
                className="input w-full font-mono text-xs"
                value={formDomainsText}
                onChange={(e) => setFormDomainsText(e.target.value)}
              />
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Supported Goal Metric Types
                </label>
                <div className="flex flex-wrap gap-2">
                  {METRIC_OPTIONS.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => toggleMetric(m)}
                      className={`px-2.5 py-1 rounded text-xs font-medium border ${
                        formMetrics.includes(m)
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-white text-gray-700 border-gray-300'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2 pt-2">
                <label className="flex items-center gap-2 text-sm text-gray-700">
                  <input
                    type="checkbox"
                    checked={formIsDefault}
                    onChange={(e) => setFormIsDefault(e.target.checked)}
                  />
                  Set as Default template for this therapy type / discipline
                </label>
                <label className="flex items-center gap-2 text-sm text-gray-700">
                  <input
                    type="checkbox"
                    checked={allowSafetyFlags}
                    onChange={(e) => setAllowSafetyFlags(e.target.checked)}
                  />
                  Enable Safety Flags (cough, gag, choking, desaturation)
                </label>
                <label className="flex items-center gap-2 text-sm text-gray-700">
                  <input
                    type="checkbox"
                    checked={allowAbcRecords}
                    onChange={(e) => setAllowAbcRecords(e.target.checked)}
                  />
                  Enable Behaviour ABC Records (Antecedent-Behaviour-Consequence)
                </label>
                <label className="flex items-center gap-2 text-sm text-gray-700">
                  <input
                    type="checkbox"
                    checked={allowTeleFields}
                    onChange={(e) => setAllowTeleFields(e.target.checked)}
                  />
                  Enable Tele-practice fields (technical issues, facilitator, consent)
                </label>
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Template'}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="card p-8 text-center text-sm text-gray-500">Loading SOAP templates...</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {templates.map((tpl) => (
            <div key={tpl.id} className="card p-5 space-y-3 flex flex-col justify-between">
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <FileText className="w-5 h-5 text-indigo-600 shrink-0" />
                    <div>
                      <h3 className="font-semibold text-gray-900">{tpl.name}</h3>
                      <p className="text-xs text-gray-500">
                        {tpl.discipline} {tpl.therapyType ? `• ${tpl.therapyType.name}` : ''} • v{tpl.version}
                      </p>
                    </div>
                  </div>
                  {tpl.isDefault && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-800">
                      <Star className="w-3 h-3 fill-amber-600" /> Default
                    </span>
                  )}
                </div>

                {tpl.description && <p className="text-xs text-gray-600">{tpl.description}</p>}

                <div className="flex flex-wrap gap-1.5 pt-1">
                  {(tpl.schemaConfig?.objectiveDomains || []).slice(0, 6).map((d) => (
                    <span
                      key={d}
                      className="px-2 py-0.5 rounded bg-gray-100 text-gray-700 text-xs"
                    >
                      {d}
                    </span>
                  ))}
                  {(tpl.schemaConfig?.objectiveDomains?.length || 0) > 6 && (
                    <span className="px-2 py-0.5 rounded bg-gray-100 text-gray-500 text-xs">
                      +{(tpl.schemaConfig?.objectiveDomains?.length || 0) - 6} more
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-gray-100">
                {!tpl.isDefault && (
                  <button
                    type="button"
                    onClick={() => handleSetDefault(tpl)}
                    className="btn-ghost text-xs"
                  >
                    <Star className="w-3.5 h-3.5 mr-1" /> Set Default
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleDuplicate(tpl)}
                  className="btn-ghost text-xs"
                >
                  <Copy className="w-3.5 h-3.5 mr-1" /> Duplicate
                </button>
                <button
                  type="button"
                  onClick={() => openEdit(tpl)}
                  className="btn-secondary text-xs"
                >
                  <Edit2 className="w-3.5 h-3.5 mr-1" /> Edit
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

