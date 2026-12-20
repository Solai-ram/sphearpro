import { useEffect, useState } from 'react';
import { AlertCircle, GripVertical, Loader2, Save, SlidersHorizontal } from 'lucide-react';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { dashboardApi, type DashboardLayoutItem } from '../../services/dashboard';
import { CardSkeleton, PageHeader, StatusBadge, toast } from '../../components/ui';

function SortableWidget({
  item,
  onToggle,
}: {
  item: DashboardLayoutItem;
  onToggle: (id: string) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: item.widgetId });
  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        borderColor: isDragging ? 'var(--primary)' : 'var(--border)',
      }}
      className={`card px-3.5 py-3 flex items-center gap-3 transition-opacity ${item.isVisible ? '' : 'opacity-60'} ${isDragging ? 'shadow-lg z-10' : ''}`}
    >
      <button
        type="button"
        className="p-1 rounded-md cursor-grab active:cursor-grabbing hover:bg-[var(--surface-muted)]"
        style={{ color: 'var(--muted)' }}
        aria-label={`Reorder ${item.title}`}
        {...attributes}
        {...listeners}
      >
        <GripVertical className="w-4 h-4" />
      </button>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <p className="text-sm font-semibold truncate" style={{ color: 'var(--text)' }}>{item.title}</p>
          <StatusBadge tone="neutral">{item.category}</StatusBadge>
        </div>
        <p className="text-[11px] font-mono mt-0.5 truncate" style={{ color: 'var(--muted)' }}>{item.key}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={item.isVisible}
        onClick={() => onToggle(item.widgetId)}
        className="relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors"
        style={{ background: item.isVisible ? 'var(--primary)' : 'var(--border)' }}
        aria-label={`Toggle ${item.title} visibility`}
      >
        <span
          className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow transition ${
            item.isVisible ? 'translate-x-4' : 'translate-x-0'
          }`}
        />
      </button>
    </div>
  );
}

export function DashboardBuilderPage() {
  const [items, setItems] = useState<DashboardLayoutItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const load = async () => {
    setIsLoading(true);
    setError(null);
    try {
      setItems(await dashboardApi.getLayout());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load layout');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const onDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    setItems((current) => {
      const oldIndex = current.findIndex((item) => item.widgetId === active.id);
      const newIndex = current.findIndex((item) => item.widgetId === over.id);
      return arrayMove(current, oldIndex, newIndex);
    });
  };

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const payload = items.map((item, index) => ({
        widgetId: item.widgetId,
        positionX: index % 4,
        positionY: Math.floor(index / 4),
        isVisible: item.isVisible,
      }));
      const next = (await dashboardApi.saveLayout(payload)) as DashboardLayoutItem[];
      if (Array.isArray(next)) setItems(next);
      toast.success('Dashboard layout saved', 'Your widget order and visibility have been updated.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save layout';
      setError(msg);
      toast.error('Could not save layout', msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-4 ui-fade-in">
      <PageHeader
        backTo="/dashboard"
        icon={<SlidersHorizontal className="w-4 h-4" />}
        title="Dashboard builder"
        subtitle="Drag widgets to reorder and toggle visibility for your personal workspace."
        actions={
          <button type="button" className="btn-primary text-sm" disabled={saving || isLoading} onClick={save}>
            {saving ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <Save className="w-4 h-4 mr-1.5" />}
            {saving ? 'Saving…' : 'Save layout'}
          </button>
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
        <CardSkeleton rows={6} />
      ) : (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={items.map((item) => item.widgetId)} strategy={verticalListSortingStrategy}>
            <div className="space-y-2">
              {items.map((item) => (
                <SortableWidget
                  key={item.widgetId}
                  item={item}
                  onToggle={(id) =>
                    setItems((current) =>
                      current.map((row) =>
                        row.widgetId === id ? { ...row, isVisible: !row.isVisible } : row,
                      ),
                    )
                  }
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>
      )}
    </div>
  );
}
