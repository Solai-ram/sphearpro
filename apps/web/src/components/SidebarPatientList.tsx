import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, Loader2, Search } from 'lucide-react';
import { patientsApi, type PatientSearchHit } from '../services/patients';

/**
 * Collapsible patient picker shown under the "Patients" section in the sidebar.
 * Loads patients only when opened, and searches on the server after a short pause.
 */
export function SidebarPatientList({ onNavigate }: { onNavigate?: () => void }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [patients, setPatients] = useState<PatientSearchHit[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setIsLoading(true);
    setError(null);
    const timer = window.setTimeout(() => {
      patientsApi
        .search(query.trim(), 25)
        .then((list) => {
          if (cancelled) return;
          setPatients(list);
        })
        .catch((err) => {
          if (cancelled) return;
          const message = err instanceof Error ? err.message : 'Could not load patients';
          setError(/forbidden|permission|403/i.test(message) ? 'You do not have permission to view patients.' : message);
          setPatients([]);
        })
        .finally(() => {
          if (!cancelled) setIsLoading(false);
        });
    }, query ? 300 : 0);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, query]);

  return (
    <div className="mt-1">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md text-[13px] leading-5 text-white/70 hover:text-white hover:bg-white/10 transition-colors"
      >
        <span>Individual patients</span>
        <ChevronDown className={`w-3.5 h-3.5 shrink-0 opacity-70 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="mt-1 mb-1 rounded-lg border border-white/10 bg-black/20 p-1.5 space-y-1.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-white/40 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, phone, ID"
              aria-label="Search patients"
              className="w-full rounded-md border border-white/10 bg-white/10 py-1.5 pl-8 pr-2 text-[12.5px] text-white placeholder:text-white/40 outline-none focus:border-white/30"
            />
          </div>

          <div className="max-h-60 overflow-y-auto space-y-0.5" role="list">
            {isLoading ? (
              <div className="flex items-center gap-2 px-2 py-2 text-[12px] text-white/60">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Loading patients...
              </div>
            ) : error ? (
              <p className="px-2 py-2 text-[12px] text-rose-300">{error}</p>
            ) : patients.length === 0 ? (
              <p className="px-2 py-2 text-[12px] text-white/50">No patients found</p>
            ) : (
              patients.map((patient) => {
                const initials = patient.name
                  .trim()
                  .split(/\s+/)
                  .slice(0, 2)
                  .map((p) => p[0])
                  .join('')
                  .toUpperCase() || 'P';
                return (
                  <Link
                    key={patient.id}
                    to={`/patients/${patient.id}`}
                    onClick={onNavigate}
                    title={`${patient.name} · ${patient.patientNumber}`}
                    className="flex items-center gap-2 rounded-md px-2 py-1.5 hover:bg-white/10 transition-colors"
                  >
                    <span className="h-6 w-6 rounded-full bg-white/10 text-white/85 text-[10px] font-semibold flex items-center justify-center shrink-0">
                      {initials}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[12px] leading-4 text-white/90">{patient.name}</span>
                      <span className="block truncate font-mono text-[10px] leading-4 text-white/50">
                        {patient.patientNumber}
                        {patient.phone ? ` · ${patient.phone}` : ''}
                      </span>
                    </span>
                  </Link>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
