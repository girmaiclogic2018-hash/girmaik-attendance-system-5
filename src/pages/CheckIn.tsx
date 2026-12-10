import { useEffect, useMemo, useState } from "react";
import {
  ArrowClockwise,
  Buildings,
  Check,
  Clock,
  Fingerprint,
  QrCode,
  Scan,
  Warning,
  WifiHigh,
  WifiSlash,
} from "@phosphor-icons/react";
import { computeDay, deviceFingerprint, useGams } from "../lib/store";
import { branches } from "../data/demo";
import { formatDual, todayISO } from "../lib/ethiopian";

const FENCE_M = 300;

function haversine(
  a: { lat: number; lon: number },
  b: { lat: number; lon: number },
): number {
  const R = 6371000;
  const toRad = (v: number) => (v * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(a.lat)) *
      Math.cos(toRad(b.lat)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return 2 * R * Math.asin(Math.sqrt(h));
}

const STAGE_KEYS = [
  "checkin.stageDetect",
  "checkin.stageLiveness",
  "checkin.stageMatch",
];

export default function CheckIn() {
  const {
    t,
    lang,
    role,
    employees,
    records,
    currentEmployeeId,
    offline,
    queue,
    setOffline,
    checkIn,
    checkOut,
    flushQueue,
    shiftFor,
    reportSecurityViolation,
  } = useGams();

  const [pickedId, setPickedId] = useState(currentEmployeeId);
  const [branchOverride, setBranchOverride] = useState<string | null>(null);
  const [method, setMethod] = useState<"face" | "qr">("face");
  const [stage, setStage] = useState(0);
  const [running, setRunning] = useState(false);
  const [drift, setDrift] = useState(false);
  const [mockGps, setMockGps] = useState(false);
  const [flash, setFlash] = useState<string | null>(null);

  useEffect(() => {
    setPickedId(currentEmployeeId);
  }, [currentEmployeeId]);

  const locked = role === "customs_officer";
  const employeeId = locked ? currentEmployeeId : pickedId;
  const me = employees.find((e) => e.id === employeeId);

  useEffect(() => {
    setBranchOverride(null);
    setStage(0);
  }, [employeeId]);

  const selectable = useMemo(() => {
    if (role === "branch_manager" || role === "line_supervisor") {
      const own = employees.find((e) => e.id === currentEmployeeId);
      return employees.filter((e) => e.branchId === own?.branchId);
    }
    return employees;
  }, [employees, role, currentEmployeeId]);

  const branchId = branchOverride ?? me?.branchId ?? branches[0].id;
  const branch = branches.find((b) => b.id === branchId) ?? branches[0];
  const gps = drift ? { dlat: 0.0026, dlon: -0.0021 } : { dlat: 0.0004, dlon: -0.0006 };
  const here = { lat: branch.lat + gps.dlat, lon: branch.lon + gps.dlon };
  const distance = Math.round(haversine(here, branch));
  const inFence = distance <= FENCE_M && !mockGps;
  const shift = shiftFor(employeeId);

  const todayRecord = records.find(
    (r) => r.employeeId === employeeId && r.date === todayISO(),
  );
  const computed = computeDay(todayRecord, shift);

  const fingerprint = useMemo(() => deviceFingerprint(), []);
  const ip = useMemo(() => {
    let h = employeeId.length * 17;
    for (let i = 0; i < employeeId.length; i += 1) h += employeeId.charCodeAt(i) * 7;
    return `10.8.${h % 40}.${(h * 3) % 190 + 20}`;
  }, [employeeId]);

  useEffect(() => {
    if (!mockGps) return;
    reportSecurityViolation(
      "Mock-GPS toggle enabled — geofence attestation failed",
    );
  }, [mockGps, reportSecurityViolation]);

  function runScan() {
    if (running) return;
    setRunning(true);
    setStage(1);
    setFlash(null);
    window.setTimeout(() => setStage(2), 850);
    window.setTimeout(() => setStage(3), 1650);
    window.setTimeout(() => setRunning(false), 2150);
  }

  function submit() {
    if (!inFence) return;
    if (stage < 3) {
      runScan();
      return;
    }
    checkIn(employeeId, branchId, method);
    setFlash(
      offline ? t("checkin.flashOffline") : t("checkin.flashOnline"),
    );
  }

  const dotR = Math.min(96, (distance / 600) * 96);
  const dotX = 120 + dotR * Math.cos((40 * Math.PI) / 180);
  const dotY = 100 + dotR * Math.sin((40 * Math.PI) / 180);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono-tel text-[13px] tracking-[0.18em] text-gams-gold uppercase">
            05 / {t("nav.checkin")}
          </p>
          <h1 className="font-display mt-1 text-3xl leading-tight text-gams-ink sm:text-4xl">
            {t("title.checkin")}
          </h1>
          <p className="mt-2 text-base text-gams-muted">
            {formatDual(todayISO(), lang)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setOffline(!offline)}
            aria-pressed={offline}
            className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2.5 text-sm font-semibold transition-colors ${
              offline
                ? "border-gams-crimson/60 bg-gams-crimson/15 text-[#ff9a9f]"
                : "border-gams-line bg-gams-panel text-gams-muted hover:text-gams-ink"
            }`}
          >
            {offline ? <WifiSlash size={16} /> : <WifiHigh size={16} />}
            {offline ? t("checkin.offlineMode") : t("checkin.online")}
          </button>
          <button
            type="button"
            onClick={flushQueue}
            disabled={queue.length === 0}
            className="inline-flex items-center gap-2 rounded-lg border border-gams-line bg-gams-panel px-3.5 py-2.5 text-sm font-semibold text-gams-ink transition-colors enabled:hover:border-gams-gold/60 enabled:hover:text-gams-gold disabled:opacity-45"
          >
            <ArrowClockwise size={16} />
            {t("action.sync")} · {queue.length}
          </button>
        </div>
      </header>

      <section className="tibeb-frame grid gap-4 px-5 py-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] font-medium tracking-wide text-gams-muted uppercase">
            {t("common.employee")}
          </span>
          <select
            className="gams-input px-3 py-2.5 text-sm"
            value={employeeId}
            onChange={(e) => setPickedId(e.target.value)}
            disabled={locked}
          >
            {selectable.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name} · {e.id}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] font-medium tracking-wide text-gams-muted uppercase">
            {t("common.branch")} · {t("checkin.geofence")}
          </span>
          <select
            className="gams-input px-3 py-2.5 text-sm"
            value={branchId}
            onChange={(e) => setBranchOverride(e.target.value)}
          >
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </label>
      </section>

      <div className="grid gap-5 lg:grid-cols-[1.05fr_1fr]">
        <section className="tibeb-frame px-5 py-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="font-mono-tel text-[13px] tracking-[0.18em] text-gams-gold uppercase">
                06 / {t("checkin.biometric")}
              </p>
              <h2 className="font-display mt-1 text-xl text-gams-ink">
                {method === "face" ? t("checkin.faceTitle") : t("checkin.qrTitle")}
              </h2>
            </div>
            <div className="flex overflow-hidden rounded-lg border border-gams-line">
              {(["face", "qr"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    setMethod(m);
                    setStage(0);
                  }}
                  aria-pressed={method === m}
                  className={`px-3 py-2 text-[13px] font-semibold ${
                    method === m
                      ? "bg-gams-gold text-[#1a1d11]"
                      : "bg-gams-panel text-gams-muted hover:text-gams-ink"
                  }`}
                >
                  {t(`checkin.${m}`)}
                </button>
              ))}
            </div>
          </div>

          <div className="relative mt-4 overflow-hidden rounded-xl border border-gams-line bg-[#141920]">
            {method === "face" ? (
              <svg viewBox="0 0 280 200" className="h-auto w-full" role="img" aria-label="Simulated face capture frame">
                <rect x="0" y="0" width="280" height="200" fill="#141920" />
                <line x1="140" y1="0" x2="140" y2="200" stroke="#232A33" strokeWidth="1" />
                <line x1="0" y1="100" x2="280" y2="100" stroke="#232A33" strokeWidth="1" />
                <path d="M96 178c0-24 20-38 44-38s44 14 44 38z" fill="#242B34" stroke="#3A4551" strokeWidth="1.4" />
                <ellipse cx="140" cy="96" rx="40" ry="48" fill="#242B34" stroke="#3A4551" strokeWidth="1.4" />
                <ellipse cx="140" cy="96" rx="40" ry="48" fill="none" stroke="#D4AF37" strokeOpacity="0.55" strokeWidth="1" strokeDasharray="4 6" />
                <circle cx="125" cy="90" r="3" fill="#D4AF37" />
                <circle cx="155" cy="90" r="3" fill="#D4AF37" />
                <path d="M132 116h16" stroke="#9AA5B1" strokeWidth="2" strokeLinecap="round" />
                {stage >= 1 &&
                  [
                    [128, 84],
                    [152, 84],
                    [140, 100],
                    [126, 112],
                    [154, 112],
                  ].map(([cx, cy], i) => (
                    <circle key={i} cx={cx} cy={cy} r="2.2" fill="#078930" />
                  ))}
                {running && (
                  <rect
                    x="70"
                    y="26"
                    width="140"
                    height="2.5"
                    fill="#D4AF37"
                    className="anim-scan"
                    opacity="0.9"
                  />
                )}
                <rect x="70" y="26" width="140" height="144" fill="none" stroke="#D4AF37" strokeOpacity="0.5" strokeWidth="1.2" rx="8" />
              </svg>
            ) : (
              <svg viewBox="0 0 280 200" className="h-auto w-full" role="img" aria-label="Simulated QR badge plate">
                <rect width="280" height="200" fill="#141920" />
                <rect x="86" y="26" width="108" height="108" fill="#EDE6D6" rx="4" />
                {Array.from({ length: 8 }).map((_, r) =>
                  Array.from({ length: 8 }).map((_, c) => {
                    const on = (r * 7 + c * 5 + r * c) % 3 !== 0;
                    return on ? (
                      <rect
                        key={`${r}-${c}`}
                        x={92 + c * 12}
                        y={32 + r * 12}
                        width="10"
                        height="10"
                        fill="#171C22"
                      />
                    ) : null;
                  }),
                )}
                <rect x="86" y="24" width="34" height="34" fill="#171C22" />
                <rect x="92" y="30" width="22" height="22" fill="#EDE6D6" />
                <rect x="98" y="36" width="10" height="10" fill="#D4AF37" />
                {running && (
                  <rect x="86" y="26" width="108" height="2.5" fill="#D4AF37" className="anim-scan" />
                )}
                <text x="140" y="154" fill="#9AA5B1" fontSize="10" textAnchor="middle" fontFamily="ui-monospace, monospace">
                  GAMS-BADGE-{employeeId}
                </text>
                <text x="140" y="170" fill="#D4AF37" fontSize="10" textAnchor="middle" fontFamily="ui-monospace, monospace">
                  {running ? t("checkin.decoding") : t("checkin.readyScan")}
                </text>
              </svg>
            )}
          </div>

          <ol className="mt-4 flex flex-wrap gap-2">
            {STAGE_KEYS.map((key, i) => {
              const tone =
                stage > i
                  ? "border-gams-emerald/55 bg-gams-emerald/15 text-[#4fd07f]"
                  : stage === i + 1
                    ? "border-gams-gold/60 bg-gams-gold/15 text-gams-gold"
                    : "border-gams-line bg-gams-panel text-gams-muted";
              return (
                <li key={key} className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[13px] font-medium ${tone}`}>
                  {stage > i ? <Check size={12} weight="bold" /> : <Scan size={12} />}
                  {t(key)}
                </li>
              );
            })}
          </ol>

          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={submit}
              disabled={!inFence}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg border border-gams-gold/50 bg-gams-gold px-4 py-3 text-sm font-bold text-[#1a1d11] transition-colors enabled:hover:bg-[#e0bd4d] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Fingerprint size={17} weight="bold" />
              {stage >= 3 ? t("action.checkin") : t("checkin.runVerify")}
            </button>
            <button
              type="button"
              onClick={() => checkOut(employeeId)}
              disabled={!todayRecord?.inAt}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-gams-line bg-gams-panel px-4 py-3 text-sm font-semibold text-gams-ink transition-colors enabled:hover:border-gams-gold/60 enabled:hover:text-gams-gold disabled:opacity-45"
            >
              <Clock size={17} />
              {t("action.checkout")}
            </button>
          </div>

          {flash && (
            <p className="mt-3 flex items-center gap-2 rounded-lg border border-gams-emerald/45 bg-gams-emerald/12 px-3 py-2 text-[13px] text-[#8ee0ab]">
              <Check size={14} weight="bold" />
              {flash}
            </p>
          )}

          {mockGps && (
            <p className="mt-3 flex items-start gap-2 rounded-lg border border-gams-crimson/50 bg-gams-crimson/12 px-3 py-2 text-[13px] font-semibold text-[#ff9a9f]">
              <Warning size={14} weight="bold" className="mt-0.5 shrink-0" />
              {t("checkin.spoofLogged")}
            </p>
          )}
        </section>

        <div className="space-y-5">
          <section className="tibeb-frame px-5 py-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="font-mono-tel text-[13px] tracking-[0.18em] text-gams-gold uppercase">
                  07 / {t("checkin.geofence")}
                </p>
                <h2 className="font-display mt-1 text-xl text-gams-ink">
                  {branch.code} {t("checkin.radar")}
                </h2>
              </div>
              <Buildings size={22} className="text-gams-gold" />
            </div>

            <svg viewBox="0 0 240 200" className="mt-2 h-auto w-full" role="img" aria-label="Branch geofence radar">
              <circle cx="120" cy="100" r="96" fill="none" stroke="#2C343F" />
              <circle cx="120" cy="100" r="68" fill="none" stroke="#2C343F" />
              <circle cx="120" cy="100" r="40" fill="none" stroke="#232A33" />
              <line x1="24" y1="100" x2="216" y2="100" stroke="#2C343F" strokeDasharray="3 5" />
              <line x1="120" y1="4" x2="120" y2="196" stroke="#2C343F" strokeDasharray="3 5" />
              <circle
                cx="120"
                cy="100"
                r="68"
                fill="none"
                stroke={inFence ? "#078930" : "#DA121A"}
                strokeWidth="1.6"
                strokeDasharray="5 4"
              />
              <g className="anim-sweep">
                <path
                  d="M120 100 L120 32 A68 68 0 0 1 168 52 Z"
                  fill="#D4AF37"
                  fillOpacity="0.12"
                  stroke="#D4AF37"
                  strokeOpacity="0.5"
                />
              </g>
              {[0, 1].map((i) => (
                <circle
                  key={i}
                  cx="120"
                  cy="100"
                  r="68"
                  fill="none"
                  stroke="#D4AF37"
                  strokeOpacity="0.35"
                  className="anim-radar"
                  style={{ animationDelay: `${i * 1.4}s` }}
                />
              ))}
              <circle cx={dotX} cy={dotY} r="5.5" fill={inFence ? "#4FD07F" : "#DA121A"} />
              <circle cx={dotX} cy={dotY} r="11" fill="none" stroke={inFence ? "#4FD07F" : "#DA121A"} strokeOpacity="0.5" />
              <text x="126" y="194" fill="#9AA5B1" fontSize="9" fontFamily="ui-monospace, monospace">
                {branch.lat.toFixed(4)}, {branch.lon.toFixed(4)}
              </text>
            </svg>

            <div className="mt-3 flex items-center justify-between gap-3 rounded-lg border border-gams-line/80 bg-[#1d242c] px-3 py-2.5">
              <span className="text-[13px] text-gams-muted">
                {t("checkin.distance")}
              </span>
              <span
                className={`font-mono-tel text-sm font-bold ${inFence ? "text-[#4fd07f]" : "text-gams-crimson"}`}
              >
                {distance} m / {FENCE_M} m
              </span>
            </div>

            <div className="mt-2 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setDrift(!drift)}
                aria-pressed={drift}
                className="inline-flex items-center gap-2 rounded-lg border border-gams-line bg-gams-panel px-3 py-2 text-[13px] font-semibold text-gams-ink transition-colors hover:border-gams-gold/60 hover:text-gams-gold"
              >
                <ArrowClockwise size={14} />
                {drift ? t("checkin.driftOn") : t("checkin.driftOff")}
              </button>
              <button
                type="button"
                onClick={() => setMockGps(!mockGps)}
                aria-pressed={mockGps}
                className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-[13px] font-semibold transition-colors ${
                  mockGps
                    ? "border-gams-crimson/60 bg-gams-crimson/15 text-[#ff9a9f]"
                    : "border-gams-line bg-gams-panel text-gams-ink hover:border-gams-gold/60 hover:text-gams-gold"
                }`}
              >
                <Warning size={14} />
                {t("checkin.mockGps")}
              </button>
              <span className="text-[13px] text-gams-muted">{t("checkin.jitter")}</span>
            </div>

            {mockGps ? (
              <p className="mt-3 flex items-start gap-1.5 rounded-lg border border-gams-crimson/60 bg-gams-crimson/15 px-3 py-2 text-[13px] font-semibold text-[#ff9a9f]">
                <Warning size={14} className="mt-0.5 shrink-0" weight="fill" />
                {t("checkin.mockAlert")} — {t("checkin.outsideFence")}
              </p>
            ) : (
              !inFence && (
                <p className="mt-3 flex items-start gap-1.5 rounded-lg border border-gams-crimson/45 bg-gams-crimson/12 px-3 py-2 text-[13px] text-[#ff9a9f]">
                  <Warning size={14} className="mt-0.5 shrink-0" />
                  {t("checkin.outsideFence")}
                </p>
              )
            )}
          </section>

          <section className="tibeb-frame px-5 py-5">
            <h2 className="font-display text-xl text-gams-ink">
              {t("checkin.telemetry")}
            </h2>
            <ul className="mt-3 grid grid-cols-2 gap-2">
              {[
                [t("checkin.livenessLabel"), stage >= 2 ? "99.4%" : "—"],
                [t("checkin.depthLabel"), stage >= 2 ? "OK" : "—"],
                [t("checkin.deviceLabel"), fingerprint],
                [t("checkin.sourceIpLabel"), ip],
              ].map(([label, value]) => (
                <li key={label} className="rounded-lg border border-gams-line/80 bg-[#1d242c] px-3 py-2">
                  <p className="text-[13px] text-gams-muted">{label}</p>
                  <p className="font-mono-tel truncate text-[13px] font-semibold text-gams-ink">{value}</p>
                </li>
              ))}
            </ul>
            <div className="mt-3 rounded-lg border border-gams-line/80 bg-[#1d242c] px-3 py-2.5">
              <p className="font-display text-base text-gams-ink">{me?.name ?? employeeId}</p>
              <p className="text-[13px] text-gams-muted">{t(`shift.${shift.id}`)} · {shift.start}–{shift.end}</p>
              <p className="font-mono-tel mt-1.5 flex flex-wrap gap-x-4 text-[13px] text-gams-muted">
                <span>{t("common.regular")}: <span className="text-gams-ink">{computed.regular.toFixed(1)}h</span></span>
                <span>{t("common.overtime")}: <span className="text-gams-gold">{computed.ot.toFixed(1)}h</span></span>
                <span>{t("common.lateMin")}: <span className="text-gams-crimson">{computed.lateMin}</span></span>
              </p>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}