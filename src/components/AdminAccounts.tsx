import { useCallback, useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { listClientAccounts, deleteClientAccount, updateAccountDetails, resetClientPassword, type AdminAccount } from "@/lib/admin-accounts.functions";
import { Button } from "@/components/ui/button";
import { KeyRound } from "lucide-react";
import { generateTemporaryPassword, temporaryPasswordSchema } from "@/lib/account-password";

function fmt(d: string | null) {
  if (!d) return "—";
  return new Date(d).toLocaleString("pl-PL");
}

export function AdminAccounts() {
  const load = useServerFn(listClientAccounts);
  const remove = useServerFn(deleteClientAccount);
  const updateDetails = useServerFn(updateAccountDetails);
  const resetPassword = useServerFn(resetClientPassword);
  const [resetting, setResetting] = useState<string | null>(null);
  const [temporaryPassword, setTemporaryPassword] = useState("");
  const [passwordConfirmation, setPasswordConfirmation] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const [accounts, setAccounts] = useState<AdminAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [onlySuspicious, setOnlySuspicious] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [editFirstName, setEditFirstName] = useState("");
  const [editLastName, setEditLastName] = useState("");
  const [editEmail, setEditEmail] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      setAccounts(await load({}));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Nie udało się pobrać kont");
    } finally {
      setLoading(false);
    }
  }, [load]);

  useEffect(() => { void refresh(); }, [refresh]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return accounts.filter((a) => {
      if (onlySuspicious && a.suspicious.length < 2) return false;
      if (!q) return true;
      return [a.email, a.fullName, a.username, a.phone].some((v) => (v ?? "").toLowerCase().includes(q));
    });
  }, [accounts, query, onlySuspicious]);

  const handleDelete = async (a: AdminAccount) => {
    if (!window.confirm(`Usunąć konto ${a.email ?? a.id}? Zniknie razem ze zgłoszeniami i opiniami. Tej operacji nie można cofnąć.`)) return;
    setBusy(a.id);
    try {
      await remove({ data: { userId: a.id } });
      toast.success("Konto zostało usunięte");
      setAccounts((prev) => prev.filter((x) => x.id !== a.id));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Nie udało się usunąć konta");
    } finally {
      setBusy(null);
    }
  };

  const beginEdit = (a: AdminAccount) => {
    const fallbackParts = (a.fullName ?? "").trim().split(/\s+/);
    setEditFirstName(a.firstName ?? fallbackParts.shift() ?? "");
    setEditLastName(a.lastName ?? fallbackParts.join(" "));
    setEditEmail(a.email ?? "");
    setEditing(a.id);
  };

  const handleSave = async (a: AdminAccount) => {
    setBusy(a.id);
    try {
      const changed = await updateDetails({
        data: { userId: a.id, firstName: editFirstName, lastName: editLastName, email: editEmail },
      });
      setAccounts((prev) => prev.map((item) => item.id === a.id
        ? { ...item, ...changed, suspicious: item.suspicious.filter((flag) => flag !== "Brak imienia i nazwiska") }
        : item));
      setEditing(null);
      toast.success("Dane konta zostały zmienione");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Nie udało się zmienić danych konta");
    } finally {
      setBusy(null);
    }
  };

  const closeReset = () => {
    setResetting(null);
    setTemporaryPassword("");
    setPasswordConfirmation("");
    setShowPassword(false);
    setPasswordError("");
  };

  const handlePasswordReset = async (account: AdminAccount) => {
    if (savingPassword) return;
    const validation = temporaryPasswordSchema.safeParse({ userId: account.id, password: temporaryPassword });
    if (!validation.success) {
      setPasswordError(validation.error.issues[0]?.message ?? "Nieprawidłowe hasło");
      return;
    }
    if (temporaryPassword !== passwordConfirmation) {
      setPasswordError("Hasła nie są identyczne");
      return;
    }
    setSavingPassword(true);
    setPasswordError("");
    try {
      await resetPassword({ data: { userId: account.id, password: temporaryPassword } });
      closeReset();
      toast.success("Hasło ustawione. Przekaż je klientowi prywatnie. Po zalogowaniu może je zmienić w zakładce Konto.");
    } catch (error) {
      setPasswordError(error instanceof Error ? error.message : "Nie udało się ustawić hasła");
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div style={{ display: "grid", gap: 16, marginTop: 24 }}>
      <div className="glass" style={{ padding: 18, display: "grid", gap: 12 }}>
        <h3 style={{ margin: 0, color: "#fff", fontSize: 18 }}>👥 Konta klientów ({accounts.length})</h3>
        <p style={{ margin: 0, fontSize: 13, color: "rgba(255,255,255,.65)" }}>
          Hasła klientów są zapisywane wyłącznie w postaci zaszyfrowanej (hash) i nikt — łącznie z Tobą — nie może ich odczytać.
          Zamiast hasła pokazuję sygnały, po których poznasz fejkowe konto: potwierdzenie e-maila, ostatnie logowanie, liczbę zgłoszeń i opinii.
        </p>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
          <input
            className="form-control"
            placeholder="Szukaj: e-mail, imię, telefon…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            style={{ maxWidth: 280 }}
          />
          <label style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: 13, color: "rgba(255,255,255,.8)" }}>
            <input type="checkbox" checked={onlySuspicious} onChange={(e) => setOnlySuspicious(e.target.checked)} />
            Tylko podejrzane
          </label>
          <button type="button" className="btn btn-sm btn-outline" onClick={() => void refresh()}>↻ Odśwież</button>
        </div>
      </div>

      {loading ? (
        <p className="text-dim">Ładowanie kont…</p>
      ) : filtered.length === 0 ? (
        <div style={{ textAlign: "center", padding: 40, color: "rgba(255,255,255,.5)" }}>Brak kont do wyświetlenia.</div>
      ) : (
        filtered.map((a) => {
          const flagged = a.suspicious.length >= 2;
          return (
            <div
              key={a.id}
              style={{
                background: flagged ? "rgba(239,68,68,.06)" : "rgba(255,255,255,.04)",
                border: `1px solid ${flagged ? "rgba(239,68,68,.28)" : "rgba(255,255,255,.1)"}`,
                borderRadius: 12,
                padding: 18,
                display: "grid",
                gap: 12,
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
                <div>
                  <h4 style={{ margin: 0, color: "#fff", fontSize: 17 }}>
                    {a.fullName || a.username || "Brak imienia i nazwiska"}
                    {a.role === "admin" && <span className="admin-account-badge">ADMINISTRATOR</span>}
                  </h4>
                  <p style={{ margin: "4px 0 0", color: "#67e8f9", fontSize: 14 }}>✉️ {a.email ?? "brak e-maila"}</p>
                  {a.phone && <p style={{ margin: "2px 0 0", color: "rgba(255,255,255,.7)", fontSize: 13 }}>📞 {a.phone}</p>}
                </div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "flex-start" }}>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline"
                    disabled={busy === a.id}
                    onClick={() => editing === a.id ? setEditing(null) : beginEdit(a)}
                  >
                    {editing === a.id ? "Anuluj" : "✎ Zmień dane"}
                  </button>
                  {a.role !== "admin" && (
                  <>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={busy === a.id || savingPassword}
                    onClick={() => { closeReset(); setResetting(a.id); setEditing(null); }}
                  >
                    <KeyRound /> Zresetuj hasło
                  </Button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    disabled={busy === a.id}
                    onClick={() => void handleDelete(a)}
                    style={{ background: "rgba(239,68,68,.2)", color: "#f87171", border: "1px solid rgba(239,68,68,.35)", alignSelf: "flex-start" }}
                  >
                    {busy === a.id ? "Usuwanie…" : "🗑️ Usuń konto"}
                  </button>
                  </>
                  )}
                </div>
              </div>

              {resetting === a.id && (
                <form className="grid gap-3 rounded-md border border-border p-4" aria-label="Reset hasła klienta" aria-busy={savingPassword}
                  onSubmit={(event) => { event.preventDefault(); void handlePasswordReset(a); }}>
                  <p className="text-dim">Ustaw nowe hasło i przekaż je klientowi prywatnie. Zastąpi ono dotychczasowe hasło. Klient może później zmienić je w zakładce Konto.</p>
                  <p className="text-dim">Minimum 8 znaków. Hasła łatwe do odgadnięcia lub znane z wycieków są odrzucane, nawet jeśli zawierają litery, cyfry i symbole.</p>
                  <Button type="button" variant="outline" disabled={savingPassword} onClick={() => {
                    const generated = generateTemporaryPassword();
                    setTemporaryPassword(generated);
                    setPasswordConfirmation(generated);
                    setPasswordError("");
                  }}>Wygeneruj silne hasło</Button>
                  <label htmlFor={`temporary-password-${a.id}`}>Hasło tymczasowe</label>
                  <input id={`temporary-password-${a.id}`} className="form-control" type={showPassword ? "text" : "password"} required minLength={8} maxLength={128} autoComplete="new-password" value={temporaryPassword} disabled={savingPassword} onChange={(event) => setTemporaryPassword(event.target.value)} />
                  <label htmlFor={`confirm-password-${a.id}`}>Powtórz hasło tymczasowe</label>
                  <input id={`confirm-password-${a.id}`} className="form-control" type={showPassword ? "text" : "password"} required minLength={8} maxLength={128} autoComplete="new-password" value={passwordConfirmation} disabled={savingPassword} onChange={(event) => setPasswordConfirmation(event.target.value)} />
                  <label className="flex items-center gap-2"><input type="checkbox" checked={showPassword} disabled={savingPassword} onChange={(event) => setShowPassword(event.target.checked)} />Pokaż wpisane hasło</label>
                  {passwordError && <p role="alert" className="text-destructive">{passwordError}</p>}
                  <div className="flex flex-wrap gap-2">
                    <Button type="submit" disabled={savingPassword}>{savingPassword ? "Zapisywanie…" : "Ustaw hasło tymczasowe"}</Button>
                    <Button type="button" variant="outline" disabled={savingPassword} onClick={closeReset}>Anuluj reset</Button>
                  </div>
                </form>
              )}

              {editing === a.id && (
                <form
                  className="admin-account-edit"
                  onSubmit={(event) => { event.preventDefault(); void handleSave(a); }}
                >
                  <div className="form-group">
                    <label htmlFor={`first-name-${a.id}`}>Imię</label>
                    <input id={`first-name-${a.id}`} className="form-control" required maxLength={80} value={editFirstName} onChange={(event) => setEditFirstName(event.target.value)} />
                  </div>
                  <div className="form-group">
                    <label htmlFor={`last-name-${a.id}`}>Nazwisko</label>
                    <input id={`last-name-${a.id}`} className="form-control" required maxLength={100} value={editLastName} onChange={(event) => setEditLastName(event.target.value)} />
                  </div>
                  <div className="form-group admin-account-edit__email">
                    <label htmlFor={`email-${a.id}`}>Adres e-mail</label>
                    <input id={`email-${a.id}`} className="form-control" type="email" required maxLength={254} value={editEmail} onChange={(event) => setEditEmail(event.target.value)} />
                  </div>
                  <button type="submit" className="btn btn-primary" disabled={busy === a.id}>
                    {busy === a.id ? "Zapisywanie…" : "Zapisz zmiany"}
                  </button>
                </form>
              )}

              <div style={{ background: "rgba(0,0,0,.25)", borderRadius: 8, padding: 12, display: "grid", gap: 6, fontSize: 13, color: "rgba(255,255,255,.75)" }}>
                <div><strong>🔑 Hasło:</strong> zaszyfrowane — niemożliwe do podejrzenia</div>
                <div><strong>📅 Konto założone:</strong> {fmt(a.createdAt)}</div>
                <div><strong>🕒 Ostatnie logowanie:</strong> {fmt(a.lastSignInAt)}</div>
                <div><strong>✅ E-mail potwierdzony:</strong> {a.emailConfirmed ? "tak" : "nie"} · <strong>Sposób logowania:</strong> {a.provider}</div>
                <div><strong>📋 Zgłoszenia:</strong> {a.ticketCount} · <strong>⭐ Opinie:</strong> {a.reviewCount}</div>
              </div>

              {a.suspicious.length > 0 && (
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  {a.suspicious.map((s) => (
                    <span key={s} style={{ fontSize: 11, padding: "3px 9px", borderRadius: 999, background: "rgba(239,68,68,.15)", color: "#fca5a5", border: "1px solid rgba(239,68,68,.25)" }}>
                      ⚠ {s}
                    </span>
                  ))}
                </div>
              )}
            </div>
          );
        })
      )}
    </div>
  );
}
