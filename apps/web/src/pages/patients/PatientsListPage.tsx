import { useState, useCallback, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search, Filter, Loader2, ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react';
import {
  ColumnDef,
  flexRender,
  createCoreRowModel,
  createSortedRowModel,
  createPaginatedRowModel,
  useTable,
  SortingState,
  PaginationState,
  tableFeatures,
  rowSortingFeature,
  rowPaginationFeature,
  stockFeatures,
} from '@tanstack/react-table';
import type { Patient } from '@his-lite/shared-types';
import { fetchApi } from '../../lib/api';
import { ageFromDob } from '../../lib/age';
import { formatDate } from '../../lib/format';

interface PatientsListResponse {
  data: Patient[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

const features = tableFeatures({
  ...stockFeatures,
  rowSortingFeature,
  rowPaginationFeature,
  coreRowModel: createCoreRowModel(),
  sortedRowModel: createSortedRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
});

type PatientsTableFeatures = typeof features;

export function PatientsListPage() {
  const [searchParams] = useSearchParams();
  const [patients, setPatients] = useState<Patient[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit] = useState(20);
  const [searchInput, setSearchInput] = useState(searchParams.get('search') || '');
  const [activeSearch, setActiveSearch] = useState(searchParams.get('search') || '');
  const [genderFilter, setGenderFilter] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [sorting, setSorting] = useState<SortingState>([]);
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: page - 1, pageSize: limit });

  const loadPatients = useCallback(async (targetPage = page, targetSearch = activeSearch, targetGender = genderFilter) => {
    setIsLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (targetPage) params.append('page', String(targetPage));
      if (limit) params.append('limit', String(limit));
      if (targetSearch.trim()) params.append('search', targetSearch.trim());
      if (targetGender) params.append('gender', targetGender);

      const response = await fetchApi<PatientsListResponse>(`/patients?${params.toString()}`);
      setPatients(response.data);
      setTotal(response.meta.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load patients');
    } finally {
      setIsLoading(false);
    }
  }, [page, limit, activeSearch, genderFilter]);

  useEffect(() => {
    loadPatients(page, activeSearch, genderFilter);
  }, [page, activeSearch, genderFilter]);

  const columns: ColumnDef<PatientsTableFeatures, Patient, any>[] = [
    {
      accessorKey: 'patientNumber',
      header: 'Patient #',
      cell: ({ row }) => <span className="font-mono text-sm">{row.getValue('patientNumber')}</span>,
    },
    {
      accessorKey: 'name',
      header: 'Name',
      cell: ({ row }) => (
        <Link to={`/patients/${row.original.id}`} className="font-medium text-blue-600 hover:text-blue-500">
          {row.getValue('name')}
        </Link>
      ),
    },
    {
      accessorKey: 'dateOfBirth',
      header: 'Age',
      cell: ({ row }) => {
        const age = ageFromDob(row.original.dateOfBirth);
        return <span className="text-sm font-medium text-gray-800">{age != null ? `${age} yrs` : '—'}</span>;
      },
    },
    {
      accessorKey: 'gender',
      header: 'Gender',
    },
    {
      accessorKey: 'phone',
      header: 'Phone',
      cell: ({ row }) => row.original.phone || '—',
    },
    {
      accessorKey: 'email',
      header: 'Email',
      cell: ({ row }) => row.original.email || '—',
    },
    {
      accessorKey: 'createdAt',
      header: 'Registered',
      cell: ({ row }) => formatDate(row.getValue('createdAt') as string),
    },
    {
      id: 'actions',
      header: 'Actions',
      cell: ({ row }) => (
        <div className="flex items-center gap-3 whitespace-nowrap">
          <Link
            to={`/patients/${row.original.id}/history`}
            className="text-xs font-medium text-blue-600 hover:underline"
          >
            Full history
          </Link>
        </div>
      ),
    },
  ];

  const table = useTable<PatientsTableFeatures, Patient>({
    features,
    data: patients,
    columns,
    state: { sorting, pagination },
    onSortingChange: setSorting,
    onPaginationChange: setPagination,
    manualPagination: true,
    pageCount: Math.ceil(total / limit),
  });

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setActiveSearch(searchInput);
    setPage(1);
    loadPatients(1, searchInput, genderFilter);
  };

  const handleGenderChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    setGenderFilter(val);
    setPage(1);
    loadPatients(1, activeSearch, val);
  };

  const resetFilters = () => {
    setSearchInput('');
    setActiveSearch('');
    setGenderFilter('');
    setPage(1);
    loadPatients(1, '', '');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Patients</h1>
          <p className="text-gray-500">Manage and view registered patient directory</p>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-red-700 flex items-center gap-2">
          <Loader2 className="w-5 h-5 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Filters */}
      <div className="card p-4 space-y-4">
        <form onSubmit={handleSearch} className="flex flex-col lg:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search patients by name, phone, or patient #..."
              className="input pl-10"
            />
          </div>

          <select
            value={genderFilter}
            onChange={handleGenderChange}
            className="input lg:w-48"
          >
            <option value="">All Genders</option>
            <option value="MALE">Male</option>
            <option value="FEMALE">Female</option>
            <option value="OTHER">Other</option>
            <option value="UNKNOWN">Unknown</option>
          </select>

          <button type="submit" className="btn-primary flex items-center justify-center gap-1.5 px-5">
            <Filter className="w-4 h-4" />
            Filter
          </button>

          {(searchInput || activeSearch || genderFilter) && (
            <button type="button" onClick={resetFilters} className="btn-ghost flex items-center gap-1">
              <RotateCcw className="w-4 h-4" />
              Reset
            </button>
          )}
        </form>
      </div>

      {/* List */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
              {table.getHeaderGroups().map((headerGroup) => (
                <tr key={headerGroup.id}>
                  {headerGroup.headers.map((header) => (
                    <th
                      key={header.id}
                      className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider cursor-pointer hover:bg-gray-100 select-none"
                      onClick={header.column.getToggleSortingHandler()}
                      style={{ width: header.getSize() }}
                    >
                      <div className="flex items-center gap-2">
                        {flexRender(header.column.columnDef.header, header.getContext())}
                        {header.column.getIsSorted() === 'asc' && <span className="text-xs">▲</span>}
                        {header.column.getIsSorted() === 'desc' && <span className="text-xs">▼</span>}
                      </div>
                    </th>
                  ))}
                </tr>
              ))}
            </thead>
            <tbody className="divide-y divide-gray-200">
              {table.getRowModel().rows.length === 0 ? (
                <tr>
                  <td colSpan={columns.length} className="px-4 py-12 text-center text-gray-500">
                    No patients found
                  </td>
                </tr>
              ) : (
                table.getRowModel().rows.map((row) => (
                  <tr key={row.id} className="hover:bg-gray-50 transition-colors">
                    {row.getVisibleCells().map((cell) => (
                      <td key={cell.id} className="px-4 py-3 text-sm text-gray-900">
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {!isLoading && total > limit && (
          <div className="px-4 py-3 border-t border-gray-200 flex items-center justify-between">
            <div className="text-sm text-gray-500">
              Showing {pagination.pageIndex * pagination.pageSize + 1} to{' '}
              {Math.min((pagination.pageIndex + 1) * pagination.pageSize, total)} of {total}
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => table.previousPage()}
                disabled={!table.getCanPreviousPage()}
                className="btn-outline p-2 disabled:opacity-50"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-sm text-gray-600">Page {page}</span>
              <button
                onClick={() => table.nextPage()}
                disabled={!table.getCanNextPage()}
                className="btn-outline p-2 disabled:opacity-50"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}