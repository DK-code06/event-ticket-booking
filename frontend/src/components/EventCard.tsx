import { Calendar, MapPin, Tag, Ticket } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import type { EventItem } from "../types/api";
import { formatCurrency, formatDateTime, isEventPast } from "../utils/format";

interface EventCardProps {
  event: EventItem;
  onBook: (event: EventItem, tickets: number) => Promise<void>;
  isAuthenticated: boolean;
}

export function EventCard({ event, onBook, isAuthenticated }: EventCardProps) {
  const [ticketsInput, setTicketsInput] = useState<string>("1");
  const [booking, setBooking] = useState(false);

  const past = isEventPast(event.dateTime);
  const soldOut = event.seatsAvailable <= 0;
  const disabled = past || soldOut;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (disabled || booking) {
      return;
    }
    const parsedTickets = Number(ticketsInput);
    setBooking(true);
    try {
      await onBook(event, parsedTickets);
      setTicketsInput("1");
    } finally {
      setBooking(false);
    }
  };

  const buttonLabel = past
    ? "Event Started"
    : soldOut
      ? "Sold Out"
      : booking
        ? "Booking..."
        : isAuthenticated
          ? "Book Tickets"
          : "Sign in to Book";

  return (
    <article className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md">
      <div>
        <div className="flex items-start justify-between gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700">
            <Tag className="h-3 w-3" />
            {event.category}
          </span>
          <span className="font-mono text-xs text-slate-500">{event.eventCode}</span>
        </div>

        <Link
          to={`/events/${event.id}`}
          className="mt-3 block text-lg font-bold text-slate-900 hover:text-indigo-600"
        >
          {event.name}
        </Link>

        <div className="mt-3 space-y-1.5 text-sm text-slate-600">
          <p className="flex items-center gap-2">
            <MapPin className="h-4 w-4 shrink-0 text-slate-400" />
            <span>{event.venue}</span>
          </p>
          <p className="flex items-center gap-2">
            <Calendar className="h-4 w-4 shrink-0 text-slate-400" />
            <span>{formatDateTime(event.dateTime)}</span>
          </p>
          <p className="flex items-center gap-2">
            <Ticket className="h-4 w-4 shrink-0 text-slate-400" />
            <span>
              {soldOut ? (
                <span className="font-semibold text-rose-600">0 seats left</span>
              ) : (
                <span>
                  <strong className="text-slate-900">{event.seatsAvailable}</strong> seats
                  available
                </span>
              )}
            </span>
          </p>
        </div>
      </div>

      <div className="mt-5 border-t border-slate-100 pt-4">
        <div className="flex items-baseline justify-between">
          <div>
            <span className="text-xs text-slate-500">Ticket price</span>
            <p className="text-xl font-bold text-slate-900">
              {formatCurrency(event.ticketPrice)}
            </p>
          </div>
          {past ? (
            <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-800">
              Started
            </span>
          ) : soldOut ? (
            <span className="rounded-full bg-rose-100 px-2.5 py-1 text-xs font-semibold text-rose-700">
              Sold Out
            </span>
          ) : (
            <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-700">
              Available
            </span>
          )}
        </div>

        <form onSubmit={handleSubmit} className="mt-4 flex items-center gap-2">
          <label htmlFor={`qty-${event.id}`} className="sr-only">
            Tickets for {event.name}
          </label>
          <input
            id={`qty-${event.id}`}
            type="number"
            min={1}
            max={Math.max(1, event.seatsAvailable)}
            step={1}
            disabled={disabled}
            value={ticketsInput}
            onChange={(e) => setTicketsInput(e.target.value)}
            className="w-20 rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none disabled:bg-slate-100 disabled:text-slate-400"
          />
          <button
            type="submit"
            disabled={disabled || booking}
            className="flex-1 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600"
          >
            {buttonLabel}
          </button>
        </form>
      </div>
    </article>
  );
}
