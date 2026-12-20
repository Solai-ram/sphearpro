import { useMemo, useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '../../lib/cn';
import { EmptyState } from './EmptyState';
import { TableSkeleton } from './Skeleton';

export interface DataTableColumn<T> {
  id: string;
  header: ReactNode;
  align?: 'left' | 'center' | 'right';
  className?: string;
  headerClassName?: string;
  sortable?: boolean;
  sortValue?: (row: T) => string | number | null | undefined;
  render: (row: T, index: number) => ReactNode;
}

export interface DataTableProps<T> {
  data: T[];
  columns: DataTableColumn<T>[];
  rowKey: (row: T, index: number) => string;
  loading?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyIcon?: ReactNode;
  emptyAction?: ReactNode;
  onRowClick?: (row: T) => void;
  toolbar?: ReactNode;
  footer?: ReactNode;
  pageSize?: number;
  dense?: boolean;
  stickyHeader?: boolean;
  className?: string;
}

export function DataTable<T>({
  data,
  columns,
  rowKey,
  loading = false,
  emptyTitle = 'No records found',
  emptyDescription = 'Try adjusting your search or filter criteria.',
  emptyIcon,
  emptyAction,
  onRowClick,
  toolbar,
  footer,
  pageSize = 0,
  dense = false,
  stickyHeader = true,
  className,
}: DataTableProps<T>) {
  const [sortCol, setSortCol] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);

  const sorted = useMemo(() => {
    if (!sortCol) return data;
    const col = columns.find((c) => c.id === sortCol);
    if (!col?.sortValue) return data;
    return [...data].sort((a, b) => {
      const av = col.sortValue!(a);
      const bv = col.sortValue!(b);
      if (av == null && bv == null) return 0;
      if (av == null) return 1;
      if (bv == null) return -1;
      const cmp =
        typeof av === 'number' && typeof bv === 'number'
          ? av - bv
          : String(av).localeCompare(String(bv), undefined, { numeric: true, sensitivity: 'base' });
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [data, columns, sortCol, sortDir]);

  const totalPages = pageSize > 0 ? Math.max(1, Math.ceil(sorted.length / pageSize)) : 1;
  const safePage = Math.min(page, totalPages);
  const visible = pageSize > 0 ? sorted.slice((safePage - 1) * pageSize, safePage * pageSize) : sorted;

  const toggleSort = (colId: string) => {
    if (sortCol === colId) {
      if (sortDir === 'asc') setSortDir('desc');
      else {
        setSortCol(null);
        setSortDir('asc');
      }
    } else {
      setSortCol(colId);
      setSortDir('asc');
    }
    setPage(1);
  };

  if (loading) {
    return <TableSkeleton rows={6} cols={Math.min(Math.max(columns.length, 3), 7)} />;
  }

  return (
    <div className={cn('card overflow-hidden', className)}>
      {toolbar && (
        <div
          className="px-4 py-3 border-b flex flex-wrap items-center justify-between gap-2"
          style={{ borderColor: 'var(--border)' }}
        >
          {toolbar}
        </div>
      )}

      {visible.length === 0 ? (
        <EmptyState
          icon={emptyIcon}
          title={emptyTitle}
          description={emptyDescription}
          action={emptyAction}
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead
              className={cn(stickyHeader && 'sticky top-0 z-10')}
              style={{ background: 'var(--surface-muted)' }}
            >
              <tr className="border-b" style={{ borderColor: 'var(--border)' }}>
                {columns.map((col) => {
                  const alignCls =
                    col.align === 'right'
                      ? 'text-right justify-end'
                      : col.align === 'center'
                        ? 'text-center justify-center'
                        : 'text-left justify-start';
                  const activeSort = sortCol === col.id;
                  return (
                    <th
                      key={col.id}
                      className={cn(
                        'px-3.5 text-[11px] font-semibold uppercase tracking-wider whitespace-nowrap',
                        dense ? 'py-2' : 'py-2.5',
                        col.align === 'right' && 'text-right',
                        col.align === 'center' && 'text-center',
                        col.headerClassName,
                      )}
                      style={{ color: 'var(--muted)' }}
                    >
                      {col.sortable && col.sortValue ? (
                        <button
                          type="button"
                          onClick={() => toggleSort(col.id)}
                          className={cn('inline-flex items-center gap-1 hover:opacity-100 transition-opacity', alignCls)}
                          style={{ color: activeSort ? 'var(--text)' : 'var(--muted)' }}
                        >
                          <span>{col.header}</span>
                          {activeSort ? (
                            sortDir === 'asc' ? (
                              <ArrowUp className="w-3 h-3" />
                            ) : (
                              <ArrowDown className="w-3 h-3" />
                            )
                          ) : (
                            <ArrowUpDown className="w-3 h-3 opacity-50" />
                          )}
                        </button>
                      ) : (
                        col.header
                      )}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--border)' }}>
              {visible.map((row, idx) => (
                <tr
                  key={rowKey(row, idx)}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  className={cn(
                    'transition-colors hover:bg-[var(--surface-muted)]',
                    onRowClick && 'cursor-pointer',
                  )}
                >
                  {columns.map((col) => (
                    <td
                      key={col.id}
                      className={cn(
                        'px-3.5',
                        dense ? 'py-2 text-xs' : 'py-2.5 text-[13px]',
                        col.align === 'right' && 'text-right tnum',
                        col.align === 'center' && 'text-center',
                        col.className,
                      )}
                      style={{ color: 'var(--text)' }}
                    >
                      {col.render(row, idx)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
            {footer && (
              <tfoot
                className="border-t font-semibold text-xs"
                style={{ background: 'var(--surface-muted)', borderColor: 'var(--border)' }}
              >
                {footer}
              </tfoot>
            )}
          </table>
        </div>
      )}

      {pageSize > 0 && sorted.length > pageSize && (
        <div
          className="px-4 py-2.5 border-t flex items-center justify-between gap-2 text-xs"
          style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}
        >
          <span className="tnum">
            Showing {(safePage - 1) * pageSize + 1}–{Math.min(safePage * pageSize, sorted.length)} of {sorted.length}
          </span>
          <div className="inline-flex items-center gap-1.5">
            <button
              type="button"
              className="btn-secondary py-1 px-2 text-xs min-h-0 h-7"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              aria-label="Previous page"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="tnum px-2 font-medium" style={{ color: 'var(--text)' }}>
              {safePage} / {totalPages}
            </span>
            <button
              type="button"
              className="btn-secondary py-1 px-2 text-xs min-h-0 h-7"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              aria-label="Next page"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

