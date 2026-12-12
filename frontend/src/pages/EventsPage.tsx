import { useEffect, useState } from "react";
import { eventsApi } from "../api/events";
import type { EventItem } from "../types/api";

export function EventsPage() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    eventsApi
      .listUpcoming()
      .then(setEvents)
      .catch(() => setEvents([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div>
      <h1 className="text-3xl font-bold tracking-tight text-slate-900">Upcoming Events</h1>
      <p className="mt-1 text-sm text-slate-600">
        Browse live concerts, conferences, theater shows, and sports events.
      </p>
      {loading ? (
        <p className="mt-6 text-sm text-slate-500">Loading events...</p>
      ) : events.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          No upcoming events available right now.
        </div>
      ) : (
        <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {events.map((event) => (
            <div
              key={event.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <h2 className="text-lg font-semibold text-slate-900">{event.name}</h2>
              <p className="text-sm text-slate-600">{event.venue}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
