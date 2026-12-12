import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "../App";
import { authApi } from "../api/auth";
import { eventsApi } from "../api/events";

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

describe("Frontend Foundation & Authentication", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    vi.mocked(eventsApi.listUpcoming).mockResolvedValue([]);
  });

  it("renders navigation and allows a customer to register", async () => {
    const user = userEvent.setup();
    vi.mocked(authApi.register).mockResolvedValue({
      token: "jwt-token-123",
      user: {
        id: "u1",
        name: "Alice Smith",
        email: "alice@example.com",
        role: "CUSTOMER",
        createdAt: new Date().toISOString(),
      },
    });

    render(
      <MemoryRouter initialEntries={["/register"]}>
        <App />
      </MemoryRouter>
    );

    await user.type(screen.getByLabelText(/full name/i), "Alice Smith");
    await user.type(screen.getByLabelText(/email address/i), "alice@example.com");
    await user.type(screen.getByLabelText(/^password$/i), "Password123!");
    await user.type(screen.getByLabelText(/confirm password/i), "Password123!");
    await user.click(screen.getByRole("button", { name: /create account/i }));

    await waitFor(() => {
      expect(authApi.register).toHaveBeenCalledWith({
        name: "Alice Smith",
        email: "alice@example.com",
        password: "Password123!",
      });
    });

    expect(localStorage.getItem("auth_token")).toBe("jwt-token-123");
    expect(await screen.findByText("Alice Smith")).toBeInTheDocument();
  });

  it("validates mismatched passwords on registration without calling API", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/register"]}>
        <App />
      </MemoryRouter>
    );

    await user.type(screen.getByLabelText(/full name/i), "Bob");
    await user.type(screen.getByLabelText(/email address/i), "bob@example.com");
    await user.type(screen.getByLabelText(/^password$/i), "Password123!");
    await user.type(screen.getByLabelText(/confirm password/i), "Different123!");
    await user.click(screen.getByRole("button", { name: /create account/i }));

    expect(await screen.findByText(/passwords do not match/i)).toBeInTheDocument();
    expect(authApi.register).not.toHaveBeenCalled();
  });

  it("logs in an existing user and supports logout", async () => {
    const user = userEvent.setup();
    vi.mocked(authApi.login).mockResolvedValue({
      token: "jwt-login-123",
      user: {
        id: "u2",
        name: "Bob Builder",
        email: "bob@example.com",
        role: "CUSTOMER",
        createdAt: new Date().toISOString(),
      },
    });

    render(
      <MemoryRouter initialEntries={["/login"]}>
        <App />
      </MemoryRouter>
    );

    await user.type(screen.getByLabelText(/email address/i), "bob@example.com");
    await user.type(screen.getByLabelText(/password/i), "Password123!");
    await user.click(screen.getByRole("button", { name: /sign in/i }));

    expect(await screen.findByText("Bob Builder")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /my bookings/i })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /logout/i }));
    expect(localStorage.getItem("auth_token")).toBeNull();
    expect(screen.getByRole("heading", { name: /sign in/i })).toBeInTheDocument();
  });

  it("redirects unauthenticated users away from protected routes to /login", async () => {
    render(
      <MemoryRouter initialEntries={["/bookings"]}>
        <App />
      </MemoryRouter>
    );

    expect(await screen.findByRole("heading", { name: /sign in/i })).toBeInTheDocument();
  });

  it("blocks non-admin users from accessing /admin route", async () => {
    localStorage.setItem("auth_token", "cust-token");
    vi.mocked(authApi.getMe).mockResolvedValue({
      id: "u1",
      name: "Regular Customer",
      email: "cust@example.com",
      role: "CUSTOMER",
      createdAt: new Date().toISOString(),
    });

    render(
      <MemoryRouter initialEntries={["/admin"]}>
        <App />
      </MemoryRouter>
    );

    expect(await screen.findByText(/admin access required/i)).toBeInTheDocument();
  });

  it("allows admin users to access /admin route and shows Admin link in nav", async () => {
    localStorage.setItem("auth_token", "admin-token");
    vi.mocked(authApi.getMe).mockResolvedValue({
      id: "a1",
      name: "Super Admin",
      email: "admin@example.com",
      role: "ADMIN",
      createdAt: new Date().toISOString(),
    });

    render(
      <MemoryRouter initialEntries={["/admin"]}>
        <App />
      </MemoryRouter>
    );

    expect(await screen.findByRole("link", { name: /admin/i })).toBeInTheDocument();
    expect(
      await screen.findByRole("heading", { name: /admin event management/i })
    ).toBeInTheDocument();
  });
});
