import { describe, expect, it } from "vitest";
import { buildIcs } from "@/components/booking/ics";

describe("archivo de calendario (.ics)", () => {
  it("genera un evento válido y escapa caracteres especiales", () => {
    const ics = buildIcs({ folio: "SC-26-ABCDEF", title: "Reunión, docente", description: "Folio; prueba", location: "Aula 12", start: "2026-12-08T15:15:00Z", end: "2026-12-08T15:30:00Z" });
    expect(ics).toContain("DTSTART:20261208T151500Z");
    expect(ics).toContain("SUMMARY:Reunión\\, docente");
    expect(ics).toContain("UID:SC-26-ABCDEF@severoconecta");
    expect(ics.split("\r\n")[0]).toBe("BEGIN:VCALENDAR");
  });
});
