import { Fragment, useEffect, useRef, useState } from "react";
import { LanguageContext, messages, useLanguage, type Language } from "./i18n";
import { feedback } from "./feedback";
import { money, photos, productColor, productCopy, productName, products } from "./catalogue";
import { joinWaitlist } from "./api";
import { pathFor, readRoute, type Page } from "./routes";
import Lookbook from "./components/lookbook/Lookbook";
import DropWaitlist from "./components/drop002/DropWaitlist";
import VerifyPiece from "./components/verify/VerifyPiece";
import Mark3D from "./components/mark3d/Mark3D";
import Shop from "./components/store/Shop";
import ProductDetail from "./components/store/ProductDetail";
import { BagSheet } from "./components/store/Bag";
import { Checkout, Thanks } from "./components/store/Checkout";
import { useStore, type Store, type Wash } from "./components/store/useStore";
import WallHero from "./components/hero/WallHero";
import BrandInterlude from "./components/hero/BrandInterlude";
import DropLookbook from "./components/home/DropLookbook";
import RunwaySection, { type RunwayItem } from "./components/home/RunwaySection";
import HomeCatalogue, { type CatalogueItem } from "./components/home/HomeCatalogue";
import ManifestoReveal from "./components/home/ManifestoReveal";
import SloganTape from "./components/home/SloganTape";
import KafSeal from "./components/home/KafSeal";
import MobileDock from "./components/home/MobileDock";
import KafEye from "./components/mark/KafEye";
import LookQuiz from "./components/home/LookQuiz";
import PageCurtain, { type CurtainPhase } from "./components/motion/PageCurtain";
import PlayCursor from "./components/motion/PlayCursor";
import ScrollProgress from "./components/motion/ScrollProgress";
import { useRevealRef } from "./components/motion/useReveal";

const installmentText = (price: number, language: Language) => {
  const third = money(Math.round(price / 3), language);
  return language === "es" ? `3 cuotas sin interés de ${third}` : `3 interest-free payments of ${third}`;
};

function Announcement() {
  const { t } = useLanguage();
  const items = [
    t.announcement.shipping,
    t.announcement.installments,
    t.announcement.drop,
    t.announcement.location,
  ];
  return (
    <div className="announcement">
      <div className="announcement__track">
        {[0, 1].map((copy) => (
          <div className="announcement__group" key={copy} aria-hidden={copy === 1}>
            {items.map((item) => (
              <Fragment key={item}>
                <span>{item}</span>
                <i aria-hidden="true">●</i>
              </Fragment>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function Brand({ inverse = false }: { inverse?: boolean }) {
  return (
    <div className={`brand ${inverse ? "brand--inverse" : ""}`} aria-label="KAFUR">
      <img src="/assets/kafur-logo.png" alt="KAFUR" />
    </div>
  );
}

function Button({
  children,
  onClick,
  inverse = false,
  wide = false,
  type = "button",
}: {
  children: React.ReactNode;
  onClick?: () => void;
  inverse?: boolean;
  wide?: boolean;
  type?: "button" | "submit";
}) {
  return (
    <button
      type={type}
      className={`button ${inverse ? "button--inverse" : ""} ${wide ? "button--wide" : ""}`}
      onClick={onClick}
    >
      <span>{children}</span>
      <span aria-hidden="true">↗</span>
    </button>
  );
}

function Header({
  page,
  cartCount,
  navigate,
  openCart,
}: {
  page: Page;
  cartCount: number;
  navigate: (page: Page) => void;
  openCart: () => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const { language, setLanguage, t } = useLanguage();
  const [soundOn, setSoundOn] = useState(feedback.enabled);
  const toggleSound = () => {
    feedback.setEnabled(!soundOn);
    setSoundOn(feedback.enabled);
  };
  const go = (next: Page) => {
    navigate(next);
    setMenuOpen(false);
  };

  useEffect(() => {
    document.body.classList.toggle("kaf-menu-open", menuOpen);
    return () => document.body.classList.remove("kaf-menu-open");
  }, [menuOpen]);

  return (
    <>
      <header className="header">
        <button className="logo-button" onClick={() => go("home")} aria-label={t.nav.home}>
          <Brand />
        </button>
        <nav className="nav" aria-label={t.nav.primary}>
          <button className={page === "shop" ? "is-active" : ""} onClick={() => go("shop")}>{t.nav.shop}</button>
          <button className={page === "lookbook" ? "is-active" : ""} onClick={() => go("lookbook")}>{t.nav.lookbook}</button>
          <button className={page === "collections" ? "is-active" : ""} onClick={() => go("collections")}>{t.nav.collections}</button>
          <button className={page === "about" ? "is-active" : ""} onClick={() => go("about")}>{t.nav.about}</button>
        </nav>
        <div className="header-actions">
          <button
            className={`feedback-toggle ${soundOn ? "is-on" : ""}`}
            type="button"
            aria-pressed={soundOn}
            aria-label={t.feedback.label}
            title={soundOn ? t.feedback.on : t.feedback.off}
            onClick={toggleSound}
          >
            <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
              <path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor" />
              {soundOn && <path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />}
              {!soundOn && <path d="M16.5 9.5l5 5m0-5l-5 5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />}
            </svg>
          </button>
          <button className="bag-link" onClick={openCart} aria-label={`${t.nav.bag}: ${cartCount}`}><b>{t.nav.bag}</b> <span key={cartCount} className="bag-count">[{cartCount}]</span></button>
          <button
            className="language-switch"
            type="button"
            role="switch"
            aria-label={language === "es" ? t.switch.toEnglish : t.switch.toSpanish}
            aria-checked={language === "en"}
            title={language === "es" ? t.switch.toEnglish : t.switch.toSpanish}
            data-language={language}
            onClick={() => setLanguage(language === "es" ? "en" : "es")}
          >
            <span className={language === "es" ? "is-selected" : ""}>ES</span>
            <span className={language === "en" ? "is-selected" : ""}>EN</span>
          </button>
          <button className="menu-toggle" onClick={() => setMenuOpen(!menuOpen)} aria-expanded={menuOpen}>
            {menuOpen ? t.nav.close : t.nav.menu}
          </button>
        </div>
      </header>
      {menuOpen && (
        <nav className="mobile-nav" aria-label={t.nav.menuLabel}>
          <span>{t.nav.menuLabel}</span>
          <button onClick={() => go("shop")}>{t.nav.shop}</button>
          <button onClick={() => go("lookbook")}>{t.nav.lookbook}</button>
          <button onClick={() => go("collections")}>{t.nav.collections}</button>
          <button onClick={() => go("about")}>{t.nav.about}</button>
          <div className="mobile-nav__prefs">
            <button type="button" onClick={() => setLanguage(language === "es" ? "en" : "es")}>{language === "es" ? "ENGLISH" : "ESPAÑOL"}</button>
            <button type="button" aria-pressed={soundOn} onClick={toggleSound}>{soundOn ? t.feedback.on : t.feedback.off}</button>
          </div>
          <small>{t.nav.location}</small>
        </nav>
      )}
    </>
  );
}

function ProductCard({ product, index, onSelect }: { product: (typeof products)[number]; index: number; onSelect: () => void }) {
  const { language, t } = useLanguage();
  const name = productName(product.id, t);
  return (
    <article className="product-card" onClick={onSelect}>
      <button className="product-card__image" aria-label={t.product.view.replace("{name}", name)}>
        <img src={product.image} alt="" style={{ objectPosition: product.photos[0].at }} />
        <span className="product-card__quick">{t.product.quickView} ↗</span>
      </button>
      <div className="product-card__meta">
        <div>
          <span>{String(index + 1).padStart(2, "0")} / {product.code}</span>
          <h3>{name}</h3>
        </div>
        <p>{money(product.price, language)}</p>
      </div>
      <p className="product-card__color"><i style={{ background: product.swatch }} /> {productColor(product.id, t)} / {t.product.cotton}</p>
    </article>
  );
}

function SectionHeader({ number, title, side }: { number: string; title: string; side?: string }) {
  return (
    <div className="section-header">
      <span>{number}</span>
      <h2>{title}</h2>
      <span>{side}</span>
    </div>
  );
}

function CampaignSection({ navigate }: { navigate: (page: Page) => void }) {
  const { language, t } = useLanguage();
  const mediaRef = useRevealRef<HTMLElement>(0);
  const copyRef = useRevealRef<HTMLDivElement>(120);

  return (
    <section className="kaf-campaign">
      <figure className="kaf-campaign__media" ref={mediaRef}>
        <img src={photos.campaign} alt={t.home.campaignAlt2} />
        <span className="kaf-campaign__sticker">{language === "es" ? "TANDA ÚNICA" : "ONE RUN"}</span>
        <figcaption>{t.home.campaignLabel}</figcaption>
      </figure>
      <KafSeal className="kaf-campaign__seal" text={t.home.campaignSeal} label="KAFUR" center={<KafEye className="kaf-seal__eye" />} variant="outline" />
      <div className="kaf-campaign__copy" ref={copyRef}>
        <span className="kaf-eyebrow">{t.home.editorial}</span>
        <h2>
          {t.home.campaignTitle.split("\n").map((line, index) => (
            <span key={line}>
              {index > 0 && <br />}
              {index > 0 ? <em>{line}</em> : line}
            </span>
          ))}
        </h2>
        <p>{t.home.campaignText}</p>
        <Button inverse onClick={() => navigate("collections")}>
          {t.home.viewCampaign}
        </Button>
      </div>
    </section>
  );
}

function ShopAllSection({ navigate }: { navigate: (page: Page) => void }) {
  const { language, t } = useLanguage();
  const titleRef = useRevealRef<HTMLHeadingElement>();
  const actionRef = useRevealRef<HTMLDivElement>(120);

  return (
    <section className="kaf-shopall">
      <div className="kaf-shopall__top">
        <span className="kaf-eyebrow">{t.home.fullCollection}</span>
        <span className="kaf-eyebrow">{t.home.shopTopRight}</span>
      </div>
      <h2 ref={titleRef}>
        {t.home.shopHeadline}
        <em>{t.home.shopEmphasis}</em>
      </h2>
      <div className="kaf-shopall__action" ref={actionRef}>
        <div className="kaf-shopall__pitch">
          <p>{t.home.shopPitch}</p>
          <span>{t.home.shopTrust}</span>
        </div>
        <KafSeal
          text={t.home.shopSeal}
          label={t.home.shopAll}
          onClick={() => navigate("shop")}
          center="↗"
          cursorLabel={language === "es" ? "COMPRAR" : "SHOP"}
        />
      </div>
    </section>
  );
}

function IdentitySection({ navigate }: { navigate: (page: Page) => void }) {
  const { t } = useLanguage();
  const numberRef = useRevealRef<HTMLDivElement>();
  const copyRef = useRevealRef<HTMLDivElement>(100);

  return (
    <section className="kaf-identity">
      <div className="kaf-identity__number" aria-hidden="true" ref={numberRef}>
        <span>K</span>
        <i>/</i>
        <span>01</span>
      </div>
      <div className="kaf-identity__copy" ref={copyRef}>
        <span className="kaf-eyebrow">{t.home.about}</span>
        <p>{t.home.aboutText}</p>
        <button type="button" className="kaf-identity__link" onClick={() => navigate("about")}>
          {t.home.story} <span aria-hidden="true">→</span>
        </button>
      </div>
    </section>
  );
}

function Home({
  navigate,
  openProduct,
  addToCart,
  store,
}: {
  navigate: (page: Page) => void;
  openProduct: (id: number) => void;
  addToCart: (id: number, size: string, wash?: Wash, opts?: { openDrawer?: boolean }) => void;
  store: Store;
}) {
  const { language, t } = useLanguage();
  const runwayItems: RunwayItem[] = products.map((product) => ({
    id: product.id,
    image: product.image,
    name: productName(product.id, t),
    tagline: productCopy(product.id, language).tagline,
    price: money(product.price, language),
    installment: installmentText(product.price, language),
    color: productColor(product.id, t),
    code: product.code,
  }));
  const catalogueItems: CatalogueItem[] = products.map((product) => ({
    id: product.id,
    code: product.code,
    name: productName(product.id, t),
    tagline: productCopy(product.id, language).tagline,
    price: money(product.price, language),
    installment: installmentText(product.price, language),
    color: productColor(product.id, t),
    image: product.image,
    alternate: product.alternate,
  }));
  return (
    <main className="kaf-home">
      {/* 1 — HERO "EL MURO": la imagen nueva tal cual + CTA directo a productos. */}
      <WallHero onShop={() => navigate("shop")} />

      {/* 1.5 — Interludio de marca: póster amarillo que sube como cortina. */}
      <BrandInterlude />

      {/* 2 — DROP 001: lookbook editorial, sin giros ni exceso de texto. */}
      <DropLookbook onShop={() => navigate("shop")} />

      {/* 3 — NOVEDADES: pasarela en profundidad con autoplay e inercia. */}
      <RunwaySection
        language={language}
        items={runwayItems}
        onSelect={(index) => openProduct(products[index].id)}
      />

      {/* Cinta amarilla: los lemas aceleran con el scroll. */}
      <SloganTape language={language} />

      {/* 4 — Catálogo editorial: cuatro formas de mirar, con compra rápida. */}
      <HomeCatalogue
        language={language}
        items={catalogueItems}
        onSelect={(index) => openProduct(products[index].id)}
        onAll={() => navigate("shop")}
        onQuickAdd={(id, size) => addToCart(id, size, undefined, { openDrawer: false })}
        remaining={store.remaining}
        mySize={store.mySize}
      />

      {/* 5 — Manifiesto que se lee con el scroll. */}
      <ManifestoReveal language={language} />

      {/* 6 — Test de mirada: dos preguntas, tu pieza. */}
      <LookQuiz
        language={language}
        items={catalogueItems}
        onSelect={(index) => openProduct(products[index].id)}
      />

      {/* 7 — Editorial de campaña. */}
      <CampaignSection navigate={navigate} />

      {/* 8 — Cierre: PONETELO. QUE SE NOTE. */}
      <ShopAllSection navigate={navigate} />

      {/* 9 — Identidad. */}
      <IdentitySection navigate={navigate} />

      <DropWaitlist />
    </main>
  );
}

function Collections({ navigate, openProduct }: { navigate: (page: Page) => void; openProduct: (id: number) => void }) {
  const { t } = useLanguage();
  return (
    <main className="page">
      <section className="collection-hero">
        <img src={photos.campaign} alt={t.collections.alt} />
        <div><span>{t.collections.collection}</span><h1>{t.collections.headline}<br /><em>{t.collections.resistance}</em></h1><Button onClick={() => navigate("shop")} inverse>{t.collections.shopDrop}</Button></div>
      </section>
      <section className="collection-statement">
        <span>{t.collections.concept}</span>
        <p>{t.collections.statement}</p>
        <span>{t.collections.limited}</span>
      </section>
      <section className="products-section">
        <SectionHeader number="01" title="DROP 001" side={t.collections.available} />
        <div className="product-grid">
          {products.map((product, index) => <ProductCard key={product.id} product={product} index={index} onSelect={() => openProduct(product.id)} />)}
        </div>
      </section>
    </main>
  );
}

function About() {
  const { t } = useLanguage();
  return (
    <main className="page about">
      <section className="about__title"><span>{t.aboutPage.heading}</span><h1>{t.aboutPage.keep}<br /><em>{t.aboutPage.look}</em></h1><p>{t.aboutPage.place.split("\n").map((line, index) => <span key={line}>{index > 0 && <br />}{line}</span>)}</p></section>
      <section className="about__story">
        <div><img src={photos.about} alt={t.aboutPage.alt} /><span>KAFUR / BUENOS AIRES</span></div>
        <div><span>{t.aboutPage.pointOfView}</span><h2>{t.aboutPage.title}</h2><p>{t.aboutPage.paragraph1}</p><p>{t.aboutPage.paragraph2}</p></div>
      </section>
      <section className="about__values"><div><span>01</span><h3>{t.aboutPage.individuality}</h3><p>{t.aboutPage.individualityText}</p></div><div><span>02</span><h3>{t.aboutPage.intention}</h3><p>{t.aboutPage.intentionText}</p></div><div><span>03</span><h3>{t.aboutPage.localCulture}</h3><p>{t.aboutPage.localCultureText}</p></div></section>
      <VerifyPiece />
      <Mark3D />
    </main>
  );
}

function AddToast({ toast, onOpen }: { toast: { id: number; size: string } | null; onOpen: () => void }) {
  const { t } = useLanguage();
  const product = toast ? products.find((p) => p.id === toast.id) ?? products[0] : null;
  return (
    <div className={`kaf-toast ${toast ? "is-visible" : ""}`} role="status" aria-live="polite" aria-hidden={!toast}>
      {product && toast && (
        <>
          <img src={product.image} alt="" />
          <span className="kaf-toast__copy">
            <small>{t.toast.added}</small>
            <strong>
              {productName(product.id, t)} · {t.cart.size} {toast.size}
            </strong>
          </span>
          <button type="button" className="kaf-toast__cta" onClick={onOpen}>
            {t.toast.view} <span aria-hidden="true">→</span>
          </button>
        </>
      )}
    </div>
  );
}

function Footer({ navigate }: { navigate: (page: Page) => void }) {
  const { language, t } = useLanguage();
  const [note, setNote] = useState("");
  const join = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const result = await joinWaitlist(String(new FormData(form).get("email") ?? ""));
    if (result.ok) {
      feedback.success();
      form.reset();
      setNote(language === "es" ? "Listo, estás adentro." : "Done, you're in.");
    } else {
      feedback.deny();
      setNote(result.error === "email" ? t.drop002.errorEmail : t.drop002.errorNet);
    }
  };
  return (
    <footer>
      <section className="newsletter">
        <div><span>{t.footer.privateAccess}</span><h2>{t.footer.innerCircle.split("\n").map((line, index) => <span key={line}>{index > 0 && <br />}{index > 0 ? <em>{line}</em> : line}</span>)}</h2></div>
        <form onSubmit={join}><label htmlFor="email">{t.footer.email}</label><div><input id="email" name="email" type="email" autoComplete="email" required placeholder={t.footer.placeholder} /><button type="submit">{t.footer.join} ↗</button></div><small role="status">{note || t.footer.newsletter}</small></form>
      </section>
      <section className="footer-main">
        <Brand inverse />
        <div><span>{t.footer.navigation}</span><button onClick={() => navigate("shop")}>{t.nav.shop}</button><button onClick={() => navigate("lookbook")}>{t.nav.lookbook}</button><button onClick={() => navigate("collections")}>{t.nav.collections}</button><button onClick={() => navigate("about")}>{t.nav.about}</button></div>
      </section>
      <div className="footer-bottom"><span>© KAFUR 2025</span><span>{t.footer.designed}</span><span>{t.footer.region}</span></div>
    </footer>
  );
}

export default function App() {
  const [language, setLanguage] = useState<Language>(() => window.localStorage.getItem("kafur-language") === "en" ? "en" : "es");
  const [route, setRoute] = useState(readRoute);
  const { page, id: selectedId } = route;
  const store = useStore();
  const [cartOpen, setCartOpen] = useState(false);
  const [toast, setToast] = useState<{ id: number; size: string } | null>(null);
  const toastTimerRef = useRef(0);
  const [curtain, setCurtain] = useState<{ phase: CurtainPhase; label: string }>({ phase: "idle", label: "" });
  const pageRef = useRef(page);
  const selectedRef = useRef(selectedId);
  const busyRef = useRef(false);
  const timersRef = useRef<number[]>([]);
  pageRef.current = page;
  selectedRef.current = selectedId;
  const t = messages[language];
  const fromPrice = money(Math.min(...products.map((product) => product.price)), language);

  useEffect(() => {
    window.localStorage.setItem("kafur-language", language);
    document.documentElement.lang = language;
    const base = language === "es" ? "KAFUR® — Diseño independiente de indumentaria. Buenos Aires" : "KAFUR® — Independent clothing design. Buenos Aires";
    document.title = page === "product" ? `${productCopy(selectedId, language).name} — KAFUR®` : base;
  }, [language, page, selectedId]);
  useEffect(
    () => () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
      timersRef.current = [];
      window.clearTimeout(toastTimerRef.current);
    },
    [],
  );

  // Transición de página tipo cortina: tapa, cambia de vista arriba del todo
  // y se retira. Con reduced-motion es instantánea.
  const landRef = useRef(0);
  const jumpTop = () => {
    // "instant" evita que el scroll-behavior: smooth del CSS anime el salto
    // mientras la cortina tapa la página nueva.
    window.scrollTo({ top: landRef.current, left: 0, behavior: "instant" as ScrollBehavior });
  };
  const transition = (label: string, apply: () => void) => {
    setToast(null);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      apply();
      jumpTop();
      timersRef.current.push(window.setTimeout(jumpTop, 0));
      return;
    }
    if (busyRef.current) return;
    busyRef.current = true;
    setCurtain({ phase: "cover", label });
    const enter = window.setTimeout(() => {
      apply();
      jumpTop();
      setCurtain((prev) => ({ ...prev, phase: "reveal" }));
      // Repetir el salto después del commit de React cancela cualquier scroll
      // suave que siguiera en vuelo de la página anterior.
      const settle = window.setTimeout(jumpTop, 0);
      timersRef.current.push(settle);
      const leave = window.setTimeout(() => {
        setCurtain((prev) => ({ ...prev, phase: "idle" }));
        busyRef.current = false;
      }, 560);
      timersRef.current.push(leave);
    }, 380);
    timersRef.current.push(enter);
  };
  const pageLabel = (next: Page) =>
    next === "home"
      ? t.transition.home
      : next === "product"
        ? t.transition.product
        : next === "shop"
          ? t.nav.shop
          : next === "lookbook"
            ? t.nav.lookbook
            : next === "collections"
              ? t.nav.collections
              : next === "about"
                ? t.nav.about
                : next === "checkout"
                  ? t.cart.checkout
                  : t.transition.home;
  /** Cada vista tiene su dirección: se puede compartir y el botón atrás del
      celular vuelve al mismo lugar en vez de salir de la web. */
  const visit = (next: Page, id = selectedRef.current) => {
    if (busyRef.current) return;
    setCartOpen(false);
    transition(pageLabel(next), () => {
      window.history.replaceState({ y: window.scrollY }, "");
      window.history.pushState({ y: 0 }, "", pathFor(next, id));
      landRef.current = 0;
      setRoute({ page: next, id });
    });
  };
  const navigate = (next: Page) => {
    if (next === pageRef.current) {
      setCartOpen(false);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    visit(next);
  };
  const openProduct = (id: number) => {
    if (pageRef.current === "product" && selectedRef.current === id) return setCartOpen(false);
    visit("product", id);
  };
  useEffect(() => {
    window.history.scrollRestoration = "manual";
    const onPop = (event: PopStateEvent) => {
      const next = readRoute();
      setCartOpen(false);
      setToast(null);
      landRef.current = (event.state as { y?: number } | null)?.y ?? 0;
      setRoute(next);
      timersRef.current.push(window.setTimeout(jumpTop, 0), window.setTimeout(jumpTop, 120));
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const openBag = () => {
    setToast(null);
    setCartOpen(true);
  };
  const addToCart = (id: number, size: string, wash?: Wash, opts?: { openDrawer?: boolean }) => {
    if (!store.add(id, size, wash)) {
      feedback.deny();
      return;
    }
    feedback.add();
    if (opts?.openDrawer === false) {
      // Compra rápida sin secuestrar la navegación: aviso breve + dock actualizado.
      setToast({ id, size });
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = window.setTimeout(() => setToast(null), 3600);
    } else {
      setToast(null);
      setCartOpen(true);
    }
  };
  const chooseFromDock = () => {
    const selector = page === "home" ? ".kaf-catalogue" : ".st-street";
    const node = document.querySelector<HTMLElement>(selector);
    if (!node) {
      navigate("shop");
      return;
    }
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    node.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  };
  return (
    <LanguageContext.Provider value={{ language, setLanguage }}>
      <div className="app">
        <div className="site-chrome">
          <Announcement />
          <Header page={page} cartCount={store.count} navigate={navigate} openCart={openBag} />
        </div>
        <ScrollProgress key={page} />
        {page === "home" && <Home navigate={navigate} openProduct={openProduct} addToCart={addToCart} store={store} />}
        {page === "shop" && <Shop store={store} openProduct={openProduct} />}
        {page === "product" && <ProductDetail key={selectedId} product={products.find((p) => p.id === selectedId) ?? products[0]} store={store} openProduct={openProduct} openBag={openBag} />}
        {page === "checkout" && <Checkout store={store} goShop={() => navigate("shop")} />}
        {page === "thanks" && <Thanks store={store} goShop={() => navigate("shop")} goCheckout={() => navigate("checkout")} />}
        {page === "lookbook" && <Lookbook addToBag={addToCart} openProduct={openProduct} />}
        {page === "collections" && <Collections navigate={navigate} openProduct={openProduct} />}
        {page === "about" && <About />}
        {page !== "checkout" && page !== "thanks" && <Footer navigate={navigate} />}
        <AddToast
          toast={toast}
          onOpen={() => {
            setToast(null);
            setCartOpen(true);
          }}
        />
        <MobileDock
          page={page}
          cartCount={store.count}
          subtotal={store.subtotal}
          fromPrice={fromPrice}
          hidden={cartOpen}
          onChoose={chooseFromDock}
          onBag={openBag}
        />
        <BagSheet
          open={cartOpen}
          close={() => setCartOpen(false)}
          store={store}
          goShop={() => navigate("shop")}
          goCheckout={() => navigate("checkout")}
          openProduct={openProduct}
        />
        <PageCurtain phase={curtain.phase} label={curtain.label} />
        <PlayCursor />
      </div>
    </LanguageContext.Provider>
  );
}
