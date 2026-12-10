import { motion, useReducedMotion } from "framer-motion";
import {
  ChartBar,
  DownloadSimple,
  Pulse,
  Sparkle,
  TrendUp,
  Warning,
} from "@phosphor-icons/react";
import { computeDay, employeesOfBranch, useGams } from "../lib/store";
import { addDaysISO, formatDual, todayISO } from "../lib/ethiopian";
import { branches, seedStreaks } from "../data/demo";
import type { AttendanceStatus } from "../types";

const statusTone: Record<AttendanceStatus, string> = {
  present: "text-[#4fd07f]",
  late: "text-gams-gold",
  absent: "text-gams-crimson",
  leave: "text-gams-muted",
  "early-out": "text-[#8fb6ff]",
};

export default function Dashboard() {
  const {
    t,
    lang,
    role,
    employees,
    records,
    currentEmployeeId,
    exportData,
    shiftFor,
    branchName,
  } = useGams();
  const reduce = useReducedMotion();
  const today = todayISO();

  const me = employees.find((e) => e.id === currentEmployeeId);
  const scopedBranch =
    role === "branch_manager" || role === "line_supervisor"
      ? me?.branchId
      : undefined;

  const staff = employeesOfBranch(employees, scopedBranch);
  const staffIds = new Set(staff.map((e) => e.id));
  const todays = records.filter(
    (r) => r.date === today && staffIds.has(r.employeeId),
  );

  const present = todays.filter((r) => r.status === "present").length;
  const late = todays.filter((r) => r.status === "late").length;
  const absent = todays.filter((r) => r.status === "absent").length;
  const onLeave = todays.filter((r) => r.status === "leave").length;
  const weekDays = Array.from({ length: 7 }, (_, i) => addDaysISO(today, -i));
  const weekRecords = records.filter(
    (r) => staffIds.has(r.employeeId) && weekDays.includes(r.date),
  );
  const otWeek = weekRecords.reduce(
    (sum, r) => sum + computeDay(r, shiftFor(r.employeeId)).ot,
    0,
  );

  const visibleBranches = scopedBranch
    ? branches.filter((b) => b.id === scopedBranch)
    : branches;

  const branchStats = visibleBranches.map((branch) => {
    const roster = employees.filter((e) => e.branchId === branch.id);
    const rosterIds = new Set(roster.map((e) => e.id));
    const recent = records.filter(
      (r) => rosterIds.has(r.employeeId) && weekDays.includes(r.date),
    );
    const attended = recent.filter(
      (r) => r.status === "present" || r.status === "late",
    ).length;
    const slots = roster.length * weekDays.length;
    const rate = slots ? Math.round((attended / slots) * 100) : 0;
    const overtime = recent.reduce(
      (sum, r) => sum + computeDay(r, shiftFor(r.employeeId)).ot,
      0,
    );
    return {
      branch,
      rate,
      overtime: Math.round(overtime * 10) / 10,
      headcount: roster.length,
    };
  });

  const leaderboard = [...staff]
    .sort((a, b) => (seedStreaks[b.id] ?? 0) - (seedStreaks[a.id] ?? 0))
    .slice(0, 5);

  const wellness = staff
    .map((emp) => {
      const shift = shiftFor(emp.id);
      const recent = records
        .filter((r) => r.employeeId === emp.id)
        .sort((a, b) => (a.date < b.date ? 1 : -1))
        .slice(0, 7);
      const nightCount = shift.night ? recent.length : 0;
      const ot = recent.reduce((sum, r) => sum + computeDay(r, shift).ot, 0);
      const score = Math.min(100, Math.round(nightCount * 9 + ot * 6));
      return { emp, score, ot: Math.round(ot * 10) / 10 };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);

  const kpis = [
    { label: t("status.present"), value: present, tone: "text-[#4fd07f]" },
    { label: t("status.late"), value: late, tone: "text-gams-gold" },
    { label: t("status.absent"), value: absent, tone: "text-gams-crimson" },
    { label: t("status.leave"), value: onLeave, tone: "text-gams-muted" },
  ];

  const chartW = 470;
  const chartH = 170;
  const slot = chartW / Math.max(1, branchStats.length);

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono-tel text-[13px] tracking-[0.18em] text-gams-gold uppercase">
            01 / {t("common.branch")}
          </p>
          <h1 className="font-display mt-1 text-3xl leading-tight text-gams-ink sm:text-4xl">
            {t("title.dashboard")}
          </h1>
          <p className="mt-2 max-w-2xl text-base text-gams-muted">
            {scopedBranch
              ? `${branchName(scopedBranch)} — ${t("dash.subtitleBranch")} `
              : `${t("dash.subtitleAll")} `}
            <span className="text-gams-ink">{formatDual(today, lang)}</span>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => exportData("json", scopedBranch)}
            className="inline-flex items-center gap-2 rounded-lg border border-gams-line bg-gams-panel px-3.5 py-2.5 text-sm font-semibold text-gams-ink transition-colors hover:border-gams-gold/60 hover:text-gams-gold"
          >
            <DownloadSimple size={16} /> JSON
          </button>
          <button
            type="button"
            onClick={() => exportData("csv", scopedBranch)}
            className="inline-flex items-center gap-2 rounded-lg border border-gams-gold/50 bg-gams-gold px-3.5 py-2.5 text-sm font-semibold text-[#1a1d11] transition-colors hover:bg-[#e0bd4d]"
          >
            <DownloadSimple size={16} weight="bold" /> CSV
          </button>
        </div>
      </header>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-2 xl:grid-cols-5">
        {kpis.map((k) => (
          <div
            key={k.label}
            className="tibeb-frame px-4 py-4"
          >
            <p className="text-[13px] font-medium tracking-wide text-gams-muted uppercase">
              {k.label}
            </p>
            <p
              className={`font-mono-tel mt-2 text-3xl font-bold ${k.tone}`}
            >
              {k.value}
            </p>
            <p className="mt-1 text-[13px] text-gams-muted">
              {t("dash.of")} {staff.length} {t("dash.onRoster")}
            </p>
          </div>
        ))}
        <div className="tibeb-frame px-4 py-4">
          <p className="text-[13px] font-medium tracking-wide text-gams-muted uppercase">
            {t("common.overtime")} · 7d
          </p>
          <p className="font-mono-tel mt-2 flex items-baseline gap-1 text-3xl font-bold text-gams-ink">
            {otWeek.toFixed(1)}
            <span className="text-sm font-medium text-gams-muted">h</span>
          </p>
          <p className="mt-1 text-[13px] text-gams-muted">
            {t("dash.weighted")}
          </p>
        </div>
      </section>

      <div className="grid items-start gap-5 lg:grid-cols-[1.35fr_1fr]">
        <section className="tibeb-frame px-5 py-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="font-mono-tel text-[13px] tracking-[0.18em] text-gams-gold uppercase">
                02 / {t("dash.attendanceKicker")}
              </p>
              <h2 className="font-display mt-1 text-xl text-gams-ink">
                {t("dash.chartTitle")}
              </h2>
            </div>
            <ChartBar size={22} className="text-gams-gold" />
          </div>

          <svg
            viewBox={`0 0 ${chartW} ${chartH}`}
            className="mt-4 h-auto w-full"
            role="img"
            aria-label="Attendance rate by branch"
          >
            {[0, 25, 50, 75, 100].map((line) => {
              const y = chartH - 34 - (line / 100) * (chartH - 54);
              return (
                <g key={line}>
                  <line
                    x1={0}
                    x2={chartW}
                    y1={y}
                    y2={y}
                    stroke="#38424F"
                    strokeWidth="1"
                    strokeDasharray={line === 0 ? "0" : "3 5"}
                  />
                  <text
                    x={2}
                    y={y - 4}
                    fill="#6d7885"
                    fontSize="9"
                    fontFamily="ui-monospace, monospace"
                  >
                    {line}%
                  </text>
                </g>
              );
            })}
            {branchStats.map((stat, i) => {
              const barH = Math.max(3, (stat.rate / 100) * (chartH - 54));
              const x = i * slot + slot * 0.28;
              const w = slot * 0.44;
              const y = chartH - 34 - barH;
              const fill =
                stat.rate >= 85
                  ? "#078930"
                  : stat.rate >= 65
                    ? "#D4AF37"
                    : "#DA121A";
              return (
                <g key={stat.branch.id}>
                  <rect
                    x={x}
                    y={chartH - 34 - (chartH - 54)}
                    width={w}
                    height={chartH - 54}
                    fill="#1d242c"
                    rx="3"
                  />
                  <rect x={x} y={y} width={w} height={barH} fill={fill} rx="3" />
                  <text
                    x={x + w / 2}
                    y={y - 6}
                    fill="#EDE6D6"
                    fontSize="10"
                    textAnchor="middle"
                    fontFamily="ui-monospace, monospace"
                  >
                    {stat.rate}%
                  </text>
                  <text
                    x={x + w / 2}
                    y={chartH - 18}
                    fill="#9AA5B1"
                    fontSize="10"
                    textAnchor="middle"
                    fontFamily="ui-monospace, monospace"
                  >
                    {stat.branch.code}
                  </text>
                </g>
              );
            })}
          </svg>

          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {branchStats.map((stat) => (
              <li
                key={stat.branch.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-gams-line/80 bg-[#1d242c] px-3 py-2"
              >
                <span className="truncate text-[13px] text-gams-ink">
                  {stat.branch.name}
                </span>
                <span className="font-mono-tel shrink-0 text-[13px] text-gams-muted">
                  {stat.headcount} · {stat.overtime.toFixed(1)}h OT
                </span>
              </li>
            ))}
          </ul>
        </section>

        <div className="space-y-5">
          <section className="tibeb-frame px-5 py-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="font-mono-tel text-[13px] tracking-[0.18em] text-gams-gold uppercase">
                  03 / {t("dash.punctualityKicker")}
                </p>
                <h2 className="font-display mt-1 text-xl text-gams-ink">
                  {t("dash.leaderboard")}
                </h2>
              </div>
              <TrendUp size={22} className="text-[#4fd07f]" />
            </div>
            <ol className="mt-4 space-y-2">
              {leaderboard.map((emp, i) => {
                const streak = seedStreaks[emp.id] ?? 0;
                const gold = streak >= 10;
                const emerald = streak >= 5 && !gold;
                return (
                  <motion.li
                    key={emp.id}
                    initial={reduce ? false : { x: -10, opacity: 1 }}
                    animate={{ x: 0, opacity: 1 }}
                    transition={{
                      duration: 0.4,
                      delay: i * 0.06,
                      ease: [0.22, 1, 0.36, 1] as const,
                    }}
                    className="flex items-center gap-3 rounded-lg border border-gams-line/80 bg-[#1d242c] px-3 py-2"
                  >
                    <span className="font-mono-tel w-5 text-[13px] text-gams-muted">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <span className="grid h-8 w-8 place-items-center rounded-md border border-gams-line bg-gams-raised font-mono-tel text-[13px] font-semibold text-gams-gold">
                      {emp.name
                        .split(" ")
                        .map((p) => p[0])
                        .join("")}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-gams-ink">
                        {emp.name}
                      </span>
                      <span className="block truncate text-[13px] text-gams-muted">
                        {branchName(emp.branchId)}
                      </span>
                    </span>
                    <span
                      className={`font-mono-tel shrink-0 rounded-full border px-2 py-0.5 text-[13px] font-semibold ${
                        gold
                          ? "border-gams-gold/60 bg-gams-gold/15 text-gams-gold"
                          : emerald
                            ? "border-gams-emerald/60 bg-gams-emerald/15 text-[#4fd07f]"
                            : "border-gams-line bg-gams-panel text-gams-muted"
                      }`}
                    >
                      {streak}d
                    </span>
                  </motion.li>
                );
              })}
            </ol>
            <p className="mt-3 flex items-center gap-1.5 text-[13px] text-gams-muted">
              <Sparkle size={13} className="text-gams-gold" />
              {t("dash.leaderNote")}
            </p>
          </section>

          <section className="tibeb-frame px-5 py-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="font-mono-tel text-[13px] tracking-[0.18em] text-gams-gold uppercase">
                  04 / {t("dash.harmonyKicker")}
                </p>
                <h2 className="font-display mt-1 text-xl text-gams-ink">
                  {t("dash.fatigue")}
                </h2>
              </div>
              <Pulse size={22} className="text-gams-gold" />
            </div>
            <ul className="mt-4 space-y-3">
              {wellness.map((row) => {
                const tone =
                  row.score >= 70
                    ? "bg-gams-crimson"
                    : row.score >= 40
                      ? "bg-gams-gold"
                      : "bg-gams-emerald";
                return (
                  <li key={row.emp.id}>
                    <div className="flex items-center justify-between gap-2 text-[13px]">
                      <span className="truncate font-semibold text-gams-ink">
                        {row.emp.name}
                      </span>
                      <span className="font-mono-tel text-gams-muted">
                        {row.score}/100
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#1d242c]">
                      <div
                        className={`h-full rounded-full ${tone}`}
                        style={{ width: `${Math.max(6, row.score)}%` }}
                      />
                    </div>
                    <p className="mt-1 text-[13px] text-gams-muted">
                      {row.ot}h {t("dash.fatigueOt")}
                    </p>
                  </li>
                );
              })}
            </ul>
            {wellness[0] && wellness[0].score >= 70 ? (
              <p className="mt-3 flex items-start gap-1.5 rounded-lg border border-gams-crimson/40 bg-gams-crimson/10 px-3 py-2 text-[13px] text-[#ff9a9f]">
                <Warning size={14} className="mt-0.5 shrink-0" />
                {t("dash.rotateAlert")}
              </p>
            ) : (
              <p className="mt-3 text-[13px] text-gams-muted">
                {t("dash.fatigueNote")}
              </p>
            )}
          </section>
        </div>
      </div>

      <section className="tibeb-frame overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gams-line px-5 py-3">
          <h2 className="font-display text-xl text-gams-ink">
            {t("common.today")} · {t("dash.liveLedger")}
          </h2>
          <span className="font-mono-tel text-[13px] text-gams-muted">
            {todays.length} {t("dash.records")}
          </span>
        </div>
        <div className="scroll-slim overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead>
              <tr className="border-b border-gams-line/70 text-[13px] tracking-wide text-gams-muted uppercase">
                <th className="px-5 py-2.5 font-medium">{t("common.employee")}</th>
                <th className="px-3 py-2.5 font-medium">{t("common.branch")}</th>
                <th className="px-3 py-2.5 font-medium">{t("dash.in")}</th>
                <th className="px-3 py-2.5 font-medium">{t("dash.out")}</th>
                <th className="px-3 py-2.5 font-medium">{t("common.status")}</th>
                <th className="px-5 py-2.5 text-right font-medium">
                  {t("common.hours")}
                </th>
              </tr>
            </thead>
            <tbody>
              {todays
                .sort((a, b) => a.employeeId.localeCompare(b.employeeId))
                .map((rec) => {
                  const emp = employees.find((e) => e.id === rec.employeeId);
                  const computed = computeDay(rec, shiftFor(rec.employeeId));
                  return (
                    <tr
                      key={rec.id}
                      className="border-b border-gams-line/40 last:border-0 hover:bg-gams-raised/40"
                    >
                      <td className="px-5 py-2.5 font-medium text-gams-ink">
                        {emp?.name ?? rec.employeeId}
                      </td>
                      <td className="px-3 py-2.5 text-[13px] text-gams-muted">
                        {emp ? branchName(emp.branchId) : "—"}
                      </td>
                      <td className="font-mono-tel px-3 py-2.5 text-[13px] text-gams-ink">
                        {rec.inAt ?? "—"}
                      </td>
                      <td className="font-mono-tel px-3 py-2.5 text-[13px] text-gams-ink">
                        {rec.outAt ?? "—"}
                      </td>
                      <td
                        className={`px-3 py-2.5 text-[13px] font-semibold ${statusTone[rec.status]}`}
                      >
                        {t(`status.${rec.status}`)}
                      </td>
                      <td className="font-mono-tel px-5 py-2.5 text-right text-[13px] text-gams-ink">
                        {rec.outAt ? (
                          <>
                            {computed.regular.toFixed(1)}
                            {computed.ot > 0 ? ` +${computed.ot.toFixed(1)}` : ""}
                          </>
                        ) : rec.inAt ? (
                          <span className="text-gams-gold">{t("dash.onPost")}</span>
                        ) : (
                          <span className="text-gams-muted">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}