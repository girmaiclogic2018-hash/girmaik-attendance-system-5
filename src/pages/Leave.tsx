import { useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Check, FileText, Plus, X } from "@phosphor-icons/react";
import { useGams } from "../lib/store";
import { daysInclusive, formatDate, todayISO } from "../lib/ethiopian";
import type { LeaveStatus, LeaveType } from "../types";

const TYPES: LeaveType[] = ["annual", "sick", "parental", "field"];
const ENTITLEMENT: Record<LeaveType, number> = {
  annual: 24,
  sick: 12,
  parental: 30,
  field: 18,
};

const STATUS_CHIP: Record<LeaveStatus, string> = {
  pending: "border-gams-gold/55 bg-gams-gold/15 text-gams-gold",
  approved: "border-gams-emerald/55 bg-gams-emerald/15 text-[#4fd07f]",
  rejected: "border-gams-crimson/55 bg-gams-crimson/15 text-[#ff9a9f]",
};

const selectBase = "gams-input px-3 py-2.5 text-sm";

export default function Leave() {
  const {
    t,
    lang,
    calendar,
    role,
    employees,
    leaves,
    currentEmployeeId,
    requestLeave,
    decideLeave,
  } = useGams();
  const reduce = useReducedMotion();

  const today = todayISO();
  const [type, setType] = useState<LeaveType>("annual");
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);

  const me = employees.find((e) => e.id === currentEmployeeId);
  const canDecide =
    role === "super_admin" ||
    role === "hr_director" ||
    role === "branch_manager";
  const scoped = useMemo(() => {
    if (role === "branch_manager" && me) {
      return leaves.filter(
        (l) => employees.find((e) => e.id === l.employeeId)?.branchId === me.branchId,
      );
    }
    return leaves;
  }, [leaves, role, me, employees]);

  const balances = TYPES.map((leaveType) => {
    const used = leaves
      .filter(
        (l) =>
          l.employeeId === currentEmployeeId &&
          l.type === leaveType &&
          l.status === "approved",
      )
      .reduce((sum, l) => sum + daysInclusive(l.from, l.to), 0);
    return {
      type: leaveType,
      used,
      left: Math.max(0, ENTITLEMENT[leaveType] - used),
      total: ENTITLEMENT[leaveType],
    };
  });

  const pendingCount = scoped.filter((l) => l.status === "pending").length;

  function submit() {
    if (from > to) {
      setError(t("leave.errRange"));
      return;
    }
    if (reason.trim().length < 8) {
      setError(t("leave.errReason"));
      return;
    }
    setError(null);
    requestLeave({ employeeId: currentEmployeeId, type, from, to, reason: reason.trim() });
    setFlash(t("leave.flashSubmitted"));
    setReason("");
  }

  const nameOf = (id: string) =>
    employees.find((e) => e.id === id)?.name ?? id;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono-tel text-[13px] tracking-[0.18em] text-gams-gold uppercase">
            09 / {t("nav.leave")}
          </p>
          <h1 className="font-display mt-1 text-3xl leading-tight text-gams-ink sm:text-4xl">
            {t("title.leave")}
          </h1>
          <p className="mt-2 max-w-2xl text-base text-gams-muted">
            {t("leave.subtitle")}
          </p>
        </div>
        <span className="font-mono-tel rounded-lg border border-gams-line bg-gams-panel px-3 py-2 text-[13px] text-gams-muted">
          {pendingCount} {t("leave.pending")} · {scoped.length} {t("leave.totalCount")}
        </span>
      </header>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {balances.map((b) => (
          <div key={b.type} className="tibeb-frame px-4 py-4">
            <p className="text-[13px] font-medium tracking-wide text-gams-muted uppercase">
              {t(`leave.${b.type}`)}
            </p>
            <p className="font-mono-tel mt-1.5 flex items-baseline gap-1 text-2xl font-bold text-gams-ink">
              {b.left}
              <span className="text-[13px] font-medium text-gams-muted">
                / {b.total} {t("leave.daysLeft")}
              </span>
            </p>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#1d242c]">
              <div
                className="h-full rounded-full bg-gams-gold"
                style={{ width: `${Math.min(100, (b.used / b.total) * 100)}%` }}
              />
            </div>
            <p className="mt-1.5 text-[13px] text-gams-muted">
              {b.used} {t("leave.used")}
            </p>
          </div>
        ))}
      </section>

      <div className="grid gap-5 lg:grid-cols-[1fr_1.25fr]">
        <section className="tibeb-frame px-5 py-5">
          <h2 className="font-display flex items-center gap-2 text-xl text-gams-ink">
            <Plus size={18} weight="bold" className="text-gams-gold" />
            {t("leave.newRequest")}
          </h2>
          <p className="mt-1 text-[13px] text-gams-muted">
            {t("leave.filedAs")} {me?.name ?? currentEmployeeId} · {me?.nameAm ?? ""}
          </p>

          <div className="mt-4 space-y-3">
            <label className="flex flex-col gap-1.5">
              <span className="text-[13px] font-medium tracking-wide text-gams-muted uppercase">
                {t("leave.type")}
              </span>
              <select
                className={selectBase}
                value={type}
                onChange={(e) => setType(e.target.value as LeaveType)}
              >
                {TYPES.map((lt) => (
                  <option key={lt} value={lt}>
                    {t(`leave.${lt}`)}
                  </option>
                ))}
              </select>
            </label>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1.5">
                <span className="text-[13px] font-medium tracking-wide text-gams-muted uppercase">
                                     {t("leave.from")}
                 </span>
                <input
                  type="date"
                  className={selectBase}
                  value={from}
                  onChange={(e) => setFrom(e.target.value)}
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-[13px] font-medium tracking-wide text-gams-muted uppercase">
                                     {t("leave.to")}
                 </span>
                <input
                  type="date"
                  className={selectBase}
                  value={to}
                  min={from}
                  onChange={(e) => setTo(e.target.value)}
                />
              </label>
            </div>

            <p className="font-mono-tel rounded-lg border border-gams-line/80 bg-[#1d242c] px-3 py-2 text-[13px] text-gams-muted">
              {formatDate(from, calendar, lang)} → {formatDate(to, calendar, lang)} ·{" "}
              {daysInclusive(from, to)} {t("leave.daysUnit")}
            </p>

            <label className="flex flex-col gap-1.5">
              <span className="text-[13px] font-medium tracking-wide text-gams-muted uppercase">
                                 {t("leave.reason")}
               </span>
              <textarea
                className={`${selectBase} min-h-[84px] resize-y`}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder={t("leave.reasonPlaceholder")}
              />
            </label>

            {error && (
              <p className="rounded-lg border border-gams-crimson/45 bg-gams-crimson/12 px-3 py-2 text-[13px] text-[#ff9a9f]">
                {error}
              </p>
            )}

            <button
              type="button"
              onClick={submit}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-gams-gold/50 bg-gams-gold px-4 py-3 text-sm font-bold text-[#1a1d11] transition-colors hover:bg-[#e0bd4d]"
            >
              <FileText size={16} weight="bold" />
              {t("action.submit")}
            </button>

            <AnimatePresence>
              {flash && (
                <motion.p
                  initial={reduce ? false : { y: -6, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="flex items-center gap-2 rounded-lg border border-gams-emerald/45 bg-gams-emerald/12 px-3 py-2 text-[13px] text-[#8ee0ab]"
                >
                  <Check size={14} weight="bold" />
                  {flash}
                </motion.p>
              )}
            </AnimatePresence>
          </div>
        </section>

        <section className="tibeb-frame overflow-hidden">
          <div className="flex items-center justify-between gap-2 border-b border-gams-line px-5 py-3">
            <h2 className="font-display text-xl text-gams-ink">{t("leave.ledger")}</h2>
            <span className="text-[13px] text-gams-muted">
              {canDecide ? t("leave.canDecide") : t("leave.needsHr")}
            </span>
          </div>
          <ul className="divide-y divide-gams-line/50">
            {scoped.map((req) => (
              <li key={req.id} className="px-5 py-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-gams-ink">
                      {nameOf(req.employeeId)}{" "}
                      <span className="font-mono-tel text-[13px] font-normal text-gams-muted">
                        · {req.id}
                      </span>
                    </p>
                    <p className="font-mono-tel mt-0.5 text-[13px] text-gams-muted">
                      {t(`leave.${req.type}`)} · {formatDate(req.from, calendar, lang)} →{" "}
                      {formatDate(req.to, calendar, lang)} ·{" "}
                      {daysInclusive(req.from, req.to)}d
                    </p>
                  </div>
                  <span
                    className={`rounded-full border px-2.5 py-1 text-[13px] font-semibold ${STATUS_CHIP[req.status]}`}
                  >
                    {t(`leave.status.${req.status}`)}
                  </span>
                </div>
                <p className="mt-2 text-[13px] text-gams-muted">{req.reason}</p>
                {canDecide && req.status === "pending" && (
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => decideLeave(req.id, "approved")}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-gams-emerald/55 bg-gams-emerald/15 px-3 py-1.5 text-[13px] font-semibold text-[#8ee0ab] transition-colors hover:bg-gams-emerald/25"
                    >
                      <Check size={13} weight="bold" />
                      {t("action.approve")}
                    </button>
                    <button
                      type="button"
                      onClick={() => decideLeave(req.id, "rejected")}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-gams-crimson/55 bg-gams-crimson/12 px-3 py-1.5 text-[13px] font-semibold text-[#ff9a9f] transition-colors hover:bg-gams-crimson/22"
                    >
                      <X size={13} weight="bold" />
                      {t("action.reject")}
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}