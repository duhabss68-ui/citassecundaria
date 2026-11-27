import { describe, expect, it } from "vitest";
import { freeWindows, mergeIntervals, subtractIntervals, validateOfficeHour, slotsIn } from "@/lib/schedule";
import type { ScheduleBlock, Workday, OfficeHour } from "@/lib/types";

const wd = (weekday: number, s: string, e: string): Workday => ({ id: `w${weekday}`, weekday, starts_at: `${s}:00`, ends_at: `${e}:00` });
const blk = (weekday: number, s: string, e: string, kind: "class" | "admin" = "class"): ScheduleBlock =>
  ({ id: `${weekday}${s}`, weekday, starts_at: `${s}:00`, ends_at: `${e}:00`, kind, group_id: null, subject_id: null, label: null });

describe("motor de horas libres", () => {
  it("une intervalos contiguos y empalmados", () => {
    expect(mergeIntervals([{ start: 60, end: 120 }, { start: 100, end: 150 }, { start: 150, end: 160 }, { start: 200, end: 210 }]))
      .toEqual([{ start: 60, end: 160 }, { start: 200, end: 210 }]);
  });

  it("resta bloques ocupados de la jornada", () => {
    expect(subtractIntervals({ start: 420, end: 840 }, [{ start: 420, end: 540 }, { start: 660, end: 720 }]))
      .toEqual([{ start: 540, end: 660 }, { start: 720, end: 840 }]);
  });

  it("identifica horas libres = jornada − clases − administrativas", () => {
    const free = freeWindows([wd(2, "07:00", "14:00")], [blk(2, "07:00", "09:00"), blk(2, "11:00", "12:00", "admin")]);
    expect(free.get(2)).toEqual([{ start: 540, end: 660 }, { start: 720, end: 840 }]);
  });

  it("descarta huecos menores a 10 minutos", () => {
    const free = freeWindows([wd(1, "07:00", "08:00")], [blk(1, "07:00", "07:55")]);
    expect(free.get(1)).toEqual([]);
  });
});

describe("validación de horarios de atención (espejo del trigger SQL)", () => {
  const workdays = [wd(2, "07:00", "14:00")];
  const blocks = [blk(2, "07:00", "09:00")];
  const office: OfficeHour[] = [{ id: "o1", weekday: 2, starts_at: "12:00:00", ends_at: "13:00:00", location: null, is_active: true }];

  it("acepta un espacio libre", () => expect(validateOfficeHour({ weekday: 2, starts_at: "09:00", ends_at: "10:00" }, workdays, blocks, office)).toBeNull());
  it("rechaza durante clase", () => expect(validateOfficeHour({ weekday: 2, starts_at: "08:30", ends_at: "09:30" }, workdays, blocks, office)).toBe("overlaps_block"));
  it("rechaza fuera de jornada", () => expect(validateOfficeHour({ weekday: 2, starts_at: "13:30", ends_at: "15:00" }, workdays, blocks, office)).toBe("outside_workday"));
  it("rechaza días sin jornada", () => expect(validateOfficeHour({ weekday: 3, starts_at: "09:00", ends_at: "10:00" }, workdays, blocks, office)).toBe("outside_workday"));
  it("rechaza empalmes con otro horario de atención", () => expect(validateOfficeHour({ weekday: 2, starts_at: "12:30", ends_at: "13:30" }, workdays, blocks, office)).toBe("overlaps_office_hour"));
  it("rechaza menos de 10 minutos", () => expect(validateOfficeHour({ weekday: 2, starts_at: "09:00", ends_at: "09:05" }, workdays, blocks, office)).toBe("too_short"));
  it("calcula cuántas citas caben", () => expect(slotsIn({ start: 540, end: 600 }, 15)).toBe(4));
});
