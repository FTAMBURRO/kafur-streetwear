import { useEffect, useMemo, useState } from "react";
import { useLanguage } from "../../i18n";
import { feedback } from "../../feedback";
import { joinWaitlist } from "../../api";
import KafEye from "../mark/KafEye";
import Shutter from "../shutter/Shutter";
import "./drop002.css";

/** Fecha del próximo drop (Buenos Aires, UTC-3). Si pasa, la lista queda cerrada. */
const DROP_AT = new Date("2027-03-19T21:00:00-03:00").getTime();

function useCountdown(target: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const diff = Math.max(0, target - now);
  return {
    days: Math.floor(diff / 86400000),
    hours: Math.floor((diff / 3600000) % 24),
    minutes: Math.floor((diff / 60000) % 60),
    seconds: Math.floor((diff / 1000) % 60),
    open: diff > 0,
  };
}

/** Cache local del estado de la lista (la posición real viene del servidor). */
function readStored(): { joined: boolean; position: number | null } {
  try {
    const raw = window.localStorage.getItem("kafur-drop002");
    if (!raw) return { joined: false, position: null };
    if (raw === "joined") return { joined: true, position: null };
    const data = JSON.parse(raw) as { position?: number };
    return { joined: true, position: typeof data.position === "number" ? data.position : null };
  } catch {
    return { joined: false, position: null };
  }
}

function DropWaitlist() {
  const { t } = useLanguage();
  const { days, hours, minutes, seconds, open } = useCountdown(DROP_AT);
  const [email, setEmail] = useState("");
  const [stored] = useState(readStored);
  const [joined, setJoined] = useState(stored.joined);
  const [position, setPosition] = useState<number | null>(stored.position);
  const [sending, setSending] = useState(false);
  const [peeking, setPeeking] = useState(false);
  const [error, setError] = useState<"email" | "net" | null>(null);

  const pad = useMemo(() => (value: number) => String(value).padStart(2, "0"), []);

  const join = async (event: React.FormEvent) => {
    event.preventDefault();
    if (sending) return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      feedback.deny();
      setError("email");
      return;
    }
    setSending(true);
    setError(null);
    const result = await joinWaitlist(email);
    setSending(false);
    if (!result.ok) {
      feedback.deny();
      setError(result.error === "email" ? "email" : "net");
      return;
    }
    window.localStorage.setItem("kafur-drop002", JSON.stringify({ position: result.position }));
    setPosition(result.position);
    setJoined(true);
    feedback.shutter();
    feedback.success();
  };

  const units = [
    { value: pad(days), label: t.drop002.days },
    { value: pad(hours), label: t.drop002.hours },
    { value: pad(minutes), label: t.drop002.minutes },
    { value: pad(seconds), label: t.drop002.seconds },
  ];

  return (
    <>
    {/* El local del próximo drop: cerrado. Se entreabre al escribir el correo
        y se levanta cuando ya estás en la lista. */}
    <div className="drop002__gate" aria-hidden="true">
      <KafEye />
      <Shutter className={`shutter--gate ${peeking ? "is-peeking" : ""}`} up={joined || !open}>
        <span className="shutter__number">002</span>
      </Shutter>
    </div>
    <section className="drop002" aria-label={t.drop002.eyebrow}>
      <div className="drop002__head">
        <span className="drop002__eyebrow">
          {t.drop002.eyebrow}
          <i className={`drop002__status ${open ? "is-open" : ""}`}>{open ? t.drop002.open : t.drop002.closed}</i>
        </span>
        <h2>{t.drop002.headline.split("\n").map((line, index) => <span key={line}>{index > 0 && <br />}{line}</span>)}</h2>
        <p>{t.drop002.text}</p>
      </div>

      <div className="drop002__count" role="timer" aria-live="off">
        {units.map((unit) => (
          <div key={unit.label}>
            <strong>{unit.value}</strong>
            <span>{unit.label}</span>
          </div>
        ))}
      </div>

      <ul className="drop002__formats" aria-label={t.drop002.formatsLabel}>
        {t.drop002.formats.map((format, index) => (
          <li key={format} className={index === 0 ? "is-now" : ""}>
            {format}
          </li>
        ))}
      </ul>

      <div className="drop002__join">
        {joined ? (
          <div className="drop002__done" role="status">
            <strong>{t.drop002.joined}</strong>
            {position !== null && (
              <span className="drop002__position">{t.drop002.position}{String(position).padStart(3, "0")}</span>
            )}
            <span>{t.drop002.joinedNote}</span>
          </div>
        ) : (
          <form onSubmit={join} noValidate>
            <label htmlFor="drop002-email">{t.drop002.email}</label>
            <div className="drop002__field">
              <input
                id="drop002-email"
                type="email"
                inputMode="email"
                autoComplete="email"
                placeholder={t.drop002.placeholder}
                value={email}
                onFocus={() => setPeeking(true)}
                onBlur={() => setPeeking(false)}
                onChange={(event) => {
                  setEmail(event.target.value);
                  if (error) setError(null);
                }}
              />
              <button type="submit" disabled={sending}>
                {sending ? t.drop002.sending : `${t.drop002.join} ↗`}
              </button>
            </div>
            {error && (
              <p className="drop002__error" role="alert">
                {error === "email" ? t.drop002.errorEmail : t.drop002.errorNet}
              </p>
            )}
          </form>
        )}
        <small>{t.drop002.queueNote}</small>
      </div>
    </section>
    </>
  );
}

export default DropWaitlist;
