import { z } from "zod";

export const temporaryPasswordSchema = z.object({
  userId: z.string().uuid("Nieprawidłowy identyfikator konta"),
  password: z.string().min(8, "Hasło musi mieć co najmniej 8 znaków").max(128, "Hasło może mieć najwyżej 128 znaków"),
});

export async function requireAccountAdmin(
  client: { rpc: (name: "has_role", args: { _user_id: string; _role: "admin" }) => PromiseLike<{ data: unknown; error: { message: string } | null }> },
  userId: string,
) {
  const { data, error } = await client.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (error || data !== true) throw new Error("Brak uprawnień administratora");
}