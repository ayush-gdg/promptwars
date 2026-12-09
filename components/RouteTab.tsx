'use client';

import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bike,
  Bus,
  Car,
  Footprints,
  MapPin,
  Pencil,
  Plane,
  Plus,
  TrainFront,
  Trash2,
} from 'lucide-react';
import { api } from '@/lib/client';
import { DateTimeField } from './DateField';
import type { Stop, TravelMode, Trip } from '@/lib/types';
import {
  Button,
  ConfirmDialog,
  EmptyState,
  Field,
  SelectField,
  Sheet,
  TextArea,
  useToast,
} from './ui';

const MODES: Array<{
  value: TravelMode;
  label: string;
  icon: typeof Car;
  line: string;
}> = [
  {
    value: 'train',
    label: 'Train',
    icon: TrainFront,
    line: '4px double var(--md-sys-color-primary)',
  },
  {
    value: 'car',
    label: 'Car / Cab',
    icon: Car,
    line: '3px dashed var(--md-sys-color-primary)',
  },
  {
    value: 'bus',
    label: 'Bus',
    icon: Bus,
    line: '4px solid var(--md-sys-color-primary)',
  },
  {
    value: 'flight',
    label: 'Flight',
    icon: Plane,
    line: '3px solid var(--md-sys-color-secondary)',
  },
  {
    value: 'bike',
    label: 'Bike',
    icon: Bike,
    line: '3px dashed var(--md-sys-color-tertiary)',
  },
  {
    value: 'walk',
    label: 'Walk',
    icon: Footprints,
    line: '3px dotted var(--md-sys-color-outline)',
  },
];

type FormState = {
  name: string;
  position: number; // insertion index or index of edited stop
  arrivalAt: string;
  departureAt: string;
  stayDuration: string;
  notes: string;
  modeToNext: TravelMode | '';
};

const emptyForm: FormState = {
  name: '',
  position: 0,
  arrivalAt: '',
  departureAt: '',
  stayDuration: '',
  notes: '',
  modeToNext: 'train',
};

/** Human duration between two local date-time strings, e.g. "2 days 4 hours". */
function durationLabel(arrivalAt: string, departureAt: string): string | null {
  if (!arrivalAt || !departureAt) return null;
  const start = new Date(arrivalAt);
  const end = new Date(departureAt);
  if (
    Number.isNaN(start.getTime()) ||
    Number.isNaN(end.getTime()) ||
    end <= start
  )
    return null;
  const minutes = Math.round((end.getTime() - start.getTime()) / 60000);
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const mins = minutes % 60;
  const parts: string[] = [];
  if (days) parts.push(`${days} day${days === 1 ? '' : 's'}`);
  if (hours) parts.push(`${hours} hour${hours === 1 ? '' : 's'}`);
  if (!days && mins) parts.push(`${mins} min${mins === 1 ? '' : 's'}`);
  return parts.join(' ') || '0 min';
}

function toInput(value: string | null): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

export function RouteTab({
  trip,
  stops,
  refresh,
}: {
  trip: Trip;
  stops: Stop[];
  refresh: () => void;
}) {
  const toast = useToast();
  const [editing, setEditing] = useState<Stop | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Stop | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [busy, setBusy] = useState(false);

  const mapUrl = useMemo(() => {
    if (stops.length < 2) return null;
    const origin = encodeURIComponent(stops[0].name);
    const destination = encodeURIComponent(stops[stops.length - 1].name);
    const waypoints = stops
      .slice(1, -1)
      .map((s) => encodeURIComponent(s.name))
      .join('|');
    return `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${destination}${
      waypoints ? `&waypoints=${waypoints}` : ''
    }&travelmode=driving`;
  }, [stops]);

  const openAdd = () => {
    setEditing(null);
    // Keep the seeded destination as the last entry: new stops go before it.
    setForm({
      ...emptyForm,
      position: stops.length >= 2 ? stops.length - 1 : stops.length,
    });
    setSheetOpen(true);
  };
  const openEdit = (stop: Stop) => {
    setEditing(stop);
    setSheetOpen(true);
    setForm({
      name: stop.name,
      position: stop.position,
      arrivalAt: toInput(stop.arrival_at),
      departureAt: toInput(stop.departure_at),
      stayDuration: stop.stay_duration ?? '',
      notes: stop.notes ?? '',
      modeToNext: stop.mode_to_next ?? '',
    });
  };

  const setTime = (key: 'arrivalAt' | 'departureAt', next: string) => {
    setForm((current) => {
      const updated = { ...current, [key]: next };
      const computed = durationLabel(updated.arrivalAt, updated.departureAt);
      return computed ? { ...updated, stayDuration: computed } : updated;
    });
  };

  const save = async () => {
    if (!form.name.trim()) {
      toast('Stop name is required', 'error');
      return;
    }
    setBusy(true);
    try {
      const payload = {
        name: form.name,
        position: form.position,
        arrivalAt: form.arrivalAt
          ? new Date(form.arrivalAt).toISOString()
          : null,
        departureAt: form.departureAt
          ? new Date(form.departureAt).toISOString()
          : null,
        stayDuration: form.stayDuration || null,
        notes: form.notes || null,
        modeToNext: form.modeToNext || null,
      };
      if (editing) {
        await api(
          `/api/trips/${trip.id}/stops/${editing.id}`,
          { method: 'PATCH', body: JSON.stringify(payload) },
          trip.id,
        );
        toast('Stop updated');
      } else {
        await api(
          `/api/trips/${trip.id}/stops`,
          { method: 'POST', body: JSON.stringify(payload) },
          trip.id,
        );
        toast('Stop added for everyone');
      }
      setEditing(null);
      setSheetOpen(false);
      refresh();
    } catch (error) {
      toast((error as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const remove = async (stop: Stop) => {
    try {
      await api(
        `/api/trips/${trip.id}/stops/${stop.id}`,
        { method: 'DELETE' },
        trip.id,
      );
      toast('Stop removed');
      refresh();
    } catch (error) {
      toast((error as Error).message, 'error');
    }
  };

  const move = async (stop: Stop, delta: number) => {
    try {
      await api(
        `/api/trips/${trip.id}/stops/${stop.id}`,
        {
          method: 'PATCH',
          body: JSON.stringify({ position: stop.position + delta }),
        },
        trip.id,
      );
      refresh();
    } catch (error) {
      toast((error as Error).message, 'error');
    }
  };

  return (
    <section>
      <div className="section-head">
        <h2>Route</h2>
        <span className="stamp">{stops.length} STOPS</span>
        <Button size="small" onClick={openAdd}>
          <Plus size={14} /> Add stop
        </Button>
        {mapUrl && (
          <a className="tag" href={mapUrl} target="_blank" rel="noreferrer">
            <MapPin size={12} /> Map
          </a>
        )}
      </div>

      {stops.length === 0 ? (
        <EmptyState
          title="No stops yet"
          action={<Button onClick={openAdd}>Add the first stop</Button>}
        >
          Build the route one station at a time. Every traveller sees the same
          itinerary.
        </EmptyState>
      ) : (
        <ol className="m-0 list-none p-0">
          {stops.map((stop, index) => {
            const mode = MODES.find((m) => m.value === stop.mode_to_next);
            const ModeIcon = mode?.icon;
            return (
              <li key={stop.id}>
                <div className="row-in relative pb-6 pl-9">
                  {index < stops.length - 1 && (
                    <span
                      className="absolute top-4 bottom-[-12px] left-[7px]"
                      style={{
                        borderLeft:
                          mode?.line ??
                          '2px dashed var(--md-sys-color-outline-variant)',
                      }}
                      aria-hidden="true"
                    />
                  )}
                  <span
                    className="num absolute top-[3px] left-0 flex items-center justify-center"
                    style={{
                      width: 16,
                      height: 16,
                      borderRadius: '50%',
                      background:
                        index === 0 || index === stops.length - 1
                          ? 'var(--md-sys-color-primary)'
                          : 'var(--md-sys-color-surface)',
                      border: '2px solid var(--md-sys-color-primary)',
                      color:
                        index === 0 || index === stops.length - 1
                          ? 'var(--md-sys-color-on-primary)'
                          : 'var(--md-sys-color-primary)',
                      fontSize: 8,
                    }}
                  >
                    {index + 1}
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="display m-0 text-2xl">{stop.name}</h3>
                    <span className="tag">
                      {stop.position === 0
                        ? 'origin'
                        : stop.position === stops.length - 1
                          ? 'destination'
                          : 'stop'}
                    </span>
                    <div className="ml-auto flex gap-1">
                      <button
                        className="btn btn-outline btn-icon"
                        onClick={() => move(stop, -1)}
                        disabled={index === 0}
                        aria-label="Move up"
                      >
                        <ArrowUp size={14} />
                      </button>
                      <button
                        className="btn btn-outline btn-icon"
                        onClick={() => move(stop, 1)}
                        disabled={index === stops.length - 1}
                        aria-label="Move down"
                      >
                        <ArrowDown size={14} />
                      </button>
                      <button
                        className="btn btn-outline btn-icon"
                        onClick={() => openEdit(stop)}
                        aria-label="Edit stop"
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        className="btn btn-outline btn-icon"
                        onClick={() => setPendingDelete(stop)}
                        aria-label="Delete stop"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                  {(stop.arrival_at ||
                    stop.departure_at ||
                    stop.stay_duration) && (
                    <div className="stamp mt-2">
                      {stop.arrival_at
                        ? `arrive ${new Date(stop.arrival_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}`
                        : ''}
                      {stop.departure_at
                        ? ` · depart ${new Date(stop.departure_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}`
                        : ''}
                      {stop.stay_duration ? ` · ${stop.stay_duration}` : ''}
                    </div>
                  )}
                  {stop.notes && (
                    <p className="text-muted mt-1 mb-0 text-sm">{stop.notes}</p>
                  )}
                </div>
                {index < stops.length - 1 && (
                  <div className="pb-5 pl-9">
                    {mode && ModeIcon ? (
                      <span className="tag tag-active">
                        <ModeIcon size={12} /> {mode.label}
                      </span>
                    ) : (
                      <span className="tag tag-signal">no mode set</span>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Delete stop?"
        message={
          pendingDelete
            ? `Remove “${pendingDelete.name}” from the route? Everyone sees the updated itinerary.`
            : ''
        }
        confirmLabel="Delete stop"
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          const target = pendingDelete;
          setPendingDelete(null);
          if (target) void remove(target);
        }}
      />

      <Sheet
        open={sheetOpen}
        onClose={() => {
          setEditing(null);
          setSheetOpen(false);
          setForm(emptyForm);
        }}
        title={editing ? 'Edit stop' : 'New stop'}
        closeButton={false}
      >
        <div className="space-y-4">
          <Field
            label="Stop name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="e.g. Ajmer"
          />
          <SelectField
            label={editing ? 'Position in route' : 'Insert before'}
            value={form.position}
            onChange={(e) =>
              setForm({ ...form, position: Number(e.target.value) })
            }
          >
            {stops.map((stop, index) => (
              <option key={stop.id} value={index}>
                {index + 1}. {stop.name}
              </option>
            ))}
            {!editing && <option value={stops.length}>At the end</option>}
            {editing && <option value={stops.length - 1}>Last</option>}
          </SelectField>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <DateTimeField
              label="Arrival"
              value={form.arrivalAt}
              onChange={(next) => setTime('arrivalAt', next)}
            />
            <DateTimeField
              label="Departure"
              value={form.departureAt}
              onChange={(next) => setTime('departureAt', next)}
            />
          </div>
          <Field
            label="Duration of stay"
            value={form.stayDuration}
            onChange={(e) => setForm({ ...form, stayDuration: e.target.value })}
            placeholder="2 nights"
          />
          <SelectField
            label="Travel mode to next stop"
            value={form.modeToNext}
            onChange={(e) =>
              setForm({
                ...form,
                modeToNext: e.target.value as TravelMode | '',
              })
            }
          >
            <option value="">No next stop / unset</option>
            {MODES.map((mode) => (
              <option key={mode.value} value={mode.value}>
                {mode.label}
              </option>
            ))}
          </SelectField>
          <TextArea
            label="Notes"
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="outline"
              onClick={() => {
                setEditing(null);
                setSheetOpen(false);
                setForm(emptyForm);
              }}
            >
              Cancel
            </Button>
            <Button onClick={save} disabled={busy}>
              {busy ? 'Saving…' : 'Save stop'}
            </Button>
          </div>
        </div>
      </Sheet>
    </section>
  );
}
