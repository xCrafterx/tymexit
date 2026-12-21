import { describe, expect, test } from "bun:test";
import { requireAccountAdmin, temporaryPasswordSchema } from "./account-password";

const userId = "11111111-1111-4111-8111-111111111111";
describe("Administrator password reset", () => {
  test("accepts the administrator's own temporary password without modifying it", () => {
    expect(temporaryPasswordSchema.parse({ userId, password: " Moje!Haslo27 " }).password).toBe(" Moje!Haslo27 ");
  });
  test("rejects passwords shorter than 8 characters", () => {
    expect(temporaryPasswordSchema.safeParse({ userId, password: "1234567" }).success).toBe(false);
  });
  test("accepts an 8-character password", () => {
    expect(temporaryPasswordSchema.safeParse({ userId, password: "Abcd123!" }).success).toBe(true);
  });
  test("rejects invalid account identifiers", () => {
    expect(temporaryPasswordSchema.safeParse({ userId: "other", password: "Abcd123!" }).success).toBe(false);
  });
  test("only a verified administrator can reset passwords", async () => {
    let rejected = false;
    try { await requireAccountAdmin({ rpc: async () => ({ data: false, error: null }) }, userId); }
    catch { rejected = true; }
    expect(rejected).toBe(true);
    await requireAccountAdmin({ rpc: async () => ({ data: true, error: null }) }, userId);
  });
});