import { describe, expect, test } from "bun:test";
import { requireAccountAdmin, temporaryPasswordSchema, generateTemporaryPassword, passwordResetError } from "./account-password";

const userId = "11111111-1111-4111-8111-111111111111";
describe("Administrator password reset", () => {
  test("generated passwords meet validation and are different on each generation", () => {
    const password = generateTemporaryPassword();
    expect(temporaryPasswordSchema.safeParse({ userId, password }).success).toBe(true);
    expect(password === generateTemporaryPassword()).toBe(false);
  });
  test("weak password rejection explains why symbols are insufficient", () => {
    expect(passwordResetError({ code: "weak_password" }).includes("Same litery, cyfry i znaki nie wystarczą")).toBe(true);
  });
  test("same password rejection is distinct from weak password rejection", () => {
    expect(passwordResetError({ code: "same_password" })).toBe("Nowe hasło musi być inne niż obecne hasło klienta.");
  });
  test("unknown provider errors do not expose provider details", () => {
    expect(passwordResetError({ status: 500 })).toBe("Nie udało się ustawić hasła. Spróbuj ponownie; jeśli błąd wróci, zgłoś go wraz z kodem: 500.");
  });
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