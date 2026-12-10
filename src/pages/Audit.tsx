import { useMemo, useState } from "react";
import { LockKey, MagnifyingGlass, ShieldCheck } from "@phosphor-icons/react";
import { useGams } from "../lib/store";
import { formatDual, formatTimestamp } from "../lib/ethiopian";

export default function Audit() {
  const { t, lang, calendar, audit, employees, role, exportAudit } = useGams();
  const [query, setQuery] = useState("");
  const [actor, setActor] = useState("all");

  const actors = useMemo(
    () => Array.from(new Set(audit.map((a) => a.actorId))),
    [audit],
  );

  const rows = audit.filter((entry) => {
    const matchesActor = actor === "all" || entry.actorId === actor;
    const q = query.trim().toLowerCase();
    const matchesQuery =
      q.length === 0 ||
      entry.action.toLowerCase().includes(q) ||
      entry.ip.toLowerCase().includes(q) ||
      entry.device.toLowerCase().includes(q) ||
      entry.id.toLowerCase().includes(q);
    return matchesActor && matchesQuery;
  });

  const nameOf = (id: string) =>
    employees.find((e) => e.id === id)?.name ?? id;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono-tel text-[13px] tracking-[0.18em] text-gams-gold uppercase">
            10 / {t("nav.audit")}
          </p>
          <h1 className="font-display mt-1 text-3xl leading-tight text-gams-ink sm:text-4xl">
            {t("title.audit")}
          </h1>
          <p className="mt-2 max-w-2xl text-base text-gams-muted">
            {t("audit.subtitle")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => exportAudit("csv")}
            className="rounded-lg border border-gams-line bg-gams-panel px-3 py-2 text-[13px] font-semibold text-gams-ink transition-colors hover:border-gams-gold/60 hover:text-gams-gold"
          >
            {t("export.csv")}
          </button>
          <button
            type="button"
            onClick={() => exportAudit("json")}
            className="rounded-lg border border-gams-line bg-gams-panel px-3 py-2 text-[13px] font-semibold text-gams-ink transition-colors hover:border-gams-gold/60 hover:text-gams-gold"
          >
            {t("export.json")}
          </button>
          <span className="flex items-center gap-2 rounded-lg border border-gams-gold/45 bg-gams-gold/10 px-3 py-2 text-[13px] font-semibold text-gams-gold">
            <LockKey size={15} />
            {t("audit.appendOnly")} · {audit.length} {t("audit.entries")}
          </span>
        </div>
      </header>

      <section className="tibeb-frame flex flex-wrap items-end gap-3 px-5 py-4">
        <label className="flex min-w-[220px] flex-1 flex-col gap-1.5">
          <span className="text-[13px] font-medium tracking-wide text-gams-muted uppercase">
            {t("audit.searchLabel")}
          </span>
          <span className="relative flex items-center">
            <MagnifyingGlass
              size={15}
              className="pointer-events-none absolute left-3 text-gams-muted"
            />
            <input
              type="search"
              className="gams-input w-full py-2.5 pl-9 pr-3 text-sm"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("audit.searchPlaceholder")}
            />
          </span>
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] font-medium tracking-wide text-gams-muted uppercase">
            {t("common.employee")}
          </span>
          <select
            className="gams-input px-3 py-2.5 text-sm"
            value={actor}
            onChange={(e) => setActor(e.target.value)}
          >
            <option value="all">
              {t("audit.allActors")} ({actors.length})
            </option>
            {actors.map((id) => (
              <option key={id} value={id}>
                {nameOf(id)} · {id}
              </option>
            ))}
          </select>
        </label>
        <span className="font-mono-tel ml-auto rounded-lg border border-gams-line bg-[#1d242c] px-3 py-2 text-[13px] text-gams-muted">
          {t("common.role")}: {t(`role.${role}`)}
        </span>
      </section>

      <section className="tibeb-frame overflow-hidden">
        <div className="flex items-center justify-between gap-2 border-b border-gams-line px-5 py-3">
          <h2 className="font-display flex items-center gap-2 text-xl text-gams-ink">
            <ShieldCheck size={20} className="text-gams-gold" />
            {t("audit.ledger")}
          </h2>
          <span className="font-mono-tel text-[13px] text-gams-muted">
            {rows.length} {t("audit.shown")}
          </span>
        </div>

        <ul className="divide-y divide-gams-line/50">
          {rows.map((entry) => (
            <li
              key={entry.id}
              className={`px-5 py-4 ${
                entry.action.startsWith("SECURITY_VIOLATION")
                  ? "bg-gams-crimson/8 shadow-[inset_3px_0_0_#DA121A]"
                  : ""
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p
                    className={`text-sm font-semibold ${
                      entry.action.startsWith("SECURITY_VIOLATION")
                        ? "text-gams-crimson"
                        : "text-gams-ink"
                    }`}
                  >
                    {entry.action}
                  </p>
                  <p className="font-mono-tel mt-1 text-[13px] text-gams-muted">
                    {entry.id} · {formatTimestamp(entry.at, lang, calendar)} ·{" "}
                    {formatDual(entry.at.slice(0, 10), lang)}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-[13px]">
                  <span className="rounded-full border border-gams-line bg-gams-panel px-2.5 py-1 text-gams-ink">
                    {nameOf(entry.actorId)}
                  </span>
                  <span className="font-mono-tel rounded-full border border-gams-gold/40 bg-gams-gold/10 px-2.5 py-1 text-gams-gold">
                    {t(`role.${entry.actorRole}`)}
                  </span>
                  {entry.action.startsWith("SECURITY_VIOLATION") && (
                    <span className="rounded-full border border-gams-crimson/60 bg-gams-crimson/15 px-2.5 py-1 font-semibold text-gams-crimson">
                      {t("audit.security")}
                    </span>
                  )}
                </div>
              </div>

              <div className="font-mono-tel mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-gams-muted">
                <span>{t("checkin.sourceIpLabel")} {entry.ip}</span>
                <span>{t("checkin.deviceLabel")} {entry.device}</span>
              </div>

              <details className="group mt-2">
                <summary className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-gams-line bg-[#1d242c] px-2.5 py-1 text-[13px] font-semibold text-gams-muted transition-colors hover:text-gams-gold">
                  {t("audit.diff")}
                </summary>
                <div className="mt-2 grid gap-2 md:grid-cols-2">
                  <div className="rounded-lg border border-gams-crimson/35 bg-gams-crimson/8 px-3 py-2">
                    <p className="text-[13px] font-semibold tracking-wide text-[#ff9a9f] uppercase">
                      {t("audit.before")}
                    </p>
                    <pre className="font-mono-tel mt-1 overflow-x-auto whitespace-pre-wrap break-words text-[13px] leading-relaxed text-[#ffc4c7]">
{entry.before ?? "null"}
                    </pre>
                  </div>
                  <div className="rounded-lg border border-gams-emerald/35 bg-gams-emerald/8 px-3 py-2">
                    <p className="text-[13px] font-semibold tracking-wide text-[#8ee0ab] uppercase">
                      {t("audit.after")}
                    </p>
                    <pre className="font-mono-tel mt-1 overflow-x-auto whitespace-pre-wrap break-words text-[13px] leading-relaxed text-[#bdf0cd]">
{entry.after ?? "null"}
                    </pre>
                  </div>
                </div>
              </details>
            </li>
          ))}
          {rows.length === 0 && (
            <li className="px-5 py-8 text-center text-sm text-gams-muted">
              {t("audit.empty")}
            </li>
          )}
        </ul>
      </section>

      <p className="flex items-start gap-2 rounded-xl border border-gams-line bg-gams-panel px-4 py-3 text-[13px] text-gams-muted">
        <LockKey size={15} className="mt-0.5 shrink-0 text-gams-gold" />
        {t("audit.note")}
      </p>
    </div>
  );
}