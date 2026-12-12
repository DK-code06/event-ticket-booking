import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "../App";
import { authApi } from "../api/auth";
import { bookingsApi } from "../api/bookings";
import type { BookingItem } from "../types/api";

vi.mock("../api/auth", () => ({
  authApi: {
    register: vi.fn(),
    login: vi.fn(),
    getMe: vi.fn(),
  },
}));

vi.mock("../api/bookings", () => ({
  bookingsApi: {
    getMyBookings: vi.fn(),
    cancel: vi.fn(),
  },
}));

const futureIso = (days: number) =>
  new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();

const sampleBookings: BookingItem[] = [
  {
    id: "bk-1",
    userId: "u1",
    eventId: "evt-1",
    tickets: 2,
    totalPrice: 120,
    bookedAt: futureIso(-1),
    cancelledAt: null,
    status: "CONFIRMED",
    event: {
      id: "evt-1",
      eventCode: "MUS-101",
      name: "Indie Rock Festival",
      venue: "Central Park Arena",
      category: "Music",
      dateTime: futureIso(5),
      ticketPrice: 60,
      seatsAvailable: 10,
      createdAt: futureIso(-5),
      updatedAt: futureIso(-5),
    },
  },
  {
    id: "bk-2",
    userId: "u1",
    eventId: "evt-2",
    tickets: 1,
    totalPrice: 40,
    bookedAt: futureIso(-4),
    cancelledAt: null,
    status: "CONFIRMED",
    event: {
      id: "evt-2",
      eventCode: "PAST-103",
      name: "Past Tech Meetup",
      venue: "Innovation Hub",
      category: "Tech",
      dateTime: futureIso(-2),
      ticketPrice: 40,
      seatsAvailable: 5,
      createdAt: futureIso(-10),
      updatedAt: futureIso(-10),
    },
  },
];

describe("Customer My Bookings & Cancellation", () => {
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
    vi.mocked(bookingsApi.getMyBookings).mockResolvedValue(sampleBookings);
  });

  it("displays user bookings and allows cancelling eligible upcoming booking", async () => {
    const user = userEvent.setup();
    vi.mocked(bookingsApi.cancel).mockResolvedValue({
      ...sampleBookings[0],
      status: "CANCELLED",
      cancelledAt: new Date().toISOString(),
    });

    render(
      <MemoryRouter initialEntries={["/bookings"]}>
        <App />
      </MemoryRouter>
    );

    expect(await screen.findByText("Indie Rock Festival")).toBeInTheDocument();
    expect(screen.getByText("Past Tech Meetup")).toBeInTheDocument();
    expect(screen.getByText("$120.00")).toBeInTheDocument();

    const cancelButtons = screen.getAllByRole("button", { name: /cancel booking/i });
    expect(cancelButtons).toHaveLength(1);

    await user.click(cancelButtons[0]);

    await waitFor(() => {
      expect(bookingsApi.cancel).toHaveBeenCalledWith("bk-1");
    });

    expect(await screen.findByText("CANCELLED")).toBeInTheDocument();
  });
});
