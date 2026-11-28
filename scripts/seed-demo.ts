/**
 * Modo de demostración: crea datos FICTICIOS para explorar la plataforma.
 *   npm run seed:demo            → crea/actualiza los datos de demostración
 *   npm run seed:demo -- --reset → elimina todas las cuentas @demo.severoconecta.mx
 *
 * Todas las cuentas usan la contraseña "Demo2026!" y el dominio
 * @demo.severoconecta.mx. NO ejecutar en la base de datos de producción
 * real salvo que se desee una instancia exclusivamente demostrativa.
 */
import { config } from "dotenv";
import { createClient } from "@supabase/supabase-js";

config({ path: ".env.local" });
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
const DOMAIN = "demo.severoconecta.mx";
const PASSWORD = "Demo2026!";
const TZ_OFFSET = "-06:00"; // America/Mexico_City (sin horario de verano)

const must = <T>(r: { data: T; error: unknown }, what: string): NonNullable<T> => {
  if (r.error || r.data == null) throw new Error(`${what}: ${JSON.stringify(r.error ?? "sin datos")}`);
  return r.data as NonNullable<T>;
};

async function demoUsers() {
  const { data } = await db.auth.admin.listUsers({ perPage: 1000 });
  return (data?.users ?? []).filter((u) => u.email?.endsWith(`@${DOMAIN}`));
}

async function reset() {
  const users = await demoUsers();
  const ids = users.map((u) => u.id);
  if (ids.length) {
    // Las citas referencian perfiles con ON DELETE RESTRICT: se eliminan primero.
    await db.from("appointments").delete().or(`teacher_id.in.(${ids}),guardian_id.in.(${ids})`);
  }
  for (const u of users) await db.auth.admin.deleteUser(u.id);
  await db.from("students").delete().like("enrollment_code", "DEMO-%");
  console.log(`✔ Eliminadas ${users.length} cuentas de demostración.`);
}

async function user(email: string, name: string, role: "admin" | "teacher" | "guardian", schoolId: string, phone?: string) {
  const existing = (await demoUsers()).find((u) => u.email === email);
  if (existing) return existing.id;
  const r = await db.auth.admin.createUser({
    email, password: PASSWORD, email_confirm: true,
    app_metadata: role === "guardian" ? {} : { role, school_id: schoolId },
    user_metadata: { full_name: name, phone, privacy_accepted: "true" },
  });
  if (r.error) throw new Error(`${email}: ${r.error.message}`);
  return r.data.user.id;
}

const isoAt = (date: string, time: string) => new Date(`${date}T${time}:00${TZ_OFFSET}`).toISOString();

/** Fecha del día ISO `dow` (1=lunes) en la semana relativa `week` (0 = próxima ocurrencia a ≥2 días; negativos = pasado). */
function dayOf(dow: number, week: number) {
  const d = new Date();
  d.setUTCHours(18, 0, 0, 0);
  const today = ((d.getUTCDay() + 6) % 7) + 1;
  let delta = dow - today;
  if (week >= 0) { if (delta < 2) delta += 7; delta += week * 7; } else { if (delta >= 0) delta -= 7; delta += (week + 1) * 7; }
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

async function seed() {
  const school = must(await db.from("schools").select("id").eq("slug", process.env.NEXT_PUBLIC_SCHOOL_SLUG ?? "fsm").single(), "escuela");
  const cycle = must(await db.from("school_cycles").select("id").eq("school_id", school.id).eq("is_current", true).single(), "ciclo vigente");
  const grades = must(await db.from("grades").select("id, level").eq("school_id", school.id), "grados");
  const subjects = must(await db.from("subjects").select("id, name").eq("school_id", school.id), "asignaturas");
  const subj = (n: string) => subjects.find((s) => s.name.startsWith(n))!.id;

  // Grupos
  const groupDefs = [[1, "A"], [1, "B"], [2, "A"], [3, "A"]] as const;
  const groups: Record<string, string> = {};
  for (const [level, name] of groupDefs) {
    const g = must(await db.from("groups").upsert({ school_id: school.id, cycle_id: cycle.id, grade_id: grades.find((x) => x.level === level)!.id, name, shift: "matutino" },
      { onConflict: "cycle_id,grade_id,name,shift" }).select("id").single(), "grupo");
    groups[`${level}${name}`] = g.id;
  }

  // Personal
  const admin = await user(`direccion@${DOMAIN}`, "María Elena Robles Castañeda", "admin", school.id);
  const teachers = {
    laura: await user(`docente@${DOMAIN}`, "Laura Méndez Ortiz", "teacher", school.id),
    jorge: await user(`jorge.ruiz@${DOMAIN}`, "Jorge Ruiz Salazar", "teacher", school.id),
    ana: await user(`ana.villa@${DOMAIN}`, "Ana Cecilia Villa Nava", "teacher", school.id),
    raul: await user(`raul.ibarra@${DOMAIN}`, "Raúl Ibarra Medina", "teacher", school.id),
  };
  await db.from("teachers").update({ title: "Profra.", default_location: "Aula 12, edificio B", slot_minutes: 15, bio: "Docente de Matemáticas con 12 años de experiencia. Tutora de 1° A." }).eq("id", teachers.laura);
  await db.from("teachers").update({ title: "Profr.", default_location: "Laboratorio de Ciencias", slot_minutes: 20 }).eq("id", teachers.jorge);
  await db.from("teachers").update({ title: "Mtra.", default_location: "Sala de maestros", slot_minutes: 15 }).eq("id", teachers.ana);
  await db.from("teachers").update({ title: "Profr.", default_location: "Cancha techada", slot_minutes: 10 }).eq("id", teachers.raul);

  // Asignaciones
  const assignments = [
    [teachers.laura, "Matemáticas", "1A", true], [teachers.laura, "Matemáticas", "1B", false], [teachers.laura, "Matemáticas", "2A", false],
    [teachers.jorge, "Ciencias (Biología)", "1A", false], [teachers.jorge, "Ciencias (Física)", "2A", true],
    [teachers.ana, "Español", "1A", false], [teachers.ana, "Español", "3A", true],
    [teachers.raul, "Educación Física", "1A", false], [teachers.raul, "Educación Física", "1B", true],
  ] as const;
  for (const [t, s, g, tutor] of assignments) {
    await db.from("teacher_assignments").upsert({ school_id: school.id, cycle_id: cycle.id, teacher_id: t, subject_id: subj(s), group_id: groups[g], is_tutor: tutor },
      { onConflict: "teacher_id,subject_id,group_id", ignoreDuplicates: true });
  }

  // Jornadas, clases y horarios de atención
  for (const [key, t] of Object.entries(teachers)) {
    for (let wd = 1; wd <= 5; wd++) {
      await db.from("teacher_workdays").upsert({ school_id: school.id, cycle_id: cycle.id, teacher_id: t, weekday: wd, starts_at: "07:00", ends_at: "14:00" }, { onConflict: "teacher_id,cycle_id,weekday" });
    }
    await db.from("office_hours").delete().eq("teacher_id", t).eq("cycle_id", cycle.id);
    await db.from("teacher_schedule_blocks").delete().eq("teacher_id", t).eq("cycle_id", cycle.id);
    const blocks: Record<string, unknown>[] = [];
    for (let wd = 1; wd <= 5; wd++) {
      const shift = (wd + key.length) % 3;
      const classTimes = [["07:00", "07:50"], ["07:50", "08:40"], ["10:00", "10:50"], ["10:50", "11:40"], ["12:30", "13:20"]];
      classTimes.forEach(([s, e], i) => {
        if ((i + shift) % 4 === 3) return;
        const a = assignments.filter((x) => x[0] === t)[i % assignments.filter((x) => x[0] === t).length];
        blocks.push({ school_id: school.id, cycle_id: cycle.id, teacher_id: t, weekday: wd, starts_at: s, ends_at: e, kind: "class", group_id: groups[a[2]], subject_id: subj(a[1]) });
      });
      blocks.push({ school_id: school.id, cycle_id: cycle.id, teacher_id: t, weekday: wd, starts_at: "11:40", ends_at: "12:30", kind: "admin", label: wd % 2 ? "Planeación" : "Guardia de receso" });
    }
    must(await db.from("teacher_schedule_blocks").insert(blocks), "bloques");
    // Horario de atención: 08:40–10:00 (martes y jueves) y 13:20–14:00 (lunes)
    const office = [[2, "08:40", "10:00"], [4, "08:40", "10:00"], [1, "13:20", "14:00"]];
    for (const [wd, s, e] of office) {
      const r = await db.from("office_hours").insert({ school_id: school.id, cycle_id: cycle.id, teacher_id: t, weekday: wd, starts_at: s, ends_at: e });
      if (r.error) console.warn(`  · horario de atención omitido (${key}, día ${wd}): ${r.error.message}`);
    }
  }

  // Estudiantes ficticios (matrícula con prefijo DEMO-; la clave interna sólo identifica a cada uno en este script)
  const students = [
    ["Sofía Hernández Ruiz", "HERS120304MDEMOFA1", "1A"], ["Diego Hernández Ruiz", "HERD100506HDEMOGA2", "3A"],
    ["Valentina López Cruz", "LOCV120708MDEMOLA3", "1A"], ["Mateo García Flores", "GAFM110910HDEMOTA4", "2A"],
    ["Regina Torres Díaz", "TODR120101MDEMOGA5", "1B"], ["Santiago Morales Gil", "MOGS120202HDEMONA6", "1A"],
    ["Camila Vargas León", "VALC110303MDEMOMA7", "2A"], ["Emiliano Castro Paz", "CAPE100404HDEMOMA8", "3A"],
  ];
  const sid: Record<string, string> = {};
  for (const [name, key, g] of students) {
    const matricula = `DEMO-${key.slice(0, 4)}`;
    const found = await db.from("students").select("id").eq("school_id", school.id).eq("enrollment_code", matricula).maybeSingle();
    const s = found.data ?? must(await db.from("students").insert({ school_id: school.id, full_name: name, enrollment_code: matricula }).select("id").single(), "estudiante");
    sid[key] = s.id;
    await db.from("student_enrollments").upsert({ student_id: s.id, cycle_id: cycle.id, group_id: groups[g] }, { onConflict: "student_id,cycle_id" });
    await db.from("student_link_codes").upsert({ student_id: s.id }, { onConflict: "student_id", ignoreDuplicates: true });
  }

  // Familias
  const fam = await user(`familia@${DOMAIN}`, "Patricia Ruiz Gómez", "guardian", school.id, "+52 311 123 4567");
  const fam2 = await user(`luis.lopez@${DOMAIN}`, "Luis López Martínez", "guardian", school.id, "+52 311 765 4321");
  const fam3 = await user(`gabriela.torres@${DOMAIN}`, "Gabriela Torres Aguilar", "guardian", school.id);
  const links = [
    [fam, "HERS120304MDEMOFA1", "madre", "approved"], [fam, "HERD100506HDEMOGA2", "madre", "approved"],
    [fam2, "LOCV120708MDEMOLA3", "padre", "approved"], [fam3, "TODR120101MDEMOGA5", "madre", "pending"],
  ] as const;
  for (const [g, key, rel, status] of links) {
    await db.from("guardian_students").upsert({ school_id: school.id, guardian_id: g, student_id: sid[key], relationship: rel, status, reviewed_by: status === "approved" ? admin : null, reviewed_at: status === "approved" ? new Date().toISOString() : null },
      { onConflict: "guardian_id,student_id" });
  }
  await db.from("profiles").update({ status: "active" }).in("id", [fam, fam2]);

  // Citas de ejemplo en distintos estados (inserción directa: datos históricos)
  await db.from("appointments").delete().in("guardian_id", [fam, fam2]);
  const appt = (o: Record<string, unknown>) => ({ school_id: school.id, cycle_id: cycle.id, folio: `SC-DEMO-${Math.random().toString(36).slice(2, 8).toUpperCase()}`, location: "Aula 12, edificio B", ...o });
  const rows = [
    appt({ teacher_id: teachers.laura, guardian_id: fam, student_id: sid.HERS120304MDEMOFA1, group_id: groups["1A"], starts_at: isoAt(dayOf(2, -2), "08:55"), ends_at: isoAt(dayOf(2, -2), "09:10"), status: "attended", initiated_by: "guardian", reason_category: "academic", reason_text: "Quiero saber cómo va en fracciones." }),
    appt({ teacher_id: teachers.ana, guardian_id: fam, student_id: sid.HERD100506HDEMOGA2, group_id: groups["3A"], starts_at: isoAt(dayOf(1, -1), "13:20"), ends_at: isoAt(dayOf(1, -1), "13:35"), status: "no_show", initiated_by: "teacher", reason_category: "behavior", location: "Sala de maestros" }),
    appt({ teacher_id: teachers.jorge, guardian_id: fam2, student_id: sid.LOCV120708MDEMOLA3, group_id: groups["1A"], starts_at: isoAt(dayOf(4, -1), "08:40"), ends_at: isoAt(dayOf(4, -1), "09:00"), status: "attended", initiated_by: "guardian", reason_category: "activities", location: "Laboratorio de Ciencias" }),
    appt({ teacher_id: teachers.raul, guardian_id: fam2, student_id: sid.LOCV120708MDEMOLA3, group_id: groups["1A"], starts_at: isoAt(dayOf(1, -1), "13:20"), ends_at: isoAt(dayOf(1, -1), "13:30"), status: "cancelled", initiated_by: "guardian", reason_category: "attendance", cancel_reason: "Tuve un compromiso laboral.", location: "Cancha techada" }),
    appt({ teacher_id: teachers.laura, guardian_id: fam, student_id: sid.HERS120304MDEMOFA1, group_id: groups["1A"], starts_at: isoAt(dayOf(2, 0), "09:10"), ends_at: isoAt(dayOf(2, 0), "09:25"), status: "confirmed", initiated_by: "guardian", reason_category: "follow_up", reason_text: "Seguimiento a los acuerdos de la reunión anterior." }),
    appt({ teacher_id: teachers.jorge, guardian_id: fam, student_id: sid.HERS120304MDEMOFA1, group_id: groups["1A"], starts_at: isoAt(dayOf(4, 0), "09:00"), ends_at: isoAt(dayOf(4, 0), "09:20"), status: "pending", awaiting_role: "teacher", initiated_by: "guardian", reason_category: "grades", reason_text: "Dudas sobre la calificación del proyecto.", location: "Laboratorio de Ciencias" }),
    appt({ teacher_id: teachers.laura, guardian_id: fam2, student_id: sid.LOCV120708MDEMOLA3, group_id: groups["1A"], starts_at: isoAt(dayOf(4, 0), "08:40"), ends_at: isoAt(dayOf(4, 0), "08:55"), status: "pending", awaiting_role: "teacher", initiated_by: "guardian", reason_category: "behavior", reason_text: "Me preocupa su relación con un compañero." }),
    appt({ teacher_id: teachers.ana, guardian_id: fam, student_id: sid.HERD100506HDEMOGA2, group_id: groups["3A"], starts_at: isoAt(dayOf(1, 1), "13:20"), ends_at: isoAt(dayOf(1, 1), "13:35"), status: "pending", awaiting_role: "guardian", initiated_by: "teacher", reason_category: "guidance", last_message: "Me gustaría platicar sobre la orientación vocacional de Diego.", location: "Sala de maestros" }),
  ];
  const inserted = must(await db.from("appointments").insert(rows).select("id, status, teacher_id"), "citas");
  const attended = inserted.find((a) => a.status === "attended" && a.teacher_id === teachers.laura)!;
  await db.from("appointment_notes").insert([
    { appointment_id: attended.id, author_id: teachers.laura, kind: "agreement", body: "Sofía practicará 20 minutos diarios de fracciones con el cuadernillo de apoyo.", shared_with_guardian: true },
    { appointment_id: attended.id, author_id: teachers.laura, kind: "commitment", body: "La familia revisará la libreta de tareas cada viernes.", shared_with_guardian: true, due_on: dayOf(5, 1) },
    { appointment_id: attended.id, author_id: teachers.laura, kind: "private", body: "Muestra más confianza cuando trabaja en equipo; sentarla con Valentina.", shared_with_guardian: false },
  ]);

  await db.from("teacher_blackouts").delete().eq("teacher_id", teachers.raul);
  await db.from("teacher_blackouts").insert({ school_id: school.id, teacher_id: teachers.raul, starts_at: isoAt(dayOf(3, 0), "00:00"), ends_at: isoAt(dayOf(3, 0), "23:59"), reason: "Torneo deportivo zona escolar" });

  await db.from("announcements").delete().eq("author_id", admin);
  await db.from("announcements").insert([
    { school_id: school.id, author_id: admin, title: "Bienvenidos a Severo Conecta", body: "A partir de hoy pueden agendar reuniones con los docentes desde su celular. Si aún no tienen su código de vinculación, solicítenlo en la dirección.", audience: "all", pinned: true },
    { school_id: school.id, author_id: admin, title: "Entrega de boletas del primer periodo", body: "La entrega de boletas será el próximo viernes de 8:00 a 10:00 h en cada salón. Les esperamos.", audience: "guardians" },
  ]);

  console.log(`\n✔ Datos de demostración listos. Contraseña para todas las cuentas: ${PASSWORD}`);
  console.log(`  Dirección: direccion@${DOMAIN}`);
  console.log(`  Docente:   docente@${DOMAIN} (también jorge.ruiz, ana.villa, raul.ibarra)`);
  console.log(`  Familia:   familia@${DOMAIN} (también luis.lopez; gabriela.torres está en verificación)`);
  console.log(`  Activa NEXT_PUBLIC_DEMO_MODE=true para mostrar los accesos rápidos en /ingresar.\n`);
}

(process.argv.includes("--reset") ? reset() : seed()).catch((e) => { console.error("✖", e.message ?? e); process.exit(1); });
