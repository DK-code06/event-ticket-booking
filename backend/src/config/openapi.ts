export const openApiSpec = {
  openapi: "3.0.3",
  info: {
    title: "Event Ticket Booking System API",
    version: "1.0.0",
    description:
      "REST API for the Event Ticket Booking System (Incubyte TDD Kata) with JWT authentication, role-based authorization, event search, and transactional ticket booking and cancellation.",
  },
  servers: [{ url: "/api", description: "API Base Path" }],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: "http",
        scheme: "bearer",
        bearerFormat: "JWT",
      },
    },
  },
  paths: {
    "/health": {
      get: {
        summary: "Health check",
        responses: { "200": { description: "API and database healthy" } },
      },
    },
    "/auth/register": {
      post: {
        summary: "Register customer account",
        responses: {
          "201": { description: "Customer created and JWT issued" },
          "400": { description: "Validation error" },
          "409": { description: "Email already exists" },
        },
      },
    },
    "/auth/login": {
      post: {
        summary: "Login with email and password",
        responses: {
          "200": { description: "Authenticated with JWT" },
          "401": { description: "Invalid credentials" },
        },
      },
    },
    "/auth/me": {
      get: {
        summary: "Get authenticated user profile",
        security: [{ bearerAuth: [] }],
        responses: { "200": { description: "Current user profile" } },
      },
    },
    "/events": {
      get: {
        summary: "List upcoming events",
        responses: { "200": { description: "List of upcoming events" } },
      },
      post: {
        summary: "Create event (Admin only)",
        security: [{ bearerAuth: [] }],
        responses: {
          "201": { description: "Event created" },
          "403": { description: "Forbidden" },
          "409": { description: "Duplicate event code" },
        },
      },
    },
    "/events/search": {
      get: {
        summary: "Search events by name, venue, category, date range, and price range",
        responses: { "200": { description: "Filtered events" } },
      },
    },
    "/events/{id}": {
      get: {
        summary: "Get event by ID",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        responses: { "200": { description: "Event details" }, "404": { description: "Not found" } },
      },
      put: {
        summary: "Update event (Admin only)",
        security: [{ bearerAuth: [] }],
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        responses: { "200": { description: "Event updated" } },
      },
      delete: {
        summary: "Delete event (Admin only)",
        security: [{ bearerAuth: [] }],
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        responses: { "200": { description: "Event deleted" } },
      },
    },
    "/events/{id}/add-seats": {
      post: {
        summary: "Add seats to an event (Admin only)",
        security: [{ bearerAuth: [] }],
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        responses: { "200": { description: "Seats updated" } },
      },
    },
    "/events/{id}/book": {
      post: {
        summary: "Book tickets for an upcoming event",
        security: [{ bearerAuth: [] }],
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          "201": { description: "Booking confirmed" },
          "400": { description: "Invalid quantity or past event" },
          "409": { description: "Insufficient seats or sold out" },
        },
      },
    },
    "/bookings/me": {
      get: {
        summary: "List current user's bookings",
        security: [{ bearerAuth: [] }],
        responses: { "200": { description: "User booking history" } },
      },
    },
    "/bookings/{id}/cancel": {
      post: {
        summary: "Cancel an eligible booking and restore seats",
        security: [{ bearerAuth: [] }],
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          "200": { description: "Booking cancelled" },
          "400": { description: "Event already started" },
          "403": { description: "Not booking owner" },
          "409": { description: "Already cancelled" },
        },
      },
    },
  },
};
