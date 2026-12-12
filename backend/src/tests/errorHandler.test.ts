import express from "express";
import request from "supertest";
import { AppError } from "../utils/AppError";
import { errorHandler } from "../middleware/errorHandler";

describe("Centralized Error Handler", () => {
  const createTestApp = () => {
    const testApp = express();
    testApp.use(express.json());
    testApp.get("/app-error", (_req, _res, next) => {
      next(new AppError("Validation failed", 400, "VALIDATION_ERROR", { field: "email" }));
    });
    testApp.get("/unexpected-error", () => {
      throw new Error("Sensitive internal failure");
    });
    testApp.post("/json-body", (req, res) => {
      res.json(req.body);
    });
    testApp.use(errorHandler);
    return testApp;
  };

  it("formats AppError with statusCode, code, message, and details", async () => {
    const testApp = createTestApp();
    const res = await request(testApp).get("/app-error");

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      error: {
        message: "Validation failed",
        code: "VALIDATION_ERROR",
        details: { field: "email" },
      },
    });
  });

  it("returns 500 for unexpected errors without exposing internal details", async () => {
    const testApp = createTestApp();
    const res = await request(testApp).get("/unexpected-error");

    expect(res.status).toBe(500);
    expect(res.body).toEqual({
      error: {
        message: "Internal server error",
        code: "INTERNAL_SERVER_ERROR",
      },
    });
  });

  it("returns 400 for malformed JSON payloads", async () => {
    const testApp = createTestApp();
    const res = await request(testApp)
      .post("/json-body")
      .set("Content-Type", "application/json")
      .send("{invalid-json");

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      error: {
        message: "Invalid JSON payload",
        code: "INVALID_JSON",
      },
    });
  });
});
