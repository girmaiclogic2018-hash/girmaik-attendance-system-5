import { useMemo, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { CalendarDots, CaretLeft, CaretRight, Clock } from "@phosphor-icons/react";
import { computeDay, employeesOfBranch, useGams } from "../lib/store";
import {
  addDaysISO,
  parseISO,
  toEthiopian,
  todayISO,
  weekdayName,
  weekdayIndex,
} from "../lib/ethiopian";
import { branches, shifts } from "../data/demo";
import type { AttendanceStatus, ShiftId } from "../types";

const CHIP: Record<AttendanceStatus, string> = {
  present: "border-gams-emerald/55 bg-gams-emerald/15 text-[#4fd07f]",
  late: "border-gams-gold/55 bg-gams-gold/15 text-gams-gold",
  absent: "border-gams-crimson/55 bg-gams-crimson/15 text-[#ff9a9f]",
  leave: "border-gams-line bg-gams-panel text-gams-muted",
  "early-out": "border-[#8fb6ff]/45 bg-[#8fb6ff]/12 text-[#8fb6ff]",
};

const CODE: Record<AttendanceStatus, string> = {
  present: "P",
  late: "L",
  absent: "A",
  leave: "LV",
  "early-out": "E",
};

export default function Roster() {
  const {
    t,
    lang,
    calendar,
    role,
    employees,
    records,
    currentEmployeeId,
    assignShift,
    shiftFor,
    exportData,
    offline,
    queue,
  } = useGams();
  const reduce = useReducedMotion();

  const today = todayISO();
  const [weekOffset, setWeekOffset] = useState(0);
  const [branchFilter, setBranchFilter] = useState<string>("all");

  const me = employees.find((e) => e.id === currentEmployeeId);
  const ownBranchOnly = role === "branch_manager" || role === "line_supervisor";
  const canEdit = role === "super_admin" || role === "branch_manager";

  const activeBranch = ownBranchOnly ? me?.branchId : branchFilter === "all" ? undefined : branchFilter;
  const staff = employeesOfBranch(employees, activeBranch);

  const monday = addDaysISO(today, -weekdayIndex(today) + weekOffset * 7);
  const days = Array.from({ length: 7 }, (_, i) => addDaysISO(monday, i));

  const recordMap = useMemo(() => {
    const map = new Map<string, (typeof records)[number]>();
    for (const rec of records) map.set(`${rec.employeeId}|${rec.date}`, rec);
    return map;
  }, [records]);

  const totals = useMemo(() => {
    let regular = 0;
    let lateMin = 0;
    let earlyMin = 0;
    let ot = 0;
    for (const emp of staff) {
      const shift = shiftFor(emp.id);
      for (const day of days) {
        const rec = recordMap.get(`${emp.id}|${day}`);
        const computed = computeDay(rec, shift);
        regular += computed.regular;
        lateMin += computed.lateMin;
        earlyMin += computed.earlyMin;
        ot += computed.ot;
      }
    }
    return {
      regular: Math.round(regular * 10) / 10,
      lateMin,
      earlyMin,
      ot: Math.round(ot * 10) / 10,
    };
  }, [staff, days, recordMap, shiftFor]);

  const weekStartLabel = (isoDate: string) => {
    const e = toEthiopian(parseISO(isoDate));
    return lang === "am" ? `${e.day} ${e.month}` : `${e.day}/${e.month}`;
  };

  const gregLabel = (isoDate: string) => {
    const d = parseISO(isoDate);
    return `${d.getDate()}/${d.getMonth() + 1}`;
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono-tel text-[13px] tracking-[0.18em] text-gams-gold uppercase">
            08 / {t("nav.roster")}
          </p>
          <h1 className="font-display mt-1 text-3xl leading-tight text-gams-ink sm:text-4xl">
            {t("title.roster")}
          </h1>
          <p className="mt-2 max-w-2xl text-base text-gams-muted">
            {canEdit ? t("roster.helperEdit") : t("roster.helperReadonly")}
            {offline && canEdit ? (
              <span className="font-mono-tel ml-1 text-gams-gold">
                · {t("roster.queuedOffline")} ({queue.length})
              </span>
            ) : null}
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          {!ownBranchOnly && (
            <label className="flex flex-col gap-1">
              <span className="text-[13px] font-medium tracking-wide text-gams-muted uppercase">
                {t("common.branch")}
              </span>
              <select
                className="gams-input px-3 py-2 text-sm"
                value={branchFilter}
                onChange={(e) => setBranchFilter(e.target.value)}
              >
                <option value="all">
                  {t("roster.allPosts")} ({branches.length})
                </option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setWeekOffset(weekOffset - 1)}
              className="grid h-10 w-10 place-items-center rounded-lg border border-gams-line bg-gams-panel text-gams-ink transition-colors hover:border-gams-gold/60 hover:text-gams-gold"
              aria-label={t("roster.prevWeek")}
            >
              <CaretLeft size={16} weight="bold" />
            </button>
            <button
              type="button"
              onClick={() => setWeekOffset(0)}
              className="rounded-lg border border-gams-line bg-gams-panel px-3 py-2.5 text-sm font-semibold text-gams-ink transition-colors hover:border-gams-gold/60 hover:text-gams-gold"
            >
              {t("roster.thisWeek")}
            </button>
            <button
              type="button"
              onClick={() => setWeekOffset(weekOffset + 1)}
              className="grid h-10 w-10 place-items-center rounded-lg border border-gams-line bg-gams-panel text-gams-ink transition-colors hover:border-gams-gold/60 hover:text-gams-gold"
              aria-label={t("roster.nextWeek")}
            >
              <CaretRight size={16} weight="bold" />
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => exportData("csv", activeBranch)}
              className="rounded-lg border border-gams-line bg-gams-panel px-3 py-2.5 text-sm font-semibold text-gams-ink transition-colors hover:border-gams-gold/60 hover:text-gams-gold"
            >
              {t("export.csv")}
            </button>
            <button
              type="button"
              onClick={() => exportData("json", activeBranch)}
              className="rounded-lg border border-gams-line bg-gams-panel px-3 py-2.5 text-sm font-semibold text-gams-ink transition-colors hover:border-gams-gold/60 hover:text-gams-gold"
            >
              {t("export.json")}
            </button>
          </div>
        </div>
      </header>

      <section className="tibeb-frame overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gams-line px-5 py-3">
          <h2 className="font-display flex items-center gap-2 text-xl text-gams-ink">
            <CalendarDots size={20} className="text-gams-gold" />
            {calendar === "eth" ? weekStartLabel(monday) : gregLabel(monday)} —{" "}
            {calendar === "eth" ? weekStartLabel(days[6]) : gregLabel(days[6])}
          </h2>
          <span className="font-mono-tel text-[13px] text-gams-muted">
            {staff.length} {t("roster.officers")} · {days.length} {t("roster.days")}
          </span>
        </div>

        <div className="scroll-slim overflow-x-auto">
          <table className="w-full min-w-[900px] border-collapse text-left text-sm">
            <thead>
              <tr className="bg-[#1d242c]">
                <th className="sticky left-0 z-10 bg-[#1d242c] px-4 py-2.5 text-[13px] font-medium tracking-wide text-gams-muted uppercase">
                  {t("common.employee")}
                </th>
                <th className="px-3 py-2.5 text-[13px] font-medium tracking-wide text-gams-muted uppercase">
                  {t("roster.shiftTemplate")}
                </th>
                {days.map((day) => {
                  const isToday = day === today;
                  return (
                    <th
                      key={day}
                      className={`px-2 py-2 text-center text-[13px] font-medium uppercase ${
                        isToday ? "text-gams-gold" : "text-gams-muted"
                      }`}
                    >
                      <span className="block">
                        {weekdayName(lang, weekdayIndex(day))}
                      </span>
                      <span className="font-mono-tel block text-[13px] normal-case">
                        {calendar === "eth" ? weekStartLabel(day) : gregLabel(day)}
                      </span>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {staff.map((emp, rowIdx) => (
                <motion.tr
                  key={emp.id}
                  initial={reduce ? false : { y: 8, opacity: 1 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{
                    duration: 0.32,
                    delay: Math.min(rowIdx * 0.03, 0.4),
                    ease: [0.22, 1, 0.36, 1] as const,
                  }}
                  className="border-t border-gams-line/60 hover:bg-gams-raised/30"
                >
                  <td className="sticky left-0 z-10 bg-gams-panel px-4 py-2">
                    <span className="block text-sm font-semibold text-gams-ink">
                      {emp.name}
                    </span>
                    <span className="font-mono-tel block text-[13px] text-gams-muted">
                      {emp.id} · {emp.branchId.replace("BR-", "")}
                    </span>
                  </td>
                  <td className="px-3 py-2">
                    {canEdit ? (
                      <select
                        className="gams-input px-2 py-1.5 text-[13px]"
                        value={emp.shiftId}
                        onChange={(e) =>
                          assignShift(emp.id, e.target.value as ShiftId)
                        }
                        aria-label={`${t("roster.shiftTemplate")} · ${emp.name}`}
                      >
                        {shifts.map((s) => (
                          <option key={s.id} value={s.id}>
                            {t(`shift.${s.id}`)} · {s.start}–{s.end}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span className="font-mono-tel text-[13px] text-gams-muted">
                        {t(`shift.${emp.shiftId}`)}
                      </span>
                    )}
                  </td>
                  {days.map((day) => {
                    const rec = recordMap.get(`${emp.id}|${day}`);
                    const status: AttendanceStatus = rec?.status ?? "absent";
                    const isFuture = day > today;
                    return (
                      <td key={day} className="px-1.5 py-2 text-center">
                        {isFuture ? (
                          <span className="font-mono-tel text-[13px] text-gams-muted/60">
                            —
                          </span>
                        ) : (
                          <span
                            title={`${emp.name} · ${day} · ${t(`status.${status}`)}`}
                            className={`font-mono-tel inline-flex min-w-[38px] items-center justify-center rounded-md border px-1.5 py-1 text-[13px] font-semibold ${CHIP[status]}`}
                          >
                            {CODE[status]}
                          </span>
                        )}
                      </td>
                    );
                  })}
                </motion.tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-gams-gold/40 bg-[#1d242c]">
                <td className="sticky left-0 z-10 bg-[#1d242c] px-4 py-2.5 text-[13px] font-semibold tracking-wide text-gams-gold uppercase">
                  {t("common.total")}
                </td>
                <td className="px-3 py-2.5 text-[13px] text-gams-muted">
                  {t("common.regular")} {totals.regular}h
                </td>
                <td colSpan={7} className="px-3 py-2.5">
                  <div className="font-mono-tel flex flex-wrap items-center gap-x-5 gap-y-1 text-[13px]">
                    <span className="text-gams-ink">
                      {t("common.regular")}: {totals.regular}h
                    </span>
                    <span className="text-gams-crimson">
                      {t("common.lateMin")}: {totals.lateMin}
                    </span>
                    <span className="text-[#8fb6ff]">
                      {t("common.earlyMin")}: {totals.earlyMin}
                    </span>
                    <span className="text-gams-gold">
                      {t("common.overtime")}: {totals.ot}h
                    </span>
                  </div>
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      <section className="tibeb-frame px-5 py-5">
        <h2 className="font-display flex items-center gap-2 text-xl text-gams-ink">
          <Clock size={20} className="text-gams-gold" />
          {t("roster.legend")}
        </h2>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          {shifts.map((s) => (
            <li
              key={s.id}
              className="rounded-lg border border-gams-line/80 bg-[#1d242c] px-3 py-2.5"
            >
              <p className="font-display text-base text-gams-ink">
                {t(`shift.${s.id}`)}
              </p>
              <p className="font-mono-tel mt-0.5 text-[13px] text-gams-muted">
                {s.start}–{s.end} · {s.hours}h
              </p>
              <p className="mt-1 text-[13px] text-gams-muted">
                {t("roster.otRule")}
              </p>
            </li>
          ))}
        </ul>
        <div className="mt-3 flex flex-wrap gap-2">
          {(["present", "late", "early-out", "absent", "leave"] as AttendanceStatus[]).map(
            (status) => (
              <span
                key={status}
                className={`font-mono-tel inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[13px] font-semibold ${CHIP[status]}`}
              >
                {CODE[status]} · {t(`status.${status}`)}
              </span>
            ),
          )}
        </div>
      </section>
    </div>
  );
}