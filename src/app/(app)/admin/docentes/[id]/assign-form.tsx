"use client";
import { ActionForm } from "@/components/app/form-action";
import { Button } from "@/components/ui/button";
import { Checkbox, Select } from "@/components/ui/form";
import { assignTeacher } from "../../actions";

export function AssignTeacherForm({ teacherId, groups, subjects }: { teacherId: string; groups: { id: string; label: string }[]; subjects: { id: string; name: string }[] }) {
  return (
    <ActionForm action={assignTeacher} className="gap-2 rounded-xl bg-slate-50 p-3">
      {({ pending }) => (
        <>
          <input type="hidden" name="teacher_id" value={teacherId} />
          <Select name="group_id" defaultValue="" aria-label="Grupo" className="h-10"><option value="" disabled>Grupo…</option>{groups.map((g) => <option key={g.id} value={g.id}>{g.label}</option>)}</Select>
          <Select name="subject_id" defaultValue="" aria-label="Asignatura" className="h-10"><option value="" disabled>Asignatura…</option>{subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select>
          <div className="flex items-center justify-between"><label className="flex items-center gap-2 text-sm"><Checkbox name="is_tutor" /> Tutor(a) del grupo</label>
            <Button type="submit" size="sm" loading={pending}>Asignar</Button></div>
        </>
      )}
    </ActionForm>
  );
}
