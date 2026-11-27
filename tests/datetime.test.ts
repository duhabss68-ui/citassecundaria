import { describe, expect, it } from "vitest";
import { addDays, schoolDate, schoolDateTimeToIso, formatTime, hhmm, toMinutes, fromMinutes } from "@/lib/datetime";
import { fromDbError } from "@/lib/action-result";

describe("fechas en zona horaria escolar (America/Mexico_City, UTC−6)", () => {
  it("convierte fecha y hora locales a UTC", () => {
    expect(schoolDateTimeToIso("2026-12-08", "09:15")).toBe("2026-12-08T15:15:00.000Z");
  });
  it("muestra la hora escolar sin importar la zona del dispositivo", () => {
    expect(formatTime("2026-12-08T15:15:00Z")).toBe("09:15");
  });
  it("calcula la fecha escolar cerca de medianoche UTC", () => {
    expect(schoolDate("2026-12-09T03:00:00Z")).toBe("2026-12-08");
  });
  it("suma días cruzando meses y años", () => {
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
  });
  it("convierte horas y minutos", () => {
    expect(hhmm("07:30:00")).toBe("07:30");
    expect(toMinutes("13:45")).toBe(825);
    expect(fromMinutes(825)).toBe("13:45");
  });
});

describe("traducción de errores de base de datos", () => {
  it("conserva mensajes de negocio en español", () => {
    const r = fromDbError({ code: "P0001", message: "Ese horario acaba de ser reservado.", hint: "taken" });
    expect(r).toEqual({ ok: false, error: "Ese horario acaba de ser reservado.", code: "taken" });
  });
  it("oculta detalles técnicos", () => {
    const r = fromDbError({ code: "XX000", message: "internal stack trace" });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).not.toContain("stack");
  });
  it("explica empalmes", () => {
    const r = fromDbError({ code: "23P01", message: "conflicting key value violates exclusion constraint" });
    if (!r.ok) expect(r.error).toMatch(/empalma/);
  });
});
