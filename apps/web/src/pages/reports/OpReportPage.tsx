import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Printer,
  Copy,
  FileSpreadsheet,
  FileText,
  Columns,
  Calendar,
  RotateCcw,
  ChevronDown,
  Check,
  Loader2,
  X,
  Search,
  SlidersHorizontal,
  RefreshCw,
  Users,
  UserPlus,
  Repeat,
  Stethoscope,
  FileCheck,
  Eye,
} from 'lucide-react';
import { clinicalApi } from '../../services/clinical';
import { appointmentsApi } from '../../services/appointments';
import type { OpCase } from '../../types/clinical';
import { ageFromDob, formatAddress } from '../../lib/age';

type DoctorOption = { id: string; name: string; department?: string };

const COLUMN_LABELS: Record<string, string> = {
  sno: 'S. No',
  regNo: 'Reg No',
  tokenNo: 'Token No',
  visitDate: 'Visit Date',
  visitType: 'Visit Type',
  abhaId: 'ABHA ID / UHID',
  name: 'Patient Name',
  age: 'Age',
  gender: 'Gender',
  department: 'Department',
  doctor: 'Doctor',
  relationName: 'Father / Spouse Name',
  mobile: 'Mobile',
  address: 'Address',
};

const DATE_PRESETS: { id: string; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: 'yesterday', label: 'Yesterday' },
  { id: 'last7', label: 'Last 7 days' },
  { id: 'last30', label: 'Last 30 days' },
  { id: 'thisMonth', label: 'This month' },
  { id: 'lastMonth', label: 'Last month' },
];

function formatVisitDate(value?: string | Date) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${dd}-${mm}-${yyyy} ${hh}:${min}`;
}

function formatDateOnly(value?: string | Date) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
}

function toIsoDate(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function doctorDisplay(name?: string | null) {
  if (!name) return '—';
  return name.startsWith('Dr') ? name : `Dr. ${name}`;
}

function isReviewCase(c: any) {
  return Boolean(c?.vitals?.isReview || (c?.visits && c.visits.length > 0));
}

function initials(name?: string) {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  return (parts[0][0] + (parts[parts.length - 1][0] || '')).toUpperCase();
}

export function OpReportPage() {
  const [filterCollapsed, setFilterCollapsed] = useState(false);

  const [regNo, setRegNo] = useState('');
  const [patientName, setPatientName] = useState('');
  const [phone, setPhone] = useState('');
  const [doctorId, setDoctorId] = useState('');
  const [department, setDepartment] = useState('');
  const [visitType, setVisitType] = useState<'ALL' | 'NEW' | 'REVIEW'>('ALL');
  const [status, setStatus] = useState<'ALL' | 'OPEN' | 'CLOSED'>('ALL');

  const todayIso = toIsoDate(new Date());
  const [startDate, setStartDate] = useState(todayIso);
  const [endDate, setEndDate] = useState(todayIso);
  const [isDatePopupOpen, setIsDatePopupOpen] = useState(false);
  const [tempStart, setTempStart] = useState(todayIso);
  const [tempEnd, setTempEnd] = useState(todayIso);

  const [doctors, setDoctors] = useState<DoctorOption[]>([]);

  const [cases, setCases] = useState<OpCase[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [tableFilter, setTableFilter] = useState('');
  const [pageSize, setPageSize] = useState(25);
  const [currentPage, setCurrentPage] = useState(1);
  const [copySuccess, setCopySuccess] = useState(false);
  const [groupByDoctor, setGroupByDoctor] = useState(false);

  const [visibleColumns, setVisibleColumns] = useState<Record<string, boolean>>({
    sno: true,
    regNo: true,
    tokenNo: true,
    visitDate: true,
    visitType: true,
    abhaId: true,
    name: true,
    age: true,
    gender: true,
    department: true,
    doctor: true,
    relationName: true,
    mobile: true,
    address: true,
  });
  const [isColMenuOpen, setIsColMenuOpen] = useState(false);

  const tableRef = useRef<HTMLTableElement>(null);

  useEffect(() => {
    appointmentsApi
      .getDoctors()
      .then((docs) => setDoctors([...docs].sort((a, b) => a.name.localeCompare(b.name))))
      .catch(() => setDoctors([]));
  }, []);

  const fetchReport = async () => {
    setIsLoading(true);
    setCurrentPage(1);

    try {
      const res = await clinicalApi.getAll({
        page: 1,
        limit: 500,
        regNo: regNo.trim() || undefined,
        patientName: patientName.trim() || undefined,
        phone: phone.trim() || undefined,
        department: department.trim() || undefined,
        providerId: doctorId || undefined,
        status: status !== 'ALL' ? status : undefined,
        startDate: startDate ? `${startDate}T00:00:00.000Z` : undefined,
        endDate: endDate ? `${endDate}T23:59:59.999Z` : undefined,
      });

      let list = res.data || [];

      if (visitType !== 'ALL') {
        list = list.filter((c: any) => {
          const review = isReviewCase(c);
          return visitType === 'REVIEW' ? review : !review;
        });
      }

      setCases(list);
    } catch {
      setCases([]);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchReport();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const applyPreset = (preset: string) => {
    const now = new Date();
    let s = new Date();
    let e = new Date();

    switch (preset) {
      case 'today':
        s = now;
        e = now;
        break;
      case 'yesterday':
        s = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
        e = s;
        break;
      case 'last7':
        s = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);
        e = now;
        break;
      case 'last30':
        s = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29);
        e = now;
        break;
      case 'thisMonth':
        s = new Date(now.getFullYear(), now.getMonth(), 1);
        e = new Date(now.getFullYear(), now.getMonth() + 1, 0);
        break;
      case 'lastMonth':
        s = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        e = new Date(now.getFullYear(), now.getMonth(), 0);
        break;
    }

    const sIso = toIsoDate(s);
    const eIso = toIsoDate(e);
    setTempStart(sIso);
    setTempEnd(eIso);
    setStartDate(sIso);
    setEndDate(eIso);
    setIsDatePopupOpen(false);
  };

  const handleReset = () => {
    setRegNo('');
    setPatientName('');
    setPhone('');
    setDoctorId('');
    setDepartment('');
    setVisitType('ALL');
    setStatus('ALL');
    setStartDate(todayIso);
    setEndDate(todayIso);
    setTableFilter('');
    setCurrentPage(1);
  };

  const handleExportCsv = () => {
    if (cases.length === 0) return;

    const headers = [
      'S.No',
      'Reg No',
      'Token No',
      'Visit Date',
      'Visit Type',
      'UHID',
      'Patient Name',
      'Age',
      'Gender',
      'Department',
      'Doctor',
      'Relation Name',
      'Mobile',
      'Address',
    ];

    const rows = cases.map((c: any, index) => {
      const p = c.patient || {};
      const pAge = ageFromDob(p.dateOfBirth);
      const isReview = isReviewCase(c);
      const relData = p.emergencyContact as Record<string, string> | undefined;
      const doc = c.provider?.name || '—';
      const dept = c.provider?.department || c.provider?.specialization || 'OP';

      return [
        index + 1,
        `"${p.patientNumber || ''}"`,
        `"OP-${String(index + 1).padStart(2, '0')}"`,
        `"${formatVisitDate(c.createdAt)}"`,
        isReview ? 'REVIEW' : 'NEW',
        `"${p.id || ''}"`,
        `"${p.name || ''}"`,
        pAge != null ? `${pAge} Y` : '',
        p.gender || '',
        `"${dept}"`,
        `"${doc}"`,
        `"${relData?.name || ''}"`,
        `"${p.phone || ''}"`,
        `"${formatAddress(p.address).replace(/"/g, '""')}"`,
      ].join(',');
    });

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `OP_REPORT_${startDate}_TO_${endDate}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleCopy = () => {
    if (cases.length === 0) return;
    const header =
      'S.No\tReg No\tToken No\tVisit Date\tVisit Type\tPatient Name\tAge\tGender\tDepartment\tDoctor\tRelation Name\tMobile\tAddress';
    const rows = cases.map((c: any, idx) => {
      const p = c.patient || {};
      const pAge = ageFromDob(p.dateOfBirth);
      const isReview = isReviewCase(c);
      const relData = p.emergencyContact as Record<string, string> | undefined;
      const doc = c.provider?.name || '—';
      const dept = c.provider?.department || c.provider?.specialization || 'OP';
      return [
        idx + 1,
        p.patientNumber || '',
        `OP-${idx + 1}`,
        formatVisitDate(c.createdAt),
        isReview ? 'REVIEW' : 'NEW',
        p.name || '',
        pAge != null ? `${pAge} Y` : '',
        p.gender || '',
        dept,
        doc,
        relData?.name || '',
        p.phone || '',
        formatAddress(p.address),
      ].join('\t');
    });

    navigator.clipboard.writeText([header, ...rows].join('\n'));
    setCopySuccess(true);
    setTimeout(() => setCopySuccess(false), 2000);
  };

  const handlePrint = () => {
    window.print();
  };

  const filteredCases = useMemo(() => {
    if (!tableFilter.trim()) return cases;
    const q = tableFilter.toLowerCase().trim();
    return cases.filter((c: any) => {
      const pName = (c.patient?.name || '').toLowerCase();
      const pNum = (c.patient?.patientNumber || '').toLowerCase();
      const pPhone = (c.patient?.phone || '').toLowerCase();
      const doc = (c.provider?.name || '').toLowerCase();
      const dept = (c.provider?.department || c.provider?.specialization || '').toLowerCase();
      const addr = formatAddress(c.patient?.address).toLowerCase();
      const rel = ((c.patient?.emergencyContact as any)?.name || '').toLowerCase();
      return (
        pName.includes(q) ||
        pNum.includes(q) ||
        pPhone.includes(q) ||
        doc.includes(q) ||
        dept.includes(q) ||
        addr.includes(q) ||
        rel.includes(q)
      );
    });
  }, [cases, tableFilter]);

  const stats = useMemo(() => {
    let review = 0;
    const doctorSet = new Set<string>();
    for (const c of filteredCases as any[]) {
      if (isReviewCase(c)) review += 1;
      const name = c.provider?.name;
      if (name) doctorSet.add(name);
    }
    return {
      total: filteredCases.length,
      newVisits: filteredCases.length - review,
      reviewVisits: review,
      doctors: doctorSet.size,
    };
  }, [filteredCases]);

  const paginatedData = useMemo(() => {
    if (pageSize === 9999) return filteredCases;
    const start = (currentPage - 1) * pageSize;
    return filteredCases.slice(start, start + pageSize);
  }, [filteredCases, currentPage, pageSize]);

  const totalPages = pageSize === 9999 ? 1 : Math.ceil(filteredCases.length / pageSize) || 1;

  const rowsWithNumber = useMemo(
    () =>
      paginatedData.map((c, index) => ({
        c: c as any,
        rowNumber: pageSize === 9999 ? index + 1 : (currentPage - 1) * pageSize + index + 1,
      })),
    [paginatedData, currentPage, pageSize],
  );

  const groupedRows = useMemo(() => {
    const map = new Map<string, { c: any; rowNumber: number }[]>();
    for (const row of rowsWithNumber) {
      const key = doctorDisplay(row.c.provider?.name);
      const list = map.get(key) || [];
      list.push(row);
      map.set(key, list);
    }
    return Array.from(map.entries());
  }, [rowsWithNumber]);

  const visibleCount = Object.values(visibleColumns).filter(Boolean).length || 1;
  const activeFilterCount = [
    regNo.trim(),
    patientName.trim(),
    phone.trim(),
    doctorId,
    department,
    visitType !== 'ALL' ? visitType : '',
    status !== 'ALL' ? status : '',
  ].filter(Boolean).length;

  const renderRow = (c: any, rowNumber: number) => {
    const p = c.patient || {};
    const patientAge = ageFromDob(p.dateOfBirth);
    const review = isReviewCase(c);
    const relData = p.emergencyContact as Record<string, string> | undefined;
    const relName = relData?.name || '—';
    const docName = doctorDisplay(c.provider?.name);
    const dept = c.provider?.department || c.provider?.specialization || 'OP';
    const formattedAddr = formatAddress(p.address);

    return (
      <tr key={c.id} className="group border-b border-slate-100 transition-colors last:border-b-0 hover:bg-blue-50/40">
        {visibleColumns.sno && (
          <td className="whitespace-nowrap px-3 py-2.5 font-mono text-xs text-slate-400">{rowNumber}</td>
        )}
        {visibleColumns.regNo && (
          <td className="whitespace-nowrap px-3 py-2.5">
            <Link
              to={`/patients/${p.id}`}
              className="font-mono text-xs font-semibold text-blue-700 hover:underline"
              title="Open patient profile"
            >
              {p.patientNumber || '—'}
            </Link>
          </td>
        )}
        {visibleColumns.tokenNo && (
          <td className="whitespace-nowrap px-3 py-2.5 font-mono text-xs text-slate-500">
            OP-{String(rowNumber).padStart(2, '0')}
          </td>
        )}
        {visibleColumns.visitDate && (
          <td className="whitespace-nowrap px-3 py-2.5 text-xs text-slate-600">{formatVisitDate(c.createdAt)}</td>
        )}
        {visibleColumns.visitType && (
          <td className="whitespace-nowrap px-3 py-2.5">
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                review ? 'bg-violet-100 text-violet-700' : 'bg-emerald-100 text-emerald-700'
              }`}
            >
              {review ? <Repeat className="h-2.5 w-2.5" /> : <UserPlus className="h-2.5 w-2.5" />}
              {review ? 'Review' : 'New'}
            </span>
          </td>
        )}
        {visibleColumns.abhaId && (
          <td className="whitespace-nowrap px-3 py-2.5 font-mono text-xs text-slate-500">
            {p.id ? p.id.slice(-8).toUpperCase() : '—'}
          </td>
        )}
        {visibleColumns.name && (
          <td className="whitespace-nowrap px-3 py-2.5">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-blue-50 text-[10px] font-semibold text-blue-700">
                {initials(p.name)}
              </span>
              <span className="text-sm font-medium text-slate-900">{p.name || '—'}</span>
            </div>
          </td>
        )}
        {visibleColumns.age && (
          <td className="whitespace-nowrap px-3 py-2.5 text-xs text-slate-600">
            {patientAge != null ? `${patientAge} Y` : '—'}
          </td>
        )}
        {visibleColumns.gender && (
          <td className="whitespace-nowrap px-3 py-2.5 text-xs uppercase text-slate-600">
            {p.gender || '—'}
          </td>
        )}
        {visibleColumns.department && (
          <td className="whitespace-nowrap px-3 py-2.5 text-xs uppercase text-slate-600">{dept}</td>
        )}
        {visibleColumns.doctor && (
          <td className="whitespace-nowrap px-3 py-2.5 text-xs font-medium text-slate-800">{docName}</td>
        )}
        {visibleColumns.relationName && (
          <td className="whitespace-nowrap px-3 py-2.5 text-xs text-slate-600">{relName}</td>
        )}
        {visibleColumns.mobile && (
          <td className="whitespace-nowrap px-3 py-2.5 font-mono text-xs text-slate-700">{p.phone || '—'}</td>
        )}
        {visibleColumns.address && (
          <td className="max-w-[16rem] truncate px-3 py-2.5 text-xs text-slate-600" title={formattedAddr}>
            {formattedAddr || '—'}
          </td>
        )}
      </tr>
    );
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <FileCheck className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">OP Report</h1>
            <p className="text-sm text-gray-500">
              Outpatient visit register. Filter, view and export visits.
            </p>
          </div>
        </div>

        <div className="relative flex flex-wrap items-center gap-2">
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setTempStart(startDate);
                setTempEnd(endDate);
                setIsDatePopupOpen((p) => !p);
              }}
              className="inline-flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-medium text-gray-700 shadow-xs hover:border-blue-300 hover:text-blue-700"
            >
              <Calendar className="h-4 w-4 text-blue-600" />
              <span className="font-mono">
                {formatDateOnly(startDate)} to {formatDateOnly(endDate)}
              </span>
              <ChevronDown className="h-3.5 w-3.5 text-gray-400" />
            </button>

            {isDatePopupOpen && (
              <div className="absolute right-0 z-50 mt-2 w-80 space-y-3 rounded-xl border border-gray-200 bg-white p-4 text-xs shadow-xl">
                <div className="flex items-center justify-between border-b border-gray-100 pb-2">
                  <span className="text-xs font-semibold text-gray-800">Select date range</span>
                  <button
                    type="button"
                    onClick={() => setIsDatePopupOpen(false)}
                    className="text-gray-400 hover:text-gray-600"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  {DATE_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => applyPreset(preset.id)}
                      className="rounded-md border border-transparent px-2 py-1.5 text-left font-medium text-gray-700 hover:border-blue-100 hover:bg-blue-50 hover:text-blue-700"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                <div className="space-y-2 border-t border-gray-100 pt-3">
                  <span className="block text-[11px] font-semibold uppercase tracking-wide text-gray-500">
                    Custom range
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="mb-1 block text-[10px] font-medium text-gray-500">FROM</label>
                      <input
                        type="date"
                        value={tempStart}
                        onChange={(e) => setTempStart(e.target.value)}
                        className="input h-8 px-2 py-0 text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[10px] font-medium text-gray-500">TO</label>
                      <input
                        type="date"
                        value={tempEnd}
                        onChange={(e) => setTempEnd(e.target.value)}
                        className="input h-8 px-2 py-0 text-xs"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 border-t border-gray-100 pt-3">
                  <button
                    type="button"
                    onClick={() => setIsDatePopupOpen(false)}
                    className="rounded-md px-3 py-1.5 font-medium text-gray-600 hover:bg-gray-100"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setStartDate(tempStart);
                      setEndDate(tempEnd);
                      setIsDatePopupOpen(false);
                    }}
                    className="rounded-md bg-blue-600 px-4 py-1.5 font-semibold text-white hover:bg-blue-700"
                  >
                    Apply dates
                  </button>
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={fetchReport}
            disabled={isLoading}
            className="btn-primary px-4 py-2 text-xs"
          >
            {isLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
            Apply filters
          </button>
          <button type="button" onClick={handleReset} className="btn-secondary px-3 py-2 text-xs">
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="card flex items-center gap-3 p-4">
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
            <Users className="h-5 w-5" />
          </span>
          <div>
            <p className="text-xs text-gray-500">Total visits</p>
            <p className="text-xl font-bold text-gray-900">{stats.total}</p>
          </div>
        </div>
        <div className="card flex items-center gap-3 p-4">
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
            <UserPlus className="h-5 w-5" />
          </span>
          <div>
            <p className="text-xs text-gray-500">New visits</p>
            <p className="text-xl font-bold text-gray-900">{stats.newVisits}</p>
          </div>
        </div>
        <div className="card flex items-center gap-3 p-4">
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-violet-50 text-violet-600">
            <Repeat className="h-5 w-5" />
          </span>
          <div>
            <p className="text-xs text-gray-500">Review visits</p>
            <p className="text-xl font-bold text-gray-900">{stats.reviewVisits}</p>
          </div>
        </div>
        <div className="card flex items-center gap-3 p-4">
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
            <Stethoscope className="h-5 w-5" />
          </span>
          <div>
            <p className="text-xs text-gray-500">Doctors seen</p>
            <p className="text-xl font-bold text-gray-900">{stats.doctors}</p>
          </div>
        </div>
      </div>

      {/* Filter panel */}
      <div className="card p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-blue-600" />
            <h2 className="text-sm font-semibold text-gray-900">Filters</h2>
            {activeFilterCount > 0 && (
              <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700">
                {activeFilterCount} active
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => setFilterCollapsed((p) => !p)}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-gray-500 hover:bg-gray-100 hover:text-gray-700"
          >
            <Eye className="h-3.5 w-3.5" />
            {filterCollapsed ? 'Show filters' : 'Hide filters'}
            <ChevronDown className={`h-3.5 w-3.5 transition-transform ${filterCollapsed ? '-rotate-90' : ''}`} />
          </button>
        </div>

        {!filterCollapsed && (
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="label text-xs text-gray-500">Reg No</label>
              <input
                type="text"
                placeholder="For example P000112"
                value={regNo}
                onChange={(e) => setRegNo(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && fetchReport()}
                className="input font-mono text-sm"
              />
            </div>

            <div>
              <label className="label text-xs text-gray-500">Patient name</label>
              <input
                type="text"
                placeholder="Search patient name"
                value={patientName}
                onChange={(e) => setPatientName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && fetchReport()}
                className="input text-sm"
              />
            </div>

            <div>
              <label className="label text-xs text-gray-500">Mobile</label>
              <input
                type="text"
                placeholder="Mobile number"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && fetchReport()}
                className="input font-mono text-sm"
              />
            </div>

            <div>
              <label className="label text-xs text-gray-500">Doctor</label>
              <select
                value={doctorId}
                onChange={(e) => setDoctorId(e.target.value)}
                className="input text-sm"
              >
                <option value="">All doctors</option>
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {doctorDisplay(d.name)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="label text-xs text-gray-500">Department</label>
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="input text-sm"
              >
                <option value="">All departments</option>
                <option value="ENT">ENT</option>
                <option value="AUDIOLOGY">Audiology</option>
                <option value="SPEECH">Speech therapy</option>
                <option value="GENERAL">General medicine</option>
                <option value="PAEDIATRICS">Paediatrics</option>
              </select>
            </div>

            <div>
              <label className="label text-xs text-gray-500">Visit type</label>
              <select
                value={visitType}
                onChange={(e) => setVisitType(e.target.value as 'ALL' | 'NEW' | 'REVIEW')}
                className="input text-sm"
              >
                <option value="ALL">All visit types</option>
                <option value="NEW">New</option>
                <option value="REVIEW">Review</option>
              </select>
            </div>

            <div>
              <label className="label text-xs text-gray-500">Case status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as 'ALL' | 'OPEN' | 'CLOSED')}
                className="input text-sm"
              >
                <option value="ALL">All statuses</option>
                <option value="OPEN">Open</option>
                <option value="CLOSED">Closed</option>
              </select>
            </div>

            <div className="flex items-end">
              <p className="w-full rounded-lg bg-slate-50 px-3 py-2 text-xs leading-relaxed text-slate-600">
                Showing <strong className="text-slate-900">{filteredCases.length}</strong> visits
                <br />
                <span className="font-mono text-[11px]">
                  {formatDateOnly(startDate)} – {formatDateOnly(endDate)}
                </span>
                <br />
                Press Enter in a field to run the search.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Table card */}
      <div className="card overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-gray-100 p-3 sm:p-4">
          <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder="Search in the loaded visits..."
                value={tableFilter}
                onChange={(e) => {
                  setTableFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="input w-full pl-9 text-sm"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <button
                type="button"
                onClick={handlePrint}
                className="btn-secondary px-3 py-1.5 text-xs"
                title="Print report"
              >
                <Printer className="h-3.5 w-3.5 text-blue-600" />
                Print
              </button>

              <button
                type="button"
                onClick={handleCopy}
                className="btn-secondary px-3 py-1.5 text-xs"
                title="Copy table to clipboard"
              >
                {copySuccess ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <Copy className="h-3.5 w-3.5 text-amber-600" />
                )}
                {copySuccess ? 'Copied' : 'Copy'}
              </button>

              <button
                type="button"
                onClick={handleExportCsv}
                className="btn-secondary px-3 py-1.5 text-xs"
                title="Export to Excel or CSV"
              >
                <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
                Excel
              </button>

              <button
                type="button"
                onClick={handlePrint}
                className="btn-secondary px-3 py-1.5 text-xs"
                title="Save as PDF"
              >
                <FileText className="h-3.5 w-3.5 text-rose-600" />
                PDF
              </button>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setIsColMenuOpen((p) => !p)}
                  className="btn-secondary px-3 py-1.5 text-xs"
                >
                  <Columns className="h-3.5 w-3.5 text-indigo-600" />
                  Columns
                </button>

                {isColMenuOpen && (
                  <div className="absolute right-0 z-50 mt-1 max-h-80 w-56 space-y-0.5 overflow-y-auto rounded-xl border border-gray-200 bg-white p-2 text-xs shadow-xl">
                    <div className="flex items-center justify-between border-b border-gray-100 px-1 pb-1.5 font-semibold text-gray-700">
                      <span>Show columns</span>
                      <button
                        type="button"
                        onClick={() => setIsColMenuOpen(false)}
                        className="text-gray-400 hover:text-gray-600"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    {Object.keys(visibleColumns).map((col) => (
                      <label
                        key={col}
                        className="flex cursor-pointer items-center gap-2 rounded-md px-1.5 py-1 hover:bg-gray-50"
                      >
                        <input
                          type="checkbox"
                          checked={visibleColumns[col]}
                          onChange={(e) =>
                            setVisibleColumns((prev) => ({ ...prev, [col]: e.target.checked }))
                          }
                          className="rounded text-blue-600"
                        />
                        <span>{COLUMN_LABELS[col] || col}</span>
                      </label>
                    ))}
                  </div>
                )}
              </div>

              <label className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs text-gray-600">
                Rows
                <select
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setCurrentPage(1);
                  }}
                  className="bg-transparent font-semibold text-gray-800 focus:outline-none"
                >
                  <option value={10}>10</option>
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                  <option value={100}>100</option>
                  <option value={9999}>All</option>
                </select>
              </label>

              <button
                type="button"
                onClick={() => setGroupByDoctor((p) => !p)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  groupByDoctor
                    ? 'bg-blue-600 text-white'
                    : 'border border-gray-200 bg-white text-gray-600 hover:border-blue-300 hover:text-blue-700'
                }`}
              >
                <Users className="h-3.5 w-3.5" />
                Group by doctor
              </button>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table ref={tableRef} className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                {visibleColumns.sno && <th className="whitespace-nowrap px-3 py-3">S. No</th>}
                {visibleColumns.regNo && <th className="whitespace-nowrap px-3 py-3">Reg No</th>}
                {visibleColumns.tokenNo && <th className="whitespace-nowrap px-3 py-3">Token No</th>}
                {visibleColumns.visitDate && <th className="whitespace-nowrap px-3 py-3">Visit date</th>}
                {visibleColumns.visitType && <th className="whitespace-nowrap px-3 py-3">Visit type</th>}
                {visibleColumns.abhaId && <th className="whitespace-nowrap px-3 py-3">ABHA ID / UHID</th>}
                {visibleColumns.name && <th className="whitespace-nowrap px-3 py-3">Patient name</th>}
                {visibleColumns.age && <th className="whitespace-nowrap px-3 py-3">Age</th>}
                {visibleColumns.gender && <th className="whitespace-nowrap px-3 py-3">Gender</th>}
                {visibleColumns.department && <th className="whitespace-nowrap px-3 py-3">Department</th>}
                {visibleColumns.doctor && <th className="whitespace-nowrap px-3 py-3">Doctor</th>}
                {visibleColumns.relationName && (
                  <th className="whitespace-nowrap px-3 py-3">Father / Spouse name</th>
                )}
                {visibleColumns.mobile && <th className="whitespace-nowrap px-3 py-3">Mobile</th>}
                {visibleColumns.address && <th className="whitespace-nowrap px-3 py-3">Address</th>}
              </tr>
            </thead>

            <tbody>
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={`skeleton-${i}`} className="border-b border-slate-100">
                    <td colSpan={visibleCount} className="px-3 py-3">
                      <div className="h-4 w-full animate-pulse rounded bg-slate-100" />
                    </td>
                  </tr>
                ))
              ) : rowsWithNumber.length === 0 ? (
                <tr>
                  <td colSpan={visibleCount} className="px-4 py-16 text-center">
                    <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                      <Search className="h-5 w-5" />
                    </div>
                    <p className="text-sm font-medium text-slate-700">No OP visits found</p>
                    <p className="mt-1 text-xs text-slate-500">
                      No visits match the selected dates ({formatDateOnly(startDate)} to{' '}
                      {formatDateOnly(endDate)}) and filters.
                    </p>
                    <button
                      type="button"
                      onClick={handleReset}
                      className="btn-secondary mt-4 px-3 py-1.5 text-xs"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Clear filters
                    </button>
                  </td>
                </tr>
              ) : groupByDoctor ? (
                groupedRows.map(([doctor, rows]) => (
                  <Fragment key={doctor}>
                    <tr className="bg-slate-100/70">
                      <td
                        colSpan={visibleCount}
                        className="px-3 py-2 text-[11px] font-semibold uppercase tracking-wide text-slate-600"
                      >
                        {doctor}
                        <span className="ml-2 font-normal text-slate-500">
                          {rows.length} visit{rows.length === 1 ? '' : 's'}
                        </span>
                      </td>
                    </tr>
                    {rows.map(({ c, rowNumber }) => renderRow(c, rowNumber))}
                  </Fragment>
                ))
              ) : (
                rowsWithNumber.map(({ c, rowNumber }) => renderRow(c, rowNumber))
              )}
            </tbody>
          </table>
        </div>

        {filteredCases.length > 0 && (
          <div className="flex flex-col items-center justify-between gap-2 border-t border-gray-100 bg-gray-50/70 px-4 py-3 text-xs text-gray-600 sm:flex-row">
            <span>
              Showing{' '}
              <strong className="text-gray-800">
                {pageSize === 9999 ? 1 : Math.min((currentPage - 1) * pageSize + 1, filteredCases.length)}
              </strong>{' '}
              to{' '}
              <strong className="text-gray-800">
                {pageSize === 9999 ? filteredCases.length : Math.min(currentPage * pageSize, filteredCases.length)}
              </strong>{' '}
              of <strong className="text-gray-800">{filteredCases.length}</strong> visits
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={currentPage === 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="btn-secondary px-3 py-1 text-xs disabled:opacity-40"
              >
                Previous
              </button>
              <span className="px-1 font-medium">
                Page {currentPage} of {totalPages}
              </span>
              <button
                type="button"
                disabled={currentPage === totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="btn-secondary px-3 py-1 text-xs disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
