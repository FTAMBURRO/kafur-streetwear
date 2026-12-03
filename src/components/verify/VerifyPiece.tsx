import { useState } from "react";
import { useLanguage } from "../../i18n";
import { feedback } from "../../feedback";
import { products } from "../../catalogue";
import "./verify.css";

/**
 * Verificador de autenticidad (phygital).
 * Registro local del DROP 001: formato KFR-00X-NNNNN con dígito de control
 * = (suma de dígitos del serial) % 10. En producción esto vive en el backend
 * y se cruza con el chip NFC / QR de la prenda.
 */
const VALID_PREFIXES = products.map((product) => product.code);

function checkDigit(code: string): boolean {
  const match = /^([A-Z]{3}-\d{3})-(\d{5})$/.exec(code);
  if (!match) return false;
  const serial = match[2];
  const sum = serial.split("").reduce((total, digit) => total + Number(digit), 0);
  return sum % 10 === Number(serial[4]);
}

function lookup(code: string) {
  const product = products.find((item) => code.startsWith(item.code));
  if (!product || !VALID_PREFIXES.includes(code.slice(0, 7))) return null;
  if (!checkDigit(code)) return null;
  return { product, serial: code.slice(8) };
}

export function makeDemoCode(productId: number): string {
  const product = products.find((item) => item.id === productId) ?? products[0];
  let serial = "00001";
  for (let i = 0; i < 100; i += 1) {
    const candidate = String(i).padStart(5, "0");
    const sum = candidate.split("").reduce((total, digit) => total + Number(digit), 0);
    if (sum % 10 === Number(candidate[4])) {
      serial = candidate;
      break;
    }
  }
  return `${product.code}-${serial}`;
}

type Result = { valid: true; code: string; serial: string; productIndex: number } | { valid: false };

function VerifyPiece() {
  const { t } = useLanguage();
  const [value, setValue] = useState("");
  const [result, setResult] = useState<Result | null>(null);

  const verify = (event: React.FormEvent) => {
    event.preventDefault();
    const code = value.trim().toUpperCase();
    const found = lookup(code);
    if (found) {
      feedback.success();
      setResult({ valid: true, code, serial: found.serial, productIndex: found.product.id });
    } else {
      feedback.deny();
      setResult({ valid: false });
    }
  };

  return (
    <section className="verify" aria-label={t.auth.eyebrow}>
      <div className="verify__copy">
        <span>{t.auth.eyebrow}</span>
        <h2>{t.auth.headline}</h2>
        <p>{t.auth.text}</p>
        <small>{t.auth.hint}</small>
      </div>

      <div className="verify__tool">
        <form onSubmit={verify} className="verify__form">
          <label htmlFor="verify-code">{t.auth.label}</label>
          <div className="verify__field">
            <input
              id="verify-code"
              type="text"
              inputMode="text"
              autoComplete="off"
              spellCheck={false}
              placeholder={t.auth.placeholder}
              value={value}
              onChange={(event) => {
                setValue(event.target.value);
                setResult(null);
              }}
            />
            <button type="submit">{t.auth.verify}</button>
          </div>
          <button
            type="button"
            className="verify__demo"
            onClick={() => {
              const demo = makeDemoCode(1);
              setValue(demo);
              setResult(null);
              feedback.tap();
            }}
          >
            {t.auth.demo}
          </button>
        </form>

        {result && (
          <div className={`verify__result ${result.valid ? "is-valid" : "is-invalid"}`} role="status">
            {result.valid ? (
              <>
                <div className="verify__badge">
                  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                    <path d="M4 12.5 9.5 18 20 6.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  <span>{t.auth.valid}</span>
                </div>
                <div className="verify__card">
                  <img src={products[result.productIndex - 1].image} alt="" />
                  <div>
                    <strong>{products[result.productIndex - 1].name}</strong>
                    <span>{t.auth.serial} {result.serial} · {result.code}</span>
                    <span className="verify__chip">
                      <svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true">
                        <path d="M5 12a7 7 0 0 1 7-7m0 14a7 7 0 0 1-7-7m7-7c2.8 0 5 2.2 5 5m-10 2c0-1.7 1.3-3 3-3" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                      </svg>
                      {t.auth.chip}
                    </span>
                  </div>
                </div>
                <p>{t.auth.validNote}</p>
              </>
            ) : (
              <>
                <div className="verify__badge">
                  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                    <path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
                  </svg>
                  <span>{t.auth.invalid}</span>
                </div>
                <p>{t.auth.invalidNote}</p>
              </>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

export default VerifyPiece;
