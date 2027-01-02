import { useEffect, useState } from "react";
import { productCopy } from "../../catalogue";
import { feedback } from "../../feedback";
import { useLanguage } from "../../i18n";
import { BagItems, Totals } from "./Bag";
import type { Store } from "./useStore";

const PROVINCES = ["CABA", "Buenos Aires", "Catamarca", "Chaco", "Chubut", "Córdoba", "Corrientes", "Entre Ríos", "Formosa", "Jujuy", "La Pampa", "La Rioja", "Mendoza", "Misiones", "Neuquén", "Río Negro", "Salta", "San Juan", "San Luis", "Santa Cruz", "Santa Fe", "Santiago del Estero", "Tierra del Fuego", "Tucumán"];

type Field = { name: string; es: string; en: string; type?: string; autoComplete: string; inputMode?: "numeric" | "tel" | "email"; optional?: boolean; half?: boolean };
const CONTACT: Field[] = [
  { name: "name", es: "Nombre y apellido", en: "Full name", autoComplete: "name" },
  { name: "email", es: "Correo", en: "Email", type: "email", autoComplete: "email", inputMode: "email" },
  { name: "phone", es: "Celular", en: "Phone", type: "tel", autoComplete: "tel", inputMode: "tel" },
];
const DELIVERY: Field[] = [
  { name: "address", es: "Calle, número y depto", en: "Street, number, apartment", autoComplete: "street-address" },
  { name: "city", es: "Localidad", en: "City", autoComplete: "address-level2", half: true },
  { name: "zip", es: "Código postal", en: "Postcode", autoComplete: "postal-code", half: true },
];

export function Checkout({ store, goShop }: { store: Store; goShop: () => void }) {
  const { language, t } = useLanguage();
  const es = language === "es";
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [wrong, setWrong] = useState<Record<string, string>>({});

  // El aviso va debajo del campo que falla y se va apenas lo corregís.
  const problem = (field: HTMLInputElement | HTMLSelectElement) => {
    if (field.validity.valid && (!field.required || field.value.trim())) return "";
    if (!field.value.trim()) return field.name === "province" ? (es ? "Elegí tu provincia." : "Choose your province.") : es ? "Nos falta este dato." : "We need this one.";
    return field.name === "email" ? (es ? "Revisá el correo, por ejemplo: ana@correo.com" : "Check the email, for example: ana@mail.com") : es ? "Revisá este dato." : "Check this one.";
  };
  const recheck = (event: React.FormEvent<HTMLFormElement>) => {
    const field = event.target as HTMLInputElement;
    if (wrong[field.name] && !problem(field)) setWrong(({ [field.name]: _, ...rest }) => rest);
  };
  const flags = (name: string) => ({ "aria-invalid": !!wrong[name], "aria-describedby": wrong[name] ? `co-${name}` : undefined });
  const note = (name: string) => wrong[name] && <small id={`co-${name}`}>{wrong[name]}</small>;

  const input = (field: Field) => (
    <label key={field.name} className={`co-field ${field.half ? "is-half" : ""}`}>
      <span>{es ? field.es : field.en}</span>
      <input name={field.name} type={field.type ?? "text"} autoComplete={field.autoComplete} inputMode={field.inputMode} required={!field.optional} maxLength={160} {...flags(field.name)} />
      {note(field.name)}
    </label>
  );

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (sending) return;
    const form = event.currentTarget;
    const fields = [...form.querySelectorAll<HTMLInputElement | HTMLSelectElement>("input[required], select[required]")];
    const found = fields.filter((field) => problem(field));
    setWrong(Object.fromEntries(found.map((field) => [field.name, problem(field)])));
    if (found.length) {
      feedback.deny();
      found[0].focus();
      return;
    }
    const buyer = Object.fromEntries(new FormData(event.currentTarget));
    setSending(true);
    setError("");
    try {
      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ buyer, items: store.cart.map(({ id, size, quantity, wash }) => ({ id, size, quantity, wash })) }),
      });
      const data = (await response.json()) as { ok?: boolean; url?: string; error?: string; detail?: { id: number; size: string } };
      if (response.ok && data.ok && data.url) {
        feedback.shutter();
        window.location.assign(data.url);
        return; // sigue en "sending" hasta que cambia de página
      }
      feedback.deny();
      if (data.error === "stock" && data.detail) {
        const name = productCopy(data.detail.id, language).name;
        void store.refreshStock();
        setError(es ? `Se agotó ${name} en ${data.detail.size}. Bajá la cantidad o elegí otro talle.` : `${name} in ${data.detail.size} just ran out. Lower the quantity or pick another size.`);
      } else if (data.error === "field") {
        setError(es ? "Falta un dato o hay uno mal escrito. Revisalos arriba." : "Something is missing or misspelled above.");
      } else if (data.error === "not_configured") {
        setError(es ? "Todavía no estamos tomando pagos online. Tu bolsa queda guardada." : "We're not taking online payments yet. Your bag is saved.");
      } else {
        setError(es ? "No pudimos abrir Mercado Pago. No se cobró nada. Probá de nuevo." : "We couldn't open Mercado Pago. Nothing was charged. Try again.");
      }
    } catch {
      feedback.deny();
      setError(es ? "No hay conexión. No se cobró nada. Probá de nuevo." : "No connection. Nothing was charged. Try again.");
    }
    setSending(false);
  };

  if (!store.cart.length) {
    return (
      <main className="co co--empty"><h1>{t.cart.emptyTitle}</h1><p>{t.cart.emptyText}</p><button type="button" className="st-buy" onClick={goShop}><span>{t.cart.explore}</span></button></main>
    );
  }

  return (
    <main className="co">
      <h1>{es ? "Última" : "Last"} <em>{es ? "persiana." : "shutter."}</em></h1>
      <section className="co__bag" aria-label={t.cart.heading}><BagItems store={store} /></section>
      <form className="co__form" noValidate onSubmit={submit} onInput={recheck}>
        <fieldset disabled={sending}>
          <legend>{es ? "Quién compra" : "Your details"}</legend>
          {CONTACT.map(input)}
        </fieldset>
        <fieldset disabled={sending}>
          <legend>{es ? "A dónde va" : "Where to"}</legend>
          {DELIVERY.map(input)}
          <label className="co-field"><span>{es ? "Provincia" : "Province"}</span>
            <select name="province" {...flags("province")} required defaultValue="" autoComplete="address-level1"><option value="" disabled>{es ? "Elegí" : "Choose"}</option>{PROVINCES.map((item) => <option key={item}>{item}</option>)}</select>
            {note("province")}
          </label>
          <label className="co-field"><span>{es ? "Algo que debamos saber (opcional)" : "Anything we should know (optional)"}</span><input name="notes" maxLength={300} /></label>
        </fieldset>
        <div className="co__pay">
          <Totals store={store} />
          <p>{es ? "Pagás en Mercado Pago: crédito, débito, dinero en cuenta, Rapipago o Pago Fácil. No hace falta tener cuenta." : "You pay on Mercado Pago: credit, debit, account balance, Rapipago or Pago Fácil. No account needed."}</p>
          <p className="co__error" role="alert">{error}</p>
          <button type="submit" className="st-buy" disabled={sending}><span>{sending ? (es ? "ABRIENDO MERCADO PAGO…" : "OPENING MERCADO PAGO…") : es ? "IR A PAGAR" : "GO TO PAYMENT"}</span></button>
        </div>
      </form>
    </main>
  );
}

type Status = "loading" | "pending" | "paid" | "failed" | "refunded" | "unknown";

/** Vuelta de Mercado Pago. El estado lo confirma el servidor, no la URL. */
export function Thanks({ store, goShop, goCheckout }: { store: Store; goShop: () => void; goCheckout: () => void }) {
  const { language } = useLanguage();
  const es = language === "es";
  const [id] = useState(() => new URLSearchParams(window.location.search).get("pedido") ?? "");
  const [status, setStatus] = useState<Status>("loading");

  useEffect(() => {
    let alive = true;
    let tries = 0;
    let timer = 0;
    const check = async () => {
      let next: Status = "unknown";
      try {
        const response = await fetch(`/api/order?id=${encodeURIComponent(id)}`);
        const data = (await response.json()) as { status?: Status };
        if (response.ok && data.status) next = data.status;
      } catch {
        /* queda en unknown */
      }
      if (!alive) return;
      setStatus(next);
      if (next === "paid") {
        store.clear();
        void store.refreshStock();
      }
      tries += 1;
      if (next === "pending" && tries < 6) timer = window.setTimeout(check, 4000);
    };
    void check();
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const copy: Record<Status, [string, string]> = es
    ? {
        loading: ["Un segundo.", "Estamos confirmando tu pago con Mercado Pago."],
        paid: ["Es tuya.", "Recibimos tu pago. Te mandamos los datos por correo y te escribimos para coordinar la entrega."],
        pending: ["Falta un paso.", "Tu pago todavía no se acreditó. Si elegiste pagar en efectivo, usá el cupón de Mercado Pago. Te avisamos por correo cuando entre."],
        failed: ["No salió.", "El pago no se completó y no se cobró nada. Tu bolsa sigue guardada."],
        refunded: ["Pago devuelto.", "Este pedido fue reintegrado."],
        unknown: ["No encontramos el pedido.", "Si ya pagaste, tu pago está registrado en Mercado Pago. Revisá tu correo antes de volver a pagar."],
      }
    : {
        loading: ["One second.", "We're confirming your payment with Mercado Pago."],
        paid: ["It's yours.", "We got your payment. We'll email you the details and arrange delivery."],
        pending: ["One step left.", "Your payment hasn't cleared yet. If you chose cash, use your Mercado Pago voucher. We'll email you when it lands."],
        failed: ["It didn't go through.", "The payment wasn't completed and nothing was charged. Your bag is saved."],
        refunded: ["Payment returned.", "This order was refunded."],
        unknown: ["We can't find that order.", "If you already paid, your payment is recorded in Mercado Pago. Check your email before paying again."],
      };

  return (
    <main className="co co--empty" aria-live="polite">
      <h1>{copy[status][0]}</h1>
      <p>{copy[status][1]}</p>
      {status === "failed" && !!store.cart.length ? (
        <button type="button" className="st-buy" onClick={goCheckout}><span>{es ? "PROBAR DE NUEVO" : "TRY AGAIN"}</span></button>
      ) : (
        status !== "loading" && <button type="button" className="st-buy" onClick={goShop}><span>{es ? "VOLVER A LA TIENDA" : "BACK TO THE SHOP"}</span></button>
      )}
    </main>
  );
}
