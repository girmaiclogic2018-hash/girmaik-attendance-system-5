import { useEffect, useRef, useState } from "react";
import {
  CalendarDots,
  CaretDown,
  ChartBar,
  Clock,
  FileText,
  Scan,
  ShieldCheck,
  Translate,
  WifiHigh,
  WifiSlash,
} from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { useGams } from "../lib/store";
import { LANGS } from "../i18n";
import { formatClock, formatDual, todayISO } from "../lib/ethiopian";
import { FOUNDER } from "../data/demo";
import type { Role, TabId } from "../types";

const ROLES: Role[] = [
  "super_admin",
  "hr_director",
  "branch_manager",
  "line_supervisor",
  "customs_officer",
];

interface NavItem {
  id: TabId;
  labelKey: string;
  icon: typeof ChartBar;
  roles: Role[];
}

export const NAV_ITEMS: NavItem[] = [
  {
    id: "dashboard",
    labelKey: "nav.dashboard",
    icon: ChartBar,
    roles: ["super_admin", "hr_director", "branch_manager", "line_supervisor"],
  },
  {
    id: "checkin",
    labelKey: "nav.checkin",
    icon: Scan,
    roles: ["super_admin", "branch_manager", "line_supervisor", "customs_officer"],
  },
  {
    id: "roster",
    labelKey: "nav.roster",
    icon: CalendarDots,
    roles: ["super_admin", "hr_director", "branch_manager", "line_supervisor"],
  },
  {
    id: "leave",
    labelKey: "nav.leave",
    icon: FileText,
    roles: [
      "super_admin",
      "hr_director",
      "branch_manager",
      "line_supervisor",
      "customs_officer",
    ],
  },
  {
    id: "audit",
    labelKey: "nav.audit",
    icon: ShieldCheck,
    roles: ["super_admin", "hr_director", "branch_manager"],
  },
];

export function allowedTabs(role: Role): TabId[] {
  return NAV_ITEMS.filter((n) => n.roles.includes(role)).map((n) => n.id);
}

function LogoMark() {
  return (
    <span className="relative grid h-11 w-11 shrink-0 place-items-center rounded-[10px] border border-gams-gold/45 bg-gams-raised shadow-[0_1px_0_rgba(212,175,55,0.25)_inset]">
      <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true">
        <path
          d="M12 1.8 22.2 12 12 22.2 1.8 12Z"
          fill="none"
          stroke="#D4AF37"
          strokeWidth="1.3"
        />
        <path
          d="M12 6.2 17.8 12 12 17.8 6.2 12Z"
          fill="#D4AF37"
          fillOpacity="0.2"
          stroke="#D4AF37"
          strokeWidth="0.8"
        />
        <path d="M12 9.4 14.6 12 12 14.6 9.4 12Z" fill="#D4AF37" />
      </svg>
    </span>
  );
}

function Control({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-[13px] font-medium tracking-wide text-gams-muted uppercase">
        {label}
      </span>
      <span className="relative flex items-center">
        {children}
        <CaretDown
          size={12}
          weight="bold"
          className="pointer-events-none absolute right-2.5 text-gams-muted"
        />
      </span>
    </label>
  );
}

const selectClass =
  "gams-input appearance-none py-1.5 pl-2.5 pr-7 text-[13px] font-medium";

export function Shell({
  tab,
  onTab,
  children,
}: {
  tab: TabId;
  onTab: (id: TabId) => void;
  children: ReactNode;
}) {
  const {
    t,
    lang,
    calendar,
    role,
    offline,
    queue,
    audit,
    setLang,
    setCalendar,
    setRole,
    setOffline,
  } = useGams();
  const [now, setNow] = useState<Date>(() => new Date());
  const aboutRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const tabs = NAV_ITEMS.filter((n) => n.roles.includes(role));

  return (
    <div className="min-h-screen bg-gams-canvas text-gams-ink">
      <header className="sticky top-0 z-40 border-b border-gams-line bg-gams-canvas/95 backdrop-blur-md">
        <div className="tibeb-band" aria-hidden="true" />
        <div className="mx-auto max-w-[1400px] px-5 sm:px-8">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3 py-3">
            <div className="flex items-center gap-3">
              <LogoMark />
              <div>
                <p className="font-display text-lg leading-tight text-gams-ink">
                  GAMS
                </p>
                <p className="text-[13px] leading-tight text-gams-muted">
                  {t("app.org")}
                </p>
              </div>
            </div>

            <span className="rounded-full border border-gams-gold/60 bg-gams-gold/10 px-3 py-1 font-mono-tel text-[13px] tracking-wide text-gams-gold">
              {t("badge.demo")}
            </span>

            <div className="ml-auto flex flex-wrap items-end gap-x-3 gap-y-2">
              <Control label={t("common.language")}>
                <Translate
                  size={14}
                  className="pointer-events-none absolute left-2 text-gams-gold"
                />
                <select
                  className={`${selectClass} pl-7`}
                  value={lang}
                  onChange={(e) => setLang(e.target.value as typeof lang)}
                  aria-label={t("common.language")}
                >
                  {LANGS.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.native}
                    </option>
                  ))}
                </select>
              </Control>

              <div className="flex flex-col gap-1">
                <span className="text-[13px] font-medium tracking-wide text-gams-muted uppercase">
                  {t("common.calendar")}
                </span>
                <div
                  className="flex overflow-hidden rounded-lg border border-gams-line"
                  role="group"
                  aria-label={t("common.calendar")}
                >
                  {(["eth", "greg"] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setCalendar(mode)}
                      aria-pressed={calendar === mode}
                      className={`px-2.5 py-1.5 text-[13px] font-semibold transition-colors duration-150 ${
                        calendar === mode
                          ? "bg-gams-gold text-[#1a1d11]"
                          : "bg-gams-panel text-gams-muted hover:text-gams-ink"
                      }`}
                    >
                      {mode === "eth"
                        ? t("common.ethiopian")
                        : t("common.gregorian")}
                    </button>
                  ))}
                </div>
              </div>

              <Control label={t("common.role")}>
                <select
                  className={selectClass}
                  value={role}
                  onChange={(e) => setRole(e.target.value as Role)}
                  aria-label={t("common.role")}
                >
                  {ROLES.map((r) => (
                    <option key={r} value={r}>
                      {t(`role.${r}`)}
                    </option>
                  ))}
                </select>
              </Control>

              <div className="flex flex-col gap-1">
                <span className="text-[13px] font-medium tracking-wide text-gams-muted uppercase">
                  {t("common.today")}
                </span>
                <div className="flex items-center gap-2 rounded-lg border border-gams-line bg-gams-panel px-2.5 py-1.5">
                  <Clock size={14} className="text-gams-gold" />
                  <span className="font-mono-tel text-[13px] font-semibold text-gams-ink">
                    {formatClock(now, lang)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-gams-line/70 py-2">
            <nav
              className="scroll-slim -mx-1 flex items-center gap-1 overflow-x-auto px-1"
              aria-label={t("a11y.sections")}
            >
              {tabs.map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onTab(item.id)}
                    aria-current={active ? "page" : undefined}
                    className={`flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition-colors duration-150 ${
                      active
                        ? "bg-gams-raised text-gams-gold shadow-[0_1px_0_rgba(212,175,55,0.3)_inset]"
                        : "text-gams-muted hover:bg-gams-panel hover:text-gams-ink"
                    }`}
                  >
                    <Icon size={16} weight={active ? "fill" : "regular"} />
                    {t(item.labelKey)}
                  </button>
                );
              })}
            </nav>

            <div className="flex items-center gap-3 text-[13px]">
              <span className="hidden text-gams-muted sm:inline">
                {formatDual(todayISO(), lang)}
              </span>
              <button
                type="button"
                onClick={() => setOffline(!offline)}
                aria-pressed={offline}
                title={t("status.toggleHint")}
                className={`flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono-tel text-[13px] transition-colors hover:ring-1 hover:ring-current/30 ${
                  offline
                    ? "border-gams-crimson/50 bg-gams-crimson/10 text-gams-crimson"
                    : "border-gams-emerald/45 bg-gams-emerald/10 text-[#4fd07f]"
                }`}
              >
                {offline ? <WifiSlash size={13} /> : <WifiHigh size={13} />}
                {offline
                  ? queue.length > 0
                    ? `${t("status.offline")} • ${queue.length} ${t("status.recordsQueued")}`
                    : `${t("status.offline")} • ${t("status.localQueue")}`
                  : t("status.onlineSynced")}
              </button>
              <span className="hidden font-mono-tel text-gams-muted lg:inline">
                {audit.length} {t("common.logs")}
              </span>
            </div>
          </div>
        </div>
      </header>

      <main className="radial-vault mx-auto max-w-[1400px] px-5 pt-8 pb-28 sm:px-8 sm:pt-10 sm:pb-28">
        {children}
      </main>

      <footer className="mt-10 border-t border-gams-line bg-[#141920]">
        <div className="tibeb-band-thin" aria-hidden="true" />
        <div className="mx-auto flex max-w-[1400px] flex-col gap-4 px-5 py-7 pb-28 sm:px-8 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="font-display text-base text-gams-ink">
              GAMS · {t("app.org")}
            </p>
            <p className="mt-1 text-[13px] text-gams-muted">
              {t("footer.foundedBy")}{" "}
              <span className="font-semibold text-gams-gold">
                {FOUNDER.name}
              </span>{" "}
              — {FOUNDER.city}
            </p>
            <button
              type="button"
              onClick={() => aboutRef.current?.showModal()}
              className="mt-2 text-[13px] font-semibold text-gams-gold underline decoration-gams-gold/40 underline-offset-4 transition-colors hover:text-gams-ink"
            >
              {t("about.open")}
            </button>
          </div>
          <div className="flex flex-col gap-1 text-[13px] text-gams-muted md:items-end">
            <a
              className="font-mono-tel text-gams-ink transition-colors hover:text-gams-gold"
              href={`mailto:${FOUNDER.email}`}
            >
              {FOUNDER.email}
            </a>
            <a
              className="font-mono-tel transition-colors hover:text-gams-gold"
              href={`tel:${FOUNDER.phone.replace(/\s/g, "")}`}
            >
              {FOUNDER.phone}
            </a>
          </div>
        </div>
        <div className="tibeb-band" aria-hidden="true" />

        <dialog
          ref={aboutRef}
          className="w-[min(92vw,28rem)] rounded-xl border border-gams-line bg-gams-panel p-6 text-gams-ink"
          style={{ boxShadow: "0 30px 80px rgba(0,0,0,0.6)" }}
        >
          <h2 className="font-display text-xl text-gams-ink">{t("about.title")}</h2>
          <p className="mt-3 text-sm leading-relaxed text-gams-muted">{t("about.body")}</p>
          <div className="mt-4 flex flex-col gap-1.5 text-sm">
            <a
              className="font-mono-tel text-gams-ink transition-colors hover:text-gams-gold"
              href={`mailto:${FOUNDER.email}`}
            >
              {FOUNDER.email}
            </a>
            <a
              className="font-mono-tel text-gams-ink transition-colors hover:text-gams-gold"
              href={`tel:${FOUNDER.phone.replace(/\s/g, "")}`}
            >
              {FOUNDER.phone}
            </a>
            <div className="flex gap-4 pt-1">
              <a
                className="font-semibold text-gams-gold underline decoration-gams-gold/40 underline-offset-4"
                href="https://t.me/+2510982422266"
                target="_blank"
                rel="noreferrer"
              >
                Telegram
              </a>
              <a
                className="font-semibold text-gams-gold underline decoration-gams-gold/40 underline-offset-4"
                href="https://wa.me/2510982422266"
                target="_blank"
                rel="noreferrer"
              >
                WhatsApp
              </a>
            </div>
            <p className="text-[13px] text-gams-muted">{FOUNDER.city}</p>
          </div>
          <form method="dialog" className="mt-5">
            <button className="rounded-lg border border-gams-line bg-gams-raised px-4 py-2 text-sm font-semibold text-gams-ink transition-colors hover:text-gams-gold">
              {t("about.close")}
            </button>
          </form>
        </dialog>
      </footer>
    </div>
  );
}