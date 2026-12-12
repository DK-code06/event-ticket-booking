import { ArrowLeft, Calendar, CheckCircle2, MapPin, Tag, Ticket } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { getApiErrorMessage } from "../api/client";
import { eventsApi } from "../api/events";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import type { BookingItem, EventItem } from "../types/api";
import { formatCurrency, formatDateTime, isEventPast } from "../utils/format";

export function EventDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const { isAuthenticated } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [event, setEvent] = useState<EventItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [ticketsInput, setTicketsInput] = useState("1");
  const [submitting, setSubmitting] = useState(false);
  const [confirmedBooking, setConfirmedBooking] = useState<BookingItem | null>(null);

  useEffect(() => {
    if (!id) {
      return;
    }
    let active = true;
    eventsApi
      .getById(id)
      .then((data) => {
        if (active) {
          setEvent(data);
        }
      })
      .catch((err) => {
        if (active) {
          setError(getApiErrorMessage(err, "Event not found"));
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
  }, [id]);

  if (loading) {
    return <p className="text-sm text-slate-500">Loading event details...</p>;
  }

  if (error || !event) {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-rose-200 bg-white p-8 text-center">
        <p className="text-base font-semibold text-rose-700">
          {error || "Event not found"}
        </p>
        <Link
          to="/"
          className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Events
        </Link>
      </div>
    );
  }

  const past = isEventPast(event.dateTime);
  const soldOut = event.seatsAvailable <= 0;
  const disabled = past || soldOut;

  const parsedTickets = Number(ticketsInput);
  const previewTickets = Number.isFinite(parsedTickets) && parsedTickets > 0 ? parsedTickets : 1;

  const handleBook = async (e: FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      navigate("/login");
      return;
    }
    if (disabled || submitting) {
      return;
    }
    if (!Number.isInteger(parsedTickets) || parsedTickets < 1) {
      showToast("Ticket quantity must be at least 1", "error");
      return;
    }
    setSubmitting(true);
    try {
      const booking = await eventsApi.book(event.id, parsedTickets);
      setEvent({ ...event, seatsAvailable: event.seatsAvailable - parsedTickets });
      setConfirmedBooking(booking);
      setTicketsInput("1");
      showToast("Booking confirmed!", "success");
    } catch (err) {
      showToast(getApiErrorMessage(err, "Could not complete booking"), "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-indigo-600"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Upcoming Events
      </Link>

      <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
            <Tag className="h-3.5 w-3.5" />
            {event.category}
          </span>
          <span className="font-mono text-xs text-slate-500">Code: {event.eventCode}</span>
        </div>

        <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-900">
          {event.name}
        </h1>

        <div className="mt-5 grid gap-4 rounded-xl bg-slate-50 p-4 sm:grid-cols-3">
          <div className="flex items-start gap-2.5 text-sm">
            <MapPin className="mt-0.5 h-4 w-4 text-indigo-600" />
            <div>
              <p className="text-xs text-slate-500">Venue</p>
              <p className="font-medium text-slate-900">{event.venue}</p>
            </div>
          </div>
          <div className="flex items-start gap-2.5 text-sm">
            <Calendar className="mt-0.5 h-4 w-4 text-indigo-600" />
            <div>
              <p className="text-xs text-slate-500">Date & Time</p>
              <p className="font-medium text-slate-900">{formatDateTime(event.dateTime)}</p>
            </div>
          </div>
          <div className="flex items-start gap-2.5 text-sm">
            <Ticket className="mt-0.5 h-4 w-4 text-indigo-600" />
            <div>
              <p className="text-xs text-slate-500">Availability</p>
              <p className="font-medium text-slate-900">
                {event.seatsAvailable} seats left
              </p>
            </div>
          </div>
        </div>

        {confirmedBooking && (
          <div className="mt-6 flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="h-5 w-5 text-emerald-600" />
              <span>
                Booking Confirmed for {confirmedBooking.tickets} ticket(s) — Total:{" "}
                {formatCurrency(confirmedBooking.totalPrice)}
              </span>
            </div>
            <Link to="/bookings" className="font-semibold underline">
              My Bookings
            </Link>
          </div>
        )}

        <form onSubmit={handleBook} className="mt-6 border-t border-slate-100 pt-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-sm text-slate-500">Price per ticket</p>
              <p className="text-2xl font-bold text-slate-900">
                {formatCurrency(event.ticketPrice)}
              </p>
            </div>

            <div className="flex flex-wrap items-end gap-3">
              <div>
                <label
                  htmlFor="detail-tickets"
                  className="block text-xs font-medium text-slate-600"
                >
                  Quantity
                </label>
                <input
                  id="detail-tickets"
                  type="number"
                  min={1}
                  max={Math.max(1, event.seatsAvailable)}
                  disabled={disabled}
                  value={ticketsInput}
                  onChange={(e) => setTicketsInput(e.target.value)}
                  className="mt-1 w-24 rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="text-right">
                <p className="text-xs text-slate-500">Total</p>
                <p className="text-lg font-bold text-indigo-700">
                  {formatCurrency(event.ticketPrice * previewTickets)}
                </p>
              </div>

              <button
                type="submit"
                disabled={disabled || submitting}
                className="rounded-xl bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600"
              >
                {past
                  ? "Event Started"
                  : soldOut
                    ? "Sold Out"
                    : submitting
                      ? "Booking..."
                      : "Confirm Booking"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
