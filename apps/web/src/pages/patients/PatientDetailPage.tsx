import { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  User,
  Phone,
  Mail,
  MapPin,
  Calendar,
  Stethoscope,
  Pill,
  DollarSign,
  FileText,
  Clock,
  Edit,
  AlertCircle,
  History,
  Copy,
  Check,
} from 'lucide-react';
import { patientsApi } from '../../services/patients';
import { formatAddress } from '../../lib/age';
import { formatDate } from '../../lib/format';
import {
  CardSkeleton,
  EmptyState,
  PageHeader,
  StatCard,
  StatGridSkeleton,
  StatusBadge,
  toast,
} from '../../components/ui';

interface PatientDetail {
  id: string;
  patientNumber: string;
  name: string;
  dateOfBirth?: string;
  gender?: string;
  phone?: string;
  alternatePhone?: string;
  email?: string;
  address?: {
    street?: string;
    line?: string;
    city?: string;
    district?: string;
    state?: string;
    pincode?: string;
    country?: string;
  };
  emergencyContact?: {
    name?: string;
    phone?: string;
    relationship?: string;
  };
  createdAt: string;
  updatedAt: string;
  opCases: any[];
  therapyCases: any[];
  invoices: any[];
  documents: any[];
  timelineEvents: any[];
}

function calculateAge(dateOfBirth: string | undefined): string {
  if (!dateOfBirth) return 'Unknown';
  const today = new Date();
  const birthDate = new Date(dateOfBirth);
  let age = today.getFullYear() - birthDate.getFullYear();
  const m = today.getMonth() - birthDate.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
    age--;
  }
  return `${age} yrs`;
}

function initials(name?: string) {
  const parts = (name || 'P').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function PatientDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [patient, setPatient] = useState<PatientDetail | null>(null);
  const [counts, setCounts] = useState<{ opCases: number; therapyCases: number; invoices: number; documents?: number } | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const fetchPatient = async () => {
      try {
        if (!id) return;
        const [detail, stats] = await Promise.allSettled([
          patientsApi.getById<PatientDetail>(id),
          patientsApi.getStats(id),
        ]);
        if (detail.status === 'rejected') throw detail.reason;
        setPatient(detail.value);
        if (stats.status === 'fulfilled') setCounts(stats.value);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load patient');
      } finally {
        setIsLoading(false);
      }
    };

    if (id) fetchPatient();
  }, [id]);

  const copyId = () => {
    if (!patient) return;
    navigator.clipboard?.writeText(patient.patientNumber).then(() => {
      setCopied(true);
      toast.success('Copied Patient ID', patient.patientNumber);
      window.setTimeout(() => setCopied(false), 1800);
    }).catch(() => undefined);
  };

  if (isLoading) {
    return (
      <div className="max-w-7xl mx-auto space-y-4">
        <div className="ui-skeleton h-12 w-72 rounded-lg" />
        <StatGridSkeleton count={4} />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <CardSkeleton rows={6} />
          <CardSkeleton rows={5} className="lg:col-span-2" />
        </div>
      </div>
    );
  }

  if (error || !patient) {
    return (
      <div className="max-w-xl mx-auto py-12">
        <div className="card">
          <EmptyState
            icon={<AlertCircle className="w-5 h-5" />}
            title={error ? 'Could not load patient' : 'Patient not found'}
            description={error || 'The requested patient record could not be located.'}
            action={
              <Link to="/patients" className="btn-primary text-sm">
                Back to patients
              </Link>
            }
          />
        </div>
      </div>
    );
  }

  const stats = [
    { label: 'OP Cases', value: counts?.opCases ?? patient.opCases?.length ?? 0, icon: Stethoscope, tone: 'success' as const, to: `/patients/${patient.id}/history?tab=visits` },
    { label: 'Therapy Cases', value: counts?.therapyCases ?? patient.therapyCases?.length ?? 0, icon: Pill, tone: 'primary' as const, to: `/patients/${patient.id}/history?tab=therapy` },
    { label: 'Documents', value: counts?.documents ?? patient.documents?.length ?? 0, icon: FileText, tone: 'warning' as const, to: `/patients/${patient.id}/history?tab=documents` },
    { label: 'Invoices', value: counts?.invoices ?? patient.invoices?.length ?? 0, icon: DollarSign, tone: 'info' as const, to: `/patients/${patient.id}/history?tab=bills` },
  ];

  return (
    <div className="max-w-7xl mx-auto space-y-4 ui-fade-in">
      <PageHeader
        onBack={() => navigate(-1)}
        breadcrumbs={[{ label: 'Patients', to: '/patients' }, { label: patient.name }]}
        icon={<span className="text-xs font-bold">{initials(patient.name)}</span>}
        title={patient.name}
        subtitle={`Registered ${formatDate(patient.createdAt)} · ${calculateAge(patient.dateOfBirth)}${patient.gender ? ` · ${patient.gender}` : ''}`}
        badge={
          <button
            type="button"
            onClick={copyId}
            className="inline-flex items-center gap-1 font-mono tnum text-xs px-2 py-0.5 rounded-full border transition-colors hover:border-[var(--primary)]"
            style={{ background: 'var(--surface-muted)', borderColor: 'var(--border)', color: 'var(--text)' }}
            title="Copy patient ID"
          >
            {patient.patientNumber}
            {copied ? <Check className="w-3 h-3" style={{ color: 'var(--success)' }} /> : <Copy className="w-3 h-3 opacity-60" />}
          </button>
        }
        actions={
          <>
            <Link to={`/patients/${patient.id}/history`} className="btn-primary text-xs sm:text-sm">
              <History className="w-3.5 h-3.5 mr-1.5" />
              Full History
            </Link>
            <Link to={`/patients/${patient.id}/edit`} className="btn-outline text-xs sm:text-sm">
              <Edit className="w-3.5 h-3.5 mr-1.5" />
              Edit
            </Link>
          </>
        }
      />

      {/* Quick clinical/front-desk actions strip */}
      <div className="flex flex-wrap gap-2">
        <Link to={`/patients/op-new?patientId=${patient.id}`} className="btn-secondary text-xs">
          <Stethoscope className="w-3.5 h-3.5 mr-1.5" style={{ color: 'var(--primary)' }} />
          + OP Consultation
        </Link>
        <Link to={`/patients/op-review?patientId=${patient.id}`} className="btn-secondary text-xs">
          <Clock className="w-3.5 h-3.5 mr-1.5" style={{ color: 'var(--info)' }} />
          + OP Review
        </Link>
        <Link to={`/therapy/new?patientId=${patient.id}`} className="btn-secondary text-xs">
          <Pill className="w-3.5 h-3.5 mr-1.5" style={{ color: 'var(--success)' }} />
          + Therapy Program
        </Link>
        <Link to={`/billing/new?patientId=${patient.id}`} className="btn-secondary text-xs">
          <DollarSign className="w-3.5 h-3.5 mr-1.5" style={{ color: 'var(--warning)' }} />
          + New Bill
        </Link>
        <Link to={`/patients/${patient.id}/documents`} className="btn-secondary text-xs">
          <FileText className="w-3.5 h-3.5 mr-1.5" style={{ color: 'var(--muted)' }} />
          Documents
        </Link>
      </div>

      {/* Summary stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {stats.map((stat) => (
          <Link key={stat.label} to={stat.to} className="block">
            <StatCard
              label={stat.label}
              value={stat.value}
              tone={stat.tone}
              icon={<stat.icon className="w-4 h-4" />}
              className="hover:border-[var(--primary)]"
            />
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Patient info */}
        <div className="card p-5 lg:col-span-1 space-y-4">
          <h2 className="text-sm font-semibold" style={{ color: 'var(--text)' }}>Patient Details</h2>
          <dl className="space-y-3.5 text-sm">
            <div>
              <dt className="text-xs flex items-center gap-1.5" style={{ color: 'var(--muted)' }}>
                <Calendar className="w-3.5 h-3.5" /> Date of Birth
              </dt>
              <dd className="tnum font-medium mt-0.5" style={{ color: 'var(--text)' }}>
                {formatDate(patient.dateOfBirth)} ({calculateAge(patient.dateOfBirth)})
              </dd>
            </div>
            <div>
              <dt className="text-xs" style={{ color: 'var(--muted)' }}>Gender</dt>
              <dd className="mt-1">
                <StatusBadge tone="neutral">{patient.gender || 'Unspecified'}</StatusBadge>
              </dd>
            </div>
            <div>
              <dt className="text-xs flex items-center gap-1.5" style={{ color: 'var(--muted)' }}>
                <Phone className="w-3.5 h-3.5" /> Phone
              </dt>
              <dd className="tnum font-medium mt-0.5" style={{ color: 'var(--text)' }}>
                {patient.phone || 'Not provided'}
              </dd>
              {patient.alternatePhone && (
                <dd className="tnum text-xs mt-0.5" style={{ color: 'var(--muted)' }}>
                  Alt: {patient.alternatePhone}
                </dd>
              )}
            </div>
            <div>
              <dt className="text-xs flex items-center gap-1.5" style={{ color: 'var(--muted)' }}>
                <Mail className="w-3.5 h-3.5" /> Email
              </dt>
              <dd className="font-medium mt-0.5 break-all" style={{ color: 'var(--text)' }}>
                {patient.email || 'Not provided'}
              </dd>
            </div>
            {patient.address && (
              <div>
                <dt className="text-xs flex items-center gap-1.5" style={{ color: 'var(--muted)' }}>
                  <MapPin className="w-3.5 h-3.5" /> Address
                </dt>
                <dd className="font-medium mt-0.5 leading-snug" style={{ color: 'var(--text)' }}>
                  {formatAddress(patient.address)}
                </dd>
              </div>
            )}
            {patient.emergencyContact?.name && (
              <div>
                <dt className="text-xs flex items-center gap-1.5" style={{ color: 'var(--muted)' }}>
                  <User className="w-3.5 h-3.5" /> Emergency Contact
                </dt>
                <dd className="font-medium mt-0.5" style={{ color: 'var(--text)' }}>
                  {patient.emergencyContact.name}
                  {patient.emergencyContact.relationship ? ` (${patient.emergencyContact.relationship})` : ''}
                </dd>
                {patient.emergencyContact.phone && (
                  <dd className="tnum text-xs mt-0.5" style={{ color: 'var(--muted)' }}>
                    {patient.emergencyContact.phone}
                  </dd>
                )}
              </div>
            )}
          </dl>
        </div>

        {/* Recent activity */}
        <div className="lg:col-span-2">
          <div className="card p-5">
            <div className="flex items-center justify-between gap-2 mb-4">
              <h2 className="text-sm font-semibold flex items-center gap-2" style={{ color: 'var(--text)' }}>
                <Clock className="w-4 h-4" style={{ color: 'var(--primary)' }} />
                Recent Activity
              </h2>
              <Link
                to={`/patients/${patient.id}/history?tab=timeline`}
                className="text-xs font-semibold hover:underline"
                style={{ color: 'var(--primary)' }}
              >
                View full timeline
              </Link>
            </div>

            {!patient.timelineEvents?.length ? (
              <EmptyState
                compact
                icon={<Clock className="w-5 h-5" />}
                title="No activity yet"
                description="Visits, therapy notes, documents, and invoices will appear here."
                action={
                  <Link to={`/patients/op-new?patientId=${patient.id}`} className="btn-primary text-xs">
                    Register OP visit
                  </Link>
                }
              />
            ) : (
              <div className="space-y-3">
                {patient.timelineEvents.slice(0, 6).map((event: any) => (
                  <div
                    key={event.id}
                    className="flex items-start gap-3 rounded-xl border p-3"
                    style={{ background: 'var(--surface-muted)', borderColor: 'var(--border)' }}
                  >
                    <span
                      className="w-8 h-8 rounded-lg inline-flex items-center justify-center shrink-0"
                      style={{ background: 'var(--surface)', color: 'var(--primary)' }}
                    >
                      <Clock className="w-4 h-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold" style={{ color: 'var(--text)' }}>
                        {event.title || event.eventType}
                      </p>
                      {event.description && (
                        <p className="text-xs mt-0.5" style={{ color: 'var(--muted)' }}>
                          {event.description}
                        </p>
                      )}
                      <p className="tnum text-[11px] mt-1" style={{ color: 'var(--muted)' }}>
                        {formatDate(event.occurredAt)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
