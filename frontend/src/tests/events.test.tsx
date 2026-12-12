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

const pastIso = (days: number) =>
  new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();

const sampleEvents: EventItem[] = [
  {
    id: "evt-1",
    eventCode: "MUS-101",
    name: "Indie Rock Festival",
    venue: "Central Park Arena",
    category: "Music",
    dateTime: futureIso(5),
    ticketPrice: 60,
    seatsAvailable: 12,
    createdAt: futureIso(-1),
    updatedAt: futureIso(-1),
  },
  {
    id: "evt-2",
    eventCode: "SOLD-102",
    name: "Sold Out Comedy Night",
    venue: "Laugh Factory",
    category: "Comedy",
    dateTime: futureIso(7),
    ticketPrice: 35,
    seatsAvailable: 0,
    createdAt: futureIso(-1),
    updatedAt: futureIso(-1),
  },
  {
    id: "evt-3",
    eventCode: "PAST-103",
    name: "Past Tech Meetup",
    venue: "Innovation Hub",
    category: "Tech",
    dateTime: pastIso(2),
    ticketPrice: 20,
    seatsAvailable: 15,
    createdAt: futureIso(-5),
    updatedAt: futureIso(-5),
  },
];

describe("Customer Event Dashboard, Search & Booking", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.setItem("auth_token", "cust-token");
    vi.mocked(authApi.getMe).mockResolvedValue({
      id: "u1",
      name: "Jane Doe",
      email: "jane@example.com",
      role: "CUSTOMER",
      createdAt: futureIso(-10),
    });
    vi.mocked(eventsApi.listUpcoming).mockResolvedValue(sampleEvents);
  });

  it("displays upcoming events and disables booking buttons on sold-out and started events", async () => {
    render(
      <MemoryRouter initialEntries={["/"]}>
        <App />
      </MemoryRouter>
    );

    expect(await screen.findByText("Indie Rock Festival")).toBeInTheDocument();
    expect(screen.getByText("Sold Out Comedy Night")).toBeInTheDocument();
    expect(screen.getByText("Past Tech Meetup")).toBeInTheDocument();

    const bookButtons = screen.getAllByRole("button", {
      name: /book tickets|sold out|event started/i,
    });

    const activeBookBtn = screen.getByRole("button", { name: /book tickets/i });
    const soldOutBtn = screen.getByRole("button", { name: /sold out/i });
    const startedBtn = screen.getByRole("button", { name: /event started/i });

    expect(bookButtons).toHaveLength(3);
    expect(activeBookBtn).toBeEnabled();
    expect(soldOutBtn).toBeDisabled();
    expect(startedBtn).toBeDisabled();
  });

  it("filters events via search controls (name, venue, category, price range)", async () => {
    const user = userEvent.setup();
    vi.mocked(eventsApi.search).mockResolvedValue([sampleEvents[0]]);

    render(
      <MemoryRouter initialEntries={["/"]}>
        <App />
      </MemoryRouter>
    );

    await screen.findByText("Indie Rock Festival");

    await user.type(screen.getByLabelText(/search by name/i), "Indie");
    await user.type(screen.getByLabelText(/venue/i), "Central");
    await user.type(screen.getByLabelText(/min price/i), "20");
    await user.type(screen.getByLabelText(/max price/i), "100");
    await user.click(screen.getByRole("button", { name: /apply filters/i }));

    await waitFor(() => {
      expect(eventsApi.search).toHaveBeenCalledWith(
        expect.objectContaining({
          name: "Indie",
          venue: "Central",
          minPrice: "20",
          maxPrice: "100",
        })
      );
    });
  });

  it("allows authenticated customer to select ticket quantity and complete a booking", async () => {
    const user = userEvent.setup();
    vi.mocked(eventsApi.book).mockResolvedValue({
      id: "bk-1",
      userId: "u1",
      eventId: "evt-1",
      tickets: 2,
      totalPrice: 120,
      bookedAt: new Date().toISOString(),
      cancelledAt: null,
      status: "CONFIRMED",
    });

    render(
      <MemoryRouter initialEntries={["/"]}>
        <App />
      </MemoryRouter>
    );

    await screen.findByText("Indie Rock Festival");

    const qtyInput = screen.getByLabelText(/tickets for indie rock festival/i);
    await user.clear(qtyInput);
    await user.type(qtyInput, "2");

    await user.click(screen.getByRole("button", { name: /book tickets/i }));

    await waitFor(() => {
      expect(eventsApi.book).toHaveBeenCalledWith("evt-1", 2);
    });

    expect(
      await screen.findByText(/booking confirmed — indie rock festival/i)
    ).toBeInTheDocument();
  });

  it("renders event details page when navigating to /events/:id", async () => {
    vi.mocked(eventsApi.getById).mockResolvedValue(sampleEvents[0]);

    render(
      <MemoryRouter initialEntries={["/events/evt-1"]}>
        <App />
      </MemoryRouter>
    );

    expect(await screen.findByText("Indie Rock Festival")).toBeInTheDocument();
    expect(screen.getByText(/MUS-101/)).toBeInTheDocument();
    expect(screen.getByText(/Central Park Arena/)).toBeInTheDocument();
  });
});
