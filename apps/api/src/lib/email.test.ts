import { describe, test, expect } from "bun:test";
import { assertEmailAccepted } from "./email";

describe("assertEmailAccepted", () => {
  test("sukses (error null) tidak melempar", () => {
    expect(() => assertEmailAccepted({ data: { id: "abc" }, error: null })).not.toThrow();
  });

  test("error dari Resend dilempar supaya worker/pg-boss/Sentry tahu", () => {
    expect(() => assertEmailAccepted({ data: null, error: { name: "rate_limit_exceeded", message: "Too many requests", statusCode: 429 } })).toThrow(/rate_limit_exceeded \(429\)/);
  });

  test("pesan error tidak memuat alamat penerima", () => {
    try {
      assertEmailAccepted({ data: null, error: { name: "validation_error", message: "Invalid `to` field", statusCode: 422 } });
    } catch (e) {
      expect((e as Error).message).not.toContain("@");
    }
  });
});
