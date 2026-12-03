import { useEffect, useMemo, useState } from "react";
import { useLanguage } from "../../i18n";
import { feedback } from "../../feedback";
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

function DropWaitlist() {
  const { t } = useLanguage();
  const { days, hours, minutes, seconds, open } = useCountdown(DROP_AT);
  const [email, setEmail] = useState("");
  const [joined, setJoined] = useState<boolean>(
    () => window.localStorage.getItem("kafur-drop002") === "joined",
  );

  const pad = useMemo(() => (value: number) => String(value).padStart(2, "0"), []);

  const join = (event: React.FormEvent) => {
    event.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      feedback.deny();
      return;
    }
    window.localStorage.setItem("kafur-drop002", "joined");
    setJoined(true);
    feedback.success();
  };

  const units = [
    { value: pad(days), label: t.drop002.days },
    { value: pad(hours), label: t.drop002.hours },
    { value: pad(minutes), label: t.drop002.minutes },
    { value: pad(seconds), label: t.drop002.seconds },
  ];

  return (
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

      <div className="drop002__join">
        {joined ? (
          <div className="drop002__done" role="status">
            <strong>{t.drop002.joined}</strong>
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
                onChange={(event) => setEmail(event.target.value)}
              />
              <button type="submit">{t.drop002.join} ↗</button>
            </div>
          </form>
        )}
        <small>{t.drop002.queueNote}</small>
      </div>
    </section>
  );
}

export default DropWaitlist;
