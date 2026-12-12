import { CheckCircle2, RotateCcw, Search } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { getApiErrorMessage } from "../api/client";
import { eventsApi } from "../api/events";
import { EventCard } from "../components/EventCard";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import type { BookingItem, EventItem } from "../types/api";
import { formatCurrency } from "../utils/format";

export function EventsPage() {
  const { isAuthenticated } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [lastBooking, setLastBooking] = useState<{
    booking: BookingItem;
    eventName: string;
  } | null>(null);

  const [name, setName] = useState("");
  const [venue, setVenue] = useState("");
  const [category, setCategory] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [includePast, setIncludePast] = useState(false);

  const loadUpcoming = useCallback(async (withPast = false) => {
    setLoading(true);
    setError("");
    try {
      const data = await eventsApi.listUpcoming(withPast);
      setEvents(data);
    } catch (err) {
      setError(getApiErrorMessage(err, "Failed to load events"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    eventsApi
      .listUpcoming(false)
      .then((data) => {
        if (active) {
          setEvents(data);
        }
      })
      .catch((err) => {
        if (active) {
          setError(getApiErrorMessage(err, "Failed to load events"));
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
  }, []);

  const handleSearch = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const hasCriteria = Boolean(
        name.trim() ||
          venue.trim() ||
          category.trim() ||
          startDate ||
          endDate ||
          minPrice ||
          maxPrice
      );

      if (!hasCriteria) {
        const data = await eventsApi.listUpcoming(includePast);
        setEvents(data);
      } else {
        const data = await eventsApi.search({
          name: name.trim() || undefined,
          venue: venue.trim() || undefined,
          category: category.trim() || undefined,
          startDate: startDate ? new Date(startDate).toISOString() : undefined,
          endDate: endDate ? new Date(`${endDate}T23:59:59.999`).toISOString() : undefined,
          minPrice: minPrice || undefined,
          maxPrice: maxPrice || undefined,
          includePast: includePast || undefined,
        });
        setEvents(data);
      }
    } catch (err) {
      setError(getApiErrorMessage(err, "Failed to search events"));
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setName("");
    setVenue("");
    setCategory("");
    setStartDate("");
    setEndDate("");
    setMinPrice("");
    setMaxPrice("");
    setIncludePast(false);
    void loadUpcoming(false);
  };

  const handleBook = async (event: EventItem, tickets: number) => {
    if (!isAuthenticated) {
      showToast("Please sign in to book tickets.", "info");
      navigate("/login");
      return;
    }

    if (!Number.isInteger(tickets) || tickets < 1) {
      showToast("Ticket quantity must be at least 1", "error");
      return;
    }
    if (tickets > event.seatsAvailable) {
      showToast(`Only ${event.seatsAvailable} seat(s) available`, "error");
      return;
    }

    try {
      const booking = await eventsApi.book(event.id, tickets);
      setEvents((prev) =>
        prev.map((item) =>
          item.id === event.id
            ? { ...item, seatsAvailable: item.seatsAvailable - tickets }
            : item
        )
      );
      setLastBooking({ booking, eventName: event.name });
      showToast(
        `Booking confirmed for ${event.name} (${tickets} ticket${tickets > 1 ? "s" : ""})!`,
        "success"
      );
    } catch (err) {
      showToast(getApiErrorMessage(err, "Could not complete booking"), "error");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">
            Upcoming Events
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Discover concerts, conferences, theater shows, and sports events.
          </p>
        </div>
      </div>

      {lastBooking && (
        <div
          role="status"
          className="flex flex-col justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900 sm:flex-row sm:items-center"
        >
          <div className="flex items-center gap-3">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
            <div className="text-sm">
              <p className="font-semibold">
                Booking Confirmed — {lastBooking.eventName}
              </p>
              <p className="text-emerald-800">
                {lastBooking.booking.tickets} ticket(s) · Total paid:{" "}
                {formatCurrency(lastBooking.booking.totalPrice)}
              </p>
            </div>
          </div>
          <Link
            to="/bookings"
            className="inline-flex items-center justify-center rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
          >
            View My Bookings
          </Link>
        </div>
      )}

      <form
        onSubmit={handleSearch}
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="search-name" className="block text-xs font-medium text-slate-600">
              Search by name
            </label>
            <input
              id="search-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Rock Festival"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="search-venue" className="block text-xs font-medium text-slate-600">
              Venue
            </label>
            <input
              id="search-venue"
              type="text"
              value={venue}
              onChange={(e) => setVenue(e.target.value)}
              placeholder="e.g. Central Arena"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="search-category"
              className="block text-xs font-medium text-slate-600"
            >
              Category
            </label>
            <input
              id="search-category"
              type="text"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="e.g. Music, Tech, Sports"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label
                htmlFor="search-min-price"
                className="block text-xs font-medium text-slate-600"
              >
                Min price ($)
              </label>
              <input
                id="search-min-price"
                type="number"
                min={0}
                step="0.01"
                value={minPrice}
                onChange={(e) => setMinPrice(e.target.value)}
                placeholder="0"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="search-max-price"
                className="block text-xs font-medium text-slate-600"
              >
                Max price ($)
              </label>
              <input
                id="search-max-price"
                type="number"
                min={0}
                step="0.01"
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
                placeholder="500"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="search-start-date"
              className="block text-xs font-medium text-slate-600"
            >
              From date
            </label>
            <input
              id="search-start-date"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="search-end-date"
              className="block text-xs font-medium text-slate-600"
            >
              To date
            </label>
            <input
              id="search-end-date"
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="flex items-end">
            <label className="inline-flex cursor-pointer items-center gap-2 py-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={includePast}
                onChange={(e) => setIncludePast(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              Include past events
            </label>
          </div>

          <div className="flex items-end gap-2">
            <button
              type="submit"
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              <Search className="h-4 w-4" />
              Apply Filters
            </button>
            <button
              type="button"
              onClick={handleReset}
              aria-label="Reset filters"
              className="inline-flex items-center justify-center rounded-xl border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>
        </div>
      </form>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
            />
          ))}
        </div>
      ) : events.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
          <p className="text-base font-medium text-slate-700">No events found</p>
          <p className="mt-1 text-sm text-slate-500">
            Try adjusting your search criteria or check back soon.
          </p>
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {events.map((event) => (
            <EventCard
              key={event.id}
              event={event}
              onBook={handleBook}
              isAuthenticated={isAuthenticated}
            />
          ))}
        </div>
      )}
    </div>
  );
}
