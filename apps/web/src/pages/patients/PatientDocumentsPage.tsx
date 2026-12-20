import { useEffect, useState, type ChangeEvent } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Upload, FileText, Download, AlertCircle, Trash2 } from 'lucide-react';
import { documentsApi, type PatientDocument } from '../../services/documents';
import { patientsApi } from '../../services/patients';
import { formatDate } from '../../lib/format';
import {
  CardSkeleton,
  ConfirmDialog,
  EmptyState,
  PageHeader,
  StatusBadge,
  toast,
} from '../../components/ui';

export function PatientDocumentsPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [documents, setDocuments] = useState<PatientDocument[]>([]);
  const [categories, setCategories] = useState<Array<{ value: string; label: string }>>([]);
  const [category, setCategory] = useState('OTHER');
  const [isLoading, setIsLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [patientName, setPatientName] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<PatientDocument | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = async () => {
    if (!id) return;
    setIsLoading(true);
    setError(null);
    try {
      const [patient, docs, cats] = await Promise.all([
        patientsApi.getById<{ name: string }>(id),
        documentsApi.listByPatient(id),
        documentsApi.categories(),
      ]);
      setPatientName(patient.name);
      setDocuments(docs.data || []);
      setCategories(cats);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load documents');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [id]);

  const handleUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !id) return;
    setIsUploading(true);
    setError(null);
    try {
      await documentsApi.upload(id, file, category);
      toast.success('Document uploaded', file.name);
      await load();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Upload failed';
      setError(msg);
      toast.error('Upload failed', msg);
    } finally {
      setIsUploading(false);
      e.target.value = '';
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await documentsApi.remove(deleteTarget.id);
      toast.success('Document deleted', deleteTarget.fileName);
      setDeleteTarget(null);
      await load();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Delete failed';
      setError(msg);
      toast.error('Could not delete document', msg);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-4 ui-fade-in">
      <PageHeader
        onBack={() => navigate(-1)}
        icon={<FileText className="w-4 h-4" />}
        title="Documents"
        subtitle={patientName || 'Patient files & clinical reports'}
        actions={
          <>
            <select
              className="input w-auto text-xs sm:text-sm"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              aria-label="Document category"
            >
              {categories.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
            <label className="btn-primary cursor-pointer text-xs sm:text-sm">
              <Upload className="w-4 h-4 mr-1.5" />
              {isUploading ? 'Uploading…' : 'Upload'}
              <input type="file" className="hidden" onChange={handleUpload} disabled={isUploading} />
            </label>
          </>
        }
      />

      {error && (
        <div
          className="p-3 rounded-xl border text-sm flex items-center gap-2"
          style={{ background: 'var(--danger-soft)', borderColor: 'var(--danger)', color: 'var(--danger-text)' }}
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {isLoading ? (
        <CardSkeleton rows={5} />
      ) : (
        <div className="card overflow-hidden">
          {documents.length === 0 ? (
            <EmptyState
              icon={<FileText className="w-5 h-5" />}
              title="No documents uploaded yet"
              description="Upload audiograms, prescriptions, referrals, or reports for this patient."
            />
          ) : (
            <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
              {documents.map((doc) => (
                <div
                  key={doc.id}
                  className="flex items-center gap-3.5 p-3.5 sm:p-4 transition-colors hover:bg-[var(--surface-muted)]"
                >
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                    style={{ background: 'var(--primary-soft)', color: 'var(--primary)' }}
                  >
                    <FileText className="w-5 h-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold truncate" style={{ color: 'var(--text)' }}>
                      {doc.fileName}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 mt-1">
                      <StatusBadge tone="primary">{doc.category.replace(/_/g, ' ')}</StatusBadge>
                      <span className="tnum text-[11px]" style={{ color: 'var(--muted)' }}>
                        {(doc.sizeBytes / 1024).toFixed(1)} KB
                      </span>
                      <span className="tnum text-[11px]" style={{ color: 'var(--muted)' }}>
                        {formatDate(doc.uploadedAt)}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => documentsApi.download(doc.id).catch((err) => setError(err.message))}
                    className="p-2 rounded-lg transition-colors hover:bg-[var(--primary-soft)]"
                    style={{ color: 'var(--muted)' }}
                    aria-label={`Download ${doc.fileName}`}
                  >
                    <Download className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(doc)}
                    className="p-2 rounded-lg transition-colors hover:bg-[var(--danger-soft)]"
                    style={{ color: 'var(--muted)' }}
                    aria-label={`Delete ${doc.fileName}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void confirmDelete()}
        variant="danger"
        loading={deleting}
        title="Delete document?"
        description={`"${deleteTarget?.fileName || ''}" will be permanently removed from this patient record.`}
        confirmLabel="Delete"
      />
    </div>
  );
}
