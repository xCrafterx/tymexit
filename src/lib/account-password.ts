import { z } from "zod";

export const temporaryPasswordSchema = z.object({
  userId: z.string().uuid("Nieprawidłowy identyfikator konta"),
  password: z.string().min(8, "Hasło musi mieć co najmniej 8 znaków").max(128, "Hasło może mieć najwyżej 128 znaków"),
});

export function passwordResetError(error: { code?: string; status?: number }) {
  switch (error.code) {
    case "weak_password": return "To hasło zostało uznane za łatwe do odgadnięcia lub znane z wycieków. Same litery, cyfry i znaki nie wystarczą. Wybierz inne hasło albo kliknij „Wygeneruj silne hasło”.";
    case "same_password": return "Nowe hasło musi być inne niż obecne hasło klienta.";
    case "user_not_found": return "Nie znaleziono konta klienta. Odśwież listę kont.";
    case "over_request_rate_limit": return "Zbyt wiele prób. Odczekaj chwilę i spróbuj ponownie.";
    default: return "Nie udało się ustawić hasła. Spróbuj ponownie; jeśli błąd wróci, zgłoś go wraz z kodem: " + (error.code?.replace(/[^a-z0-9_]/gi, "").slice(0, 80) || String(error.status ?? "nieznany")) + ".";
  }
}

export function generateTemporaryPassword(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return "Tk!" + Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("") + "A";
}

export async function requireAccountAdmin(
  client: { rpc: (name: "has_role", args: { _user_id: string; _role: "admin" }) => PromiseLike<{ data: unknown; error: { message: string } | null }> },
  userId: string,
) {
  const { data, error } = await client.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (error || data !== true) throw new Error("Brak uprawnień administratora");
}