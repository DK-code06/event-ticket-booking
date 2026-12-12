import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "../App";
import { authApi } from "../api/auth";
import { eventsApi } from "../api/events";
import type { EventItem } from "../types/api";

vi.mock("../api/auth", () => ({
  authApi: {
    register: vi.fn(),
    login: vi.fn(),
    getMe: vi.fn(),
  },
}));

vi.mock("../api/events", () => ({
  eventsApi: {
    listUpcoming: vi.fn(),
    search: vi.fn(),
    getById: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
    addSeats: vi.fn(),
    book: vi.fn(),
  },
}));

const futureIso = (days: number) =>
  new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();

const existingEvent: EventItem = {
  id: "evt-admin-1",
  eventCode: "ADM-101",
  name: "Annual Tech Summit",
  venue: "Grand Convention Hall",
  category: "Tech",
  dateTime: futureIso(10),
  ticketPrice: 150,
  seatsAvailable: 100,
  createdAt: futureIso(-2),
  updatedAt: futureIso(-2),
};

describe("Admin Event Management Dashboard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.setItem("auth_token", "admin-token");
    vi.mocked(authApi.getMe).mockResolvedValue({
      id: "a1",
      name: "Admin User",
      email: "admin@example.com",
      role: "ADMIN",
      createdAt: futureIso(-10),
    });
    vi.mocked(eventsApi.listUpcoming).mockResolvedValue([existingEvent]);
  });

  it("creates a new event from the admin form", async () => {
    const user = userEvent.setup();
    const createdEvent: EventItem = {
      id: "evt-admin-2",
      eventCode: "GALA-2026",
      name: "Winter Gala",
      venue: "City Hall",
      category: "Music",
      dateTime: "2026-12-25T19:30:00.000Z",
      ticketPrice: 85,
      seatsAvailable: 200,
      createdAt: futureIso(0),
      updatedAt: futureIso(0),
    };
    vi.mocked(eventsApi.create).mockResolvedValue(createdEvent);

    render(
      <MemoryRouter initialEntries={["/admin"]}>
        <App />
      </MemoryRouter>
    );

    expect(await screen.findByText("Annual Tech Summit")).toBeInTheDocument();

    await user.type(screen.getByLabelText(/event code/i), "GALA-2026");
    await user.type(screen.getByLabelText(/event name/i), "Winter Gala");
    await user.type(screen.getByLabelText(/venue/i), "City Hall");
    await user.type(screen.getByLabelText(/category/i), "Music");
    await user.type(screen.getByLabelText(/date & time/i), "2026-12-25T19:30");
    await user.type(screen.getByLabelText(/ticket price/i), "85");
    await user.type(screen.getByLabelText(/available seats/i), "200");

    await user.click(screen.getByRole("button", { name: /create event/i }));

    await waitFor(() => {
      expect(eventsApi.create).toHaveBeenCalledWith(
        expect.objectContaining({
          eventCode: "GALA-2026",
          name: "Winter Gala",
          venue: "City Hall",
          category: "Music",
          ticketPrice: 85,
          seatsAvailable: 200,
        })
      );
    });

    expect(await screen.findByText("Winter Gala")).toBeInTheDocument();
  });

  it("edits an existing event", async () => {
    const user = userEvent.setup();
    vi.mocked(eventsApi.update).mockResolvedValue({
      ...existingEvent,
      name: "Updated Tech Summit",
      ticketPrice: 175,
    });

    render(
      <MemoryRouter initialEntries={["/admin"]}>
        <App />
      </MemoryRouter>
    );

    expect(await screen.findByText("Annual Tech Summit")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /edit/i }));

    const nameInput = screen.getByLabelText(/event name/i);
    await user.clear(nameInput);
    await user.type(nameInput, "Updated Tech Summit");

    const priceInput = screen.getByLabelText(/ticket price/i);
    await user.clear(priceInput);
    await user.type(priceInput, "175");

    await user.click(screen.getByRole("button", { name: /save changes/i }));

    await waitFor(() => {
      expect(eventsApi.update).toHaveBeenCalledWith(
        "evt-admin-1",
        expect.objectContaining({
          name: "Updated Tech Summit",
          ticketPrice: 175,
        })
      );
    });

    expect(await screen.findByText("Updated Tech Summit")).toBeInTheDocument();
  });

  it("adds seats to an event", async () => {
    const user = userEvent.setup();
    vi.mocked(eventsApi.addSeats).mockResolvedValue({
      ...existingEvent,
      seatsAvailable: 150,
    });

    render(
      <MemoryRouter initialEntries={["/admin"]}>
        <App />
      </MemoryRouter>
    );

    expect(await screen.findByText("Annual Tech Summit")).toBeInTheDocument();

    const seatsInput = screen.getByLabelText(/add seats for annual tech summit/i);
    await user.clear(seatsInput);
    await user.type(seatsInput, "50");
    await user.click(screen.getByRole("button", { name: /add seats/i }));

    await waitFor(() => {
      expect(eventsApi.addSeats).toHaveBeenCalledWith("evt-admin-1", 50);
    });

    expect(await screen.findByText(/150 seats/i)).toBeInTheDocument();
  });

  it("requires confirmation before deleting an event", async () => {
    const user = userEvent.setup();
    vi.mocked(eventsApi.remove).mockResolvedValue(undefined);

    render(
      <MemoryRouter initialEntries={["/admin"]}>
        <App />
      </MemoryRouter>
    );

    expect(await screen.findByText("Annual Tech Summit")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /^delete$/i }));
    expect(eventsApi.remove).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: /confirm delete/i }));

    await waitFor(() => {
      expect(eventsApi.remove).toHaveBeenCalledWith("evt-admin-1");
    });

    await waitFor(() => {
      expect(screen.queryByText("Annual Tech Summit")).not.toBeInTheDocument();
    });
  });
});
