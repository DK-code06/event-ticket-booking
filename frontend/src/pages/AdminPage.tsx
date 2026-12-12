import { Edit3, Plus, PlusCircle, Trash2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { getApiErrorMessage } from "../api/client";
import { eventsApi } from "../api/events";
import { useToast } from "../context/ToastContext";
import type { EventItem } from "../types/api";
import { formatCurrency, formatDateTime } from "../utils/format";

interface EventFormState {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  ticketPrice: string;
  seatsAvailable: string;
}

const emptyForm: EventFormState = {
  eventCode: "",
  name: "",
  venue: "",
  category: "",
  dateTime: "",
  ticketPrice: "",
  seatsAvailable: "",
};

const toDatetimeLocal = (iso: string): string => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  const offsetMs = date.getTimezoneOffset() * 60 * 1000;
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
};

export function AdminPage() {
  const { showToast } = useToast();

  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<EventFormState>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [seatInputs, setSeatInputs] = useState<Record<string, string>>({});
  const [addingSeatsId, setAddingSeatsId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    eventsApi
      .listUpcoming(true)
      .then((data) => {
        if (active) {
          setEvents(data);
        }
      })
      .catch((err) => {
        if (active) {
          showToast(getApiErrorMessage(err, "Failed to load events"), "error");
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [showToast]);

  const resetForm = () => {
    setForm(emptyForm);
    setEditingId(null);
    setFormError("");
  };

  const handleEditStart = (event: EventItem) => {
    setEditingId(event.id);
    setFormError("");
    setForm({
      eventCode: event.eventCode,
      name: event.name,
      venue: event.venue,
      category: event.category,
      dateTime: toDatetimeLocal(event.dateTime),
      ticketPrice: String(event.ticketPrice),
      seatsAvailable: String(event.seatsAvailable),
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError("");

    const parsedPrice = Number(form.ticketPrice);
    const parsedSeats = Number(form.seatsAvailable);

    if (form.eventCode.trim().length < 2) {
      setFormError("Event code must be at least 2 characters");
      return;
    }
    if (form.name.trim().length < 2 || form.venue.trim().length < 2 || form.category.trim().length < 2) {
      setFormError("Event name, venue, and category are required");
      return;
    }
    if (!form.dateTime || Number.isNaN(new Date(form.dateTime).getTime())) {
      setFormError("Please enter a valid event date and time");
      return;
    }
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      setFormError("Ticket price must be a non-negative number");
      return;
    }
    if (!Number.isInteger(parsedSeats) || parsedSeats < 0) {
      setFormError("Available seats must be a non-negative integer");
      return;
    }

    const payload = {
      eventCode: form.eventCode.trim(),
      name: form.name.trim(),
      venue: form.venue.trim(),
      category: form.category.trim(),
      dateTime: new Date(form.dateTime).toISOString(),
      ticketPrice: parsedPrice,
      seatsAvailable: parsedSeats,
    };

    setSubmitting(true);
    try {
      if (editingId) {
        const updated = await eventsApi.update(editingId, payload);
        setEvents((prev) => prev.map((ev) => (ev.id === editingId ? updated : ev)));
        showToast(`Event "${updated.name}" updated successfully.`, "success");
      } else {
        const created = await eventsApi.create(payload);
        setEvents((prev) => [...prev, created]);
        showToast(`Event "${created.name}" created successfully.`, "success");
      }
      resetForm();
    } catch (err) {
      setFormError(getApiErrorMessage(err, "Failed to save event"));
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddSeats = async (event: EventItem) => {
    const raw = seatInputs[event.id] ?? "";
    const seats = Number(raw);
    if (!Number.isInteger(seats) || seats < 1) {
      showToast("Enter a positive integer number of seats to add", "error");
      return;
    }

    setAddingSeatsId(event.id);
    try {
      const updated = await eventsApi.addSeats(event.id, seats);
      setEvents((prev) => prev.map((ev) => (ev.id === event.id ? updated : ev)));
      setSeatInputs((prev) => ({ ...prev, [event.id]: "" }));
      showToast(`Added ${seats} seats to "${updated.name}".`, "success");
    } catch (err) {
      showToast(getApiErrorMessage(err, "Could not add seats"), "error");
    } finally {
      setAddingSeatsId(null);
    }
  };

  const handleDelete = async (event: EventItem) => {
    setDeletingId(event.id);
    try {
      await eventsApi.remove(event.id);
      setEvents((prev) => prev.filter((ev) => ev.id !== event.id));
      if (editingId === event.id) {
        resetForm();
      }
      setConfirmDeleteId(null);
      showToast(`Event "${event.name}" deleted.`, "success");
    } catch (err) {
      showToast(getApiErrorMessage(err, "Could not delete event"), "error");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">
          Admin Event Management
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Create, update, delete events, and manage seat inventory.
        </p>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">
            {editingId ? "Edit Event" : "Create New Event"}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
            >
              Cancel Edit
            </button>
          )}
        </div>

        {formError && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
          >
            {formError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4" noValidate>
          <div>
            <label htmlFor="evt-code" className="block text-xs font-medium text-slate-700">
              Event code
            </label>
            <input
              id="evt-code"
              type="text"
              value={form.eventCode}
              onChange={(e) => setForm({ ...form, eventCode: e.target.value })}
              placeholder="EVT-2026-01"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              required
            />
          </div>

          <div>
            <label htmlFor="evt-name" className="block text-xs font-medium text-slate-700">
              Event name
            </label>
            <input
              id="evt-name"
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Summer Music Fest"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              required
            />
          </div>

          <div>
            <label htmlFor="evt-venue" className="block text-xs font-medium text-slate-700">
              Venue
            </label>
            <input
              id="evt-venue"
              type="text"
              value={form.venue}
              onChange={(e) => setForm({ ...form, venue: e.target.value })}
              placeholder="City Arena"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              required
            />
          </div>

          <div>
            <label htmlFor="evt-category" className="block text-xs font-medium text-slate-700">
              Category
            </label>
            <input
              id="evt-category"
              type="text"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              placeholder="Music"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              required
            />
          </div>

          <div>
            <label htmlFor="evt-datetime" className="block text-xs font-medium text-slate-700">
              Date & time
            </label>
            <input
              id="evt-datetime"
              type="datetime-local"
              value={form.dateTime}
              onChange={(e) => setForm({ ...form, dateTime: e.target.value })}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              required
            />
          </div>

          <div>
            <label htmlFor="evt-price" className="block text-xs font-medium text-slate-700">
              Ticket price ($)
            </label>
            <input
              id="evt-price"
              type="number"
              min={0}
              step="0.01"
              value={form.ticketPrice}
              onChange={(e) => setForm({ ...form, ticketPrice: e.target.value })}
              placeholder="49.99"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              required
            />
          </div>

          <div>
            <label htmlFor="evt-seats" className="block text-xs font-medium text-slate-700">
              Available seats
            </label>
            <input
              id="evt-seats"
              type="number"
              min={0}
              step={1}
              value={form.seatsAvailable}
              onChange={(e) => setForm({ ...form, seatsAvailable: e.target.value })}
              placeholder="100"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              required
            />
          </div>

          <div className="flex items-end">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50"
            >
              <PlusCircle className="h-4 w-4" />
              {submitting ? "Saving..." : editingId ? "Save Changes" : "Create Event"}
            </button>
          </div>
        </form>
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-bold text-slate-900">
          Managed Events ({events.length})
        </h2>

        {loading ? (
          <p className="text-sm text-slate-500">Loading events...</p>
        ) : events.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            No events yet. Use the form above to create your first event.
          </div>
        ) : (
          <div className="space-y-3">
            {events.map((event) => (
              <div
                key={event.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:flex-row lg:items-center"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                      {event.category}
                    </span>
                    <span className="font-mono text-xs text-slate-500">
                      {event.eventCode}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-slate-900">{event.name}</h3>
                  <p className="text-sm text-slate-600">
                    {event.venue} · {formatDateTime(event.dateTime)} ·{" "}
                    <strong className="text-slate-900">
                      {formatCurrency(event.ticketPrice)}
                    </strong>{" "}
                    · <span className="font-semibold">{event.seatsAvailable} seats</span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1.5">
                    <label htmlFor={`add-seats-${event.id}`} className="sr-only">
                      Add seats for {event.name}
                    </label>
                    <input
                      id={`add-seats-${event.id}`}
                      type="number"
                      min={1}
                      step={1}
                      placeholder="+Seats"
                      value={seatInputs[event.id] ?? ""}
                      onChange={(e) =>
                        setSeatInputs((prev) => ({
                          ...prev,
                          [event.id]: e.target.value,
                        }))
                      }
                      className="w-20 rounded-xl border border-slate-300 px-2.5 py-1.5 text-sm"
                    />
                    <button
                      type="button"
                      disabled={addingSeatsId === event.id}
                      onClick={() => handleAddSeats(event)}
                      className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add Seats
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleEditStart(event)}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Edit
                  </button>

                  {confirmDeleteId === event.id ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={deletingId === event.id}
                        onClick={() => handleDelete(event)}
                        className="rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                      >
                        {deletingId === event.id ? "Deleting..." : "Confirm Delete"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(event.id)}
                      className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
