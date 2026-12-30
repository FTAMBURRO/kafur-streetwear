import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { LanguageContext, messages, useLanguage, type Language } from "./i18n";
import { feedback } from "./feedback";
import { money, photos, productColor, productName, products } from "./catalogue";
import Lookbook from "./components/lookbook/Lookbook";
import DropWaitlist from "./components/drop002/DropWaitlist";
import VerifyPiece from "./components/verify/VerifyPiece";
import Mark3D from "./components/mark3d/Mark3D";
import TeeViewer3D from "./components/tee3d/TeeViewer3D";
import WallHero from "./components/hero/WallHero";
import BrandInterlude from "./components/hero/BrandInterlude";
import DropLookbook from "./components/home/DropLookbook";
import RunwaySection, { type RunwayItem } from "./components/home/RunwaySection";
import HomeCatalogue, { type CatalogueItem } from "./components/home/HomeCatalogue";
import ManifestoReveal from "./components/home/ManifestoReveal";
import SloganTape from "./components/home/SloganTape";
import KafSeal from "./components/home/KafSeal";
import MobileDock from "./components/home/MobileDock";
import { FREE_SHIPPING_THRESHOLD } from "./commerce";
import KafEye from "./components/mark/KafEye";
import LookQuiz from "./components/home/LookQuiz";
import LiveDrop from "./components/home/LiveDrop";
import PageCurtain, { type CurtainPhase } from "./components/motion/PageCurtain";
import PlayCursor from "./components/motion/PlayCursor";
import ScrollProgress from "./components/motion/ScrollProgress";
import { useRevealRef } from "./components/motion/useReveal";

type Page = "home" | "shop" | "product" | "collections" | "about" | "cart" | "lookbook";
type CartItem = { id: number; size: string; quantity: number; wash?: "original" | "vintage" | "sunFaded" };

const SIZES = ["S", "M", "L", "XL"];
const STOCK: Record<number, Record<string, number>> = {
  1: { S: 4, M: 6, L: 3, XL: 2 },
  2: { S: 2, M: 4, L: 5, XL: 3 },
  3: { S: 3, M: 2, L: 4, XL: 4 },
  4: { S: 5, M: 3, L: 2, XL: 1 },
};
const stockBase = (id: number, size: string) => STOCK[id]?.[size] ?? 0;
const stockLeft = (id: number, size: string, cart: CartItem[]) =>
  Math.max(
    0,
    stockBase(id, size) -
      cart
        .filter((item) => item.id === id && item.size === size)
        .reduce((total, item) => total + item.quantity, 0),
  );

const productTagline = (id: number, t: ReturnType<typeof useLanguage>["t"]) =>
  [t.taglines.observation, t.taglines.eyes, t.taglines.afterimage, t.taglines.divine][id - 1] ?? "";

const installmentText = (price: number, language: Language) => {
  const third = money(Math.round(price / 3), language);
  return language === "es" ? `3 cuotas sin interés de ${third}` : `3 interest-free payments of ${third}`;
};

function useDropCountdown() {
  const [now, setNow] = useState(() => Date.now());
  const [deadline, setDeadline] = useState(() => {
    try {
      const saved = Number(window.localStorage.getItem("kafur-drop001-deadline"));
      return saved > 0 ? saved : Date.now() + (71 * 60 + 43) * 60 * 1000 + 12000;
    } catch {
      return Date.now() + (71 * 60 + 43) * 60 * 1000 + 12000;
    }
  });
  useEffect(() => {
    const id = window.setInterval(() => {
      const current = Date.now();
      setNow(current);
      setDeadline((previous) => {
        if (previous > current) return previous;
        const next = current + (71 * 60 + 43) * 60 * 1000 + 12000;
        try {
          window.localStorage.setItem("kafur-drop001-deadline", String(next));
        } catch {
          /* almacenamiento no disponible: sigue en memoria */
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, []);
  const diff = Math.max(0, deadline - now);
  const days = Math.floor(diff / 86400000);
  const hours = Math.floor((diff / 3600000) % 24);
  const minutes = Math.floor((diff / 60000) % 60);
  const seconds = Math.floor((diff / 1000) % 60);
  return `${String(days).padStart(2, "0")}D ${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function Announcement() {
  const { t } = useLanguage();
  const countdown = useDropCountdown();
  const items = [
    t.announcement.shipping,
    t.announcement.installments,
    t.announcement.drop,
    `${t.announcement.countdown} ${countdown}`,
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
            onClick={() => {
              feedback.setEnabled(!soundOn);
              setSoundOn(feedback.enabled);
            }}
          >
            <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
              <path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor" />
              {soundOn && <path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />}
              {!soundOn && <path d="M16.5 9.5l5 5m0-5l-5 5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />}
            </svg>
          </button>
          <button className="bag-link" onClick={openCart}>{t.nav.bag} <span key={cartCount} className="bag-count">[{cartCount}]</span></button>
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
          <button onClick={openCart}>{t.nav.bag} [{cartCount}]</button>
          <small>{t.nav.location}</small>
        </nav>
      )}
    </>
  );
}

function ProductCard({
  product,
  index,
  onSelect,
  catalog = false,
  saved = false,
  onSave,
  onAdd,
}: {
  product: (typeof products)[number];
  index: number;
  onSelect: () => void;
  catalog?: boolean;
  saved?: boolean;
  onSave?: () => void;
  onAdd?: (size: string) => void;
}) {
  const { language, t } = useLanguage();
  const [imgIndex, setImgIndex] = useState(0);
  const [quickOpen, setQuickOpen] = useState(false);
  const name = productName(product.id, t);
  const color = productColor(product.id, t);

  if (catalog) {
    const shownImage = imgIndex === 0 ? product.image : product.alternate;
    return (
      <article className="product-card product-card--catalog" onClick={onSelect}>
        <div
          className="product-card__media"
          style={{ "--card-bg": product.cardColor, "--card-focus": product.cardFocus } as React.CSSProperties}
        >
          <img src={shownImage} alt={t.product.alt.replace("{name}", name)} />
          <button
            type="button"
            className={`card-save ${saved ? "is-saved" : ""}`}
            aria-pressed={saved}
            aria-label={(saved ? t.shop.unsave : t.shop.save).replace("{name}", name)}
            onClick={(event) => { event.stopPropagation(); onSave?.(); }}
          >
            <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" focusable="false">
              <path d="M6 3h12v18l-6-4.5L6 21z" fill={saved ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
            </svg>
          </button>
          <span className="card-dots">
            {[product.image, product.alternate].map((src, dot) => (
              <button
                key={src}
                type="button"
                className={imgIndex === dot ? "is-active" : ""}
                aria-label={dot === 0 ? `${name} — ${t.product.front}` : `${name} — ${t.product.detail}`}
                onClick={(event) => { event.stopPropagation(); setImgIndex(dot); }}
              />
            ))}
          </span>
          {quickOpen && (
            <span className="card-sizes" onClick={(event) => event.stopPropagation()}>
              <small>{t.product.size}</small>
              {["S", "M", "L", "XL"].map((size) => (
                <button key={size} type="button" onClick={() => { onAdd?.(size); setQuickOpen(false); }}>{size}</button>
              ))}
            </span>
          )}
        </div>
        <div className="product-card__meta">
          <div>
            <span>{String(index + 1).padStart(2, "0")} / {product.code}</span>
            <h3>{name}</h3>
            <p className="product-card__price"><i style={{ background: product.swatch }} />{color} / {money(product.price, language)}</p>
          </div>
          <button
            type="button"
            className={`card-add ${quickOpen ? "is-open" : ""}`}
            aria-label={t.shop.quickAdd}
            aria-expanded={quickOpen}
            onClick={(event) => { event.stopPropagation(); setQuickOpen((open) => !open); }}
          >
            {quickOpen ? "×" : "+"}
          </button>
        </div>
      </article>
    );
  }

  return (
    <article className="product-card" onClick={onSelect}>
      <button className="product-card__image" aria-label={t.product.view.replace("{name}", name)}>
        <img src={product.image} alt={t.product.alt.replace("{name}", name)} />
        <img className="product-card__alternate" src={product.alternate} alt="" />
        <span className="product-card__quick">{t.product.quickView} ↗</span>
      </button>
      <div className="product-card__meta">
        <div>
          <span>{String(index + 1).padStart(2, "0")} / {product.code}</span>
          <h3>{name}</h3>
        </div>
        <p>{money(product.price, language)}</p>
      </div>
      <p className="product-card__color"><i style={{ background: product.swatch }} /> {color} / {t.product.cotton}</p>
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
  cart,
}: {
  navigate: (page: Page) => void;
  openProduct: (id: number) => void;
  addToCart: (id: number, size: string, wash?: CartItem["wash"], opts?: { openDrawer?: boolean }) => void;
  cart: CartItem[];
}) {
  const { language, t } = useLanguage();
  const runwayItems: RunwayItem[] = products.map((product) => ({
    id: product.id,
    image: product.image,
    name: productName(product.id, t),
    tagline: productTagline(product.id, t),
    price: money(product.price, language),
    installment: installmentText(product.price, language),
    color: productColor(product.id, t),
    code: product.code,
  }));
  const catalogueItems: CatalogueItem[] = products.map((product) => ({
    id: product.id,
    code: product.code,
    name: productName(product.id, t),
    tagline: productTagline(product.id, t),
    price: money(product.price, language),
    installment: installmentText(product.price, language),
    color: productColor(product.id, t),
    image: product.image,
    alternate: product.alternate,
  }));
  const remaining = (id: number, size: string) => stockLeft(id, size, cart);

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
        remaining={remaining}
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

function Shop({
  openProduct,
  addToCart,
}: {
  openProduct: (id: number) => void;
  addToCart: (id: number, size: string, wash?: CartItem["wash"], opts?: { openDrawer?: boolean }) => void;
}) {
  const { t } = useLanguage();
  const [filterOpen, setFilterOpen] = useState(false);
  const [activeSize, setActiveSize] = useState("ALL");
  const [activeColor, setActiveColor] = useState("ALL");
  const [sortIndex, setSortIndex] = useState(0);
  const [stuck, setStuck] = useState(false);
  const [saved, setSaved] = useState<string[]>(() => {
    try {
      return JSON.parse(window.localStorage.getItem("kafur-saved") || "[]") as string[];
    } catch {
      return [];
    }
  });
  const slotRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    window.localStorage.setItem("kafur-saved", JSON.stringify(saved));
  }, [saved]);

  useEffect(() => {
    const slot = slotRef.current;
    if (!slot) return;
    const observer = new IntersectionObserver(
      ([entry]) => setStuck(entry.boundingClientRect.top < 0 && !entry.isIntersecting),
      { threshold: 0 },
    );
    observer.observe(slot);
    return () => observer.disconnect();
  }, []);

  const sortOptions = [t.shop.featured, t.shop.sortPriceAsc, t.shop.sortPriceDesc];
  const toggleSave = (code: string) =>
    setSaved((prev) => (prev.includes(code) ? prev.filter((item) => item !== code) : [...prev, code]));

  const chips = [
    { key: "ALL", label: t.shop.chipAll, swatch: undefined as string | undefined },
    ...products.map((product) => ({ key: product.color, label: productColor(product.id, t), swatch: product.swatch })),
  ].filter((chip, index, list) => list.findIndex((other) => other.key === chip.key) === index);

  let shown = products.filter((product) => activeColor === "ALL" || product.color === activeColor);
  if (sortIndex === 1) shown = [...shown].sort((a, b) => a.price - b.price);
  if (sortIndex === 2) shown = [...shown].sort((a, b) => b.price - a.price);
  const resultsLabel = shown.length === 1 ? t.shop.resultOne : t.shop.resultsN.replace("{n}", String(shown.length));

  return (
    <main className="page page--shop">
      <div className="shop-intro">
        <span>{t.shop.catalogue}</span>
        <h1>{t.nav.shop}<br /><em>{t.shop.all}</em></h1>
        <p>DROP 001<br />{t.shop.pieces}</p>
      </div>
      <div className="shop-story">
        <span>{t.shop.storyLabel}</span>
        <p>{t.shop.story}</p>
      </div>
      <div className="catalog-bar-slot" ref={slotRef}>
        <div className={`catalog-bar ${stuck ? "is-stuck" : ""}`}>
          <div className="catalog-chips" role="group" aria-label={t.shop.color}>
            {chips.map((chip) => (
              <button
                key={chip.key}
                type="button"
                className={activeColor === chip.key ? "is-active" : ""}
                aria-pressed={activeColor === chip.key}
                onClick={() => setActiveColor(chip.key)}
              >
                {chip.swatch && <i style={{ background: chip.swatch }} />}{chip.label}
              </button>
            ))}
          </div>
          <div className="catalog-tools">
            <span>{resultsLabel}</span>
            <button type="button" onClick={() => setSortIndex((index) => (index + 1) % sortOptions.length)}>
              {t.shop.sort} {sortOptions[sortIndex]} <span aria-hidden="true">↓</span>
            </button>
            <button type="button" onClick={() => setFilterOpen(!filterOpen)}>
              {t.shop.filters} <span aria-hidden="true">{filterOpen ? "−" : "+"}</span>
            </button>
          </div>
        </div>
      </div>
      {filterOpen && (
        <div className="filter-panel">
          <div><span>{t.shop.size}</span><div className="filter-options">{[t.shop.allSizes, "S", "M", "L", "XL"].map((size) => <button key={size} className={activeSize === (size === t.shop.allSizes ? "ALL" : size) ? "active" : ""} onClick={() => setActiveSize(size === t.shop.allSizes ? "ALL" : size)}>{size}</button>)}</div></div>
          <div><span>{t.shop.color}</span><div className="filter-options">{chips.map((chip) => <button key={chip.key} className={activeColor === chip.key ? "active" : ""} onClick={() => setActiveColor(chip.key)}>{chip.label}</button>)}</div></div>
          <div><span>{t.shop.collection}</span><div className="filter-options"><button className="active">DROP 001</button></div></div>
          <div><span>{t.shop.price}</span><div className="filter-options"><button>{t.shop.price === "PRECIO" ? "$50.000 — $65.000" : "$50,000 — $65,000"}</button></div></div>
        </div>
      )}
      <div className="product-grid product-grid--catalogue">
        {shown.map((product, index) => (
          <ProductCard
            key={product.id}
            product={product}
            index={index}
            catalog
            saved={saved.includes(product.code)}
            onSave={() => toggleSave(product.code)}
            onAdd={(size) => addToCart(product.id, size, undefined, { openDrawer: false })}
            onSelect={() => openProduct(product.id)}
          />
        ))}
      </div>
      <div className="shop-end"><span>{t.shop.end}</span><Brand /></div>
    </main>
  );
}

function ProductDetail({ product, onAdd }: { product: (typeof products)[number]; onAdd: (size: string, wash: CartItem["wash"]) => void }) {
  const { language, t } = useLanguage();
  const [size, setSize] = useState("M");
  const [guideOpen, setGuideOpen] = useState(false);
  const [fitHeight, setFitHeight] = useState<number | null>(null);
  const [fitCut, setFitCut] = useState<"oversize" | "justo" | null>(null);
  const [tab, setTab] = useState<"details" | "care" | "shipping">("details");
  const [wash, setWash] = useState<"original" | "vintage" | "sunFaded">("original");
  const [view3d, setView3d] = useState(false);
  const name = productName(product.id, t);
  const color = productColor(product.id, t);
  const description = t.product.descriptionByCode[product.code] ?? "";
  const tabContent = { details: t.product.detailsList, care: t.product.careList, shipping: t.product.shipList }[tab];
  /** Fit finder: talle base por altura + una talla si busca calce oversize, una menos si lo quiere más justo. */
  const fitIndex =
    fitHeight !== null && fitCut !== null
      ? Math.min(3, Math.max(0, fitHeight + (fitCut === "oversize" ? 1 : 0) - (fitCut === "justo" ? 1 : 0)))
      : null;
  const suggestedSize = fitIndex === null ? null : SIZES[fitIndex];
  /** Preview en vivo: cada lavado es un filtro CSS distinto sobre la galería. */
  const washFilter = {
    original: "saturate(.8)",
    vintage: "sepia(.42) saturate(.78) contrast(.94) brightness(1.05)",
    sunFaded: "sepia(.24) saturate(.62) contrast(.88) brightness(1.14) hue-rotate(-8deg)",
  }[wash];
  const washOptions = [
    { key: "original" as const, label: t.wash.original },
    { key: "vintage" as const, label: t.wash.vintage },
    { key: "sunFaded" as const, label: t.wash.sunFaded },
  ];
  return (
    <>
    <main className="page product-detail">
      <div className="product-gallery" style={{ "--gallery-filter": washFilter } as React.CSSProperties}>
        <figure className="product-gallery__primary">
          {view3d ? (
            <TeeViewer3D key={product.id} product={product} wash={wash} />
          ) : (
            <img src={product.image} alt={`${name} — ${t.product.front.toLowerCase()}`} />
          )}
          <div className="gallery-toggle" role="group" aria-label={t.product.view3d}>
            <button type="button" className={!view3d ? "is-active" : ""} aria-pressed={!view3d} onClick={() => { feedback.tap(); setView3d(false); }}>{t.product.viewPhoto}</button>
            <button type="button" className={view3d ? "is-active" : ""} aria-pressed={view3d} onClick={() => { feedback.tap(); setView3d(true); }}>{t.product.view3d}</button>
          </div>
          <span>01 / {t.product.front}</span>
        </figure>
        <figure><img src={product.alternate} alt={`${name} — ${t.product.fit.toLowerCase()}`} /><span>02 / {t.product.fit}</span></figure>
        <figure><img src={photos.editorial} alt={`${name} — ${t.product.detail.toLowerCase()}`} /><span>03 / {t.product.detail}</span></figure>
      </div>
      <aside className="product-info">
        <span>{product.code} / DROP 001</span>
        <h1>{name}</h1>
        <p className="product-info__price">{money(product.price, language)}</p>
        <p className="product-info__description">{description}</p>
        <div className="color-row"><span>{t.product.color}</span><strong><i /> {color}</strong></div>
        <div className="wash-row">
          <span>{t.wash.label} <em>{t.wash.preview}</em></span>
          <div className="wash-options">
            {washOptions.map((option) => (
              <button
                key={option.key}
                type="button"
                className={wash === option.key ? "is-active" : ""}
                aria-pressed={wash === option.key}
                onClick={() => {
                  feedback.tap();
                  setWash(option.key);
                }}
              >
                {option.label}
              </button>
            ))}
          </div>
          <small>{t.wash.note}</small>
        </div>
        <div className="size-heading"><span>{t.product.size}</span><button onClick={() => setGuideOpen(!guideOpen)}>{t.product.sizeGuide} ↗</button></div>
        <div className="sizes">{["S", "M", "L", "XL"].map((item) => <button key={item} className={size === item ? "active" : ""} onClick={() => { feedback.tap(); setSize(item); }}>{item}</button>)}</div>
        {guideOpen && (
          <div className="size-guide">
            <div className="size-guide__head">
              <span>{t.product.fitFinder}</span>
              <p>
                {t.product.fit} · S 54cm / M 57cm / L 60cm / XL 63cm
              </p>
            </div>
            <div className="size-guide__step">
              <small>{t.product.fitHeight}</small>
              <div className="size-guide__opts">
                {t.product.fitHeights.map((label, index) => (
                  <button
                    key={label}
                    type="button"
                    className={fitHeight === index ? "is-active" : ""}
                    aria-pressed={fitHeight === index}
                    onClick={() => {
                      feedback.tap();
                      setFitHeight(index);
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <div className="size-guide__step">
              <small>{t.product.fitPreference}</small>
              <div className="size-guide__opts size-guide__opts--two">
                <button
                  type="button"
                  className={fitCut === "oversize" ? "is-active" : ""}
                  aria-pressed={fitCut === "oversize"}
                  onClick={() => {
                    feedback.tap();
                    setFitCut("oversize");
                  }}
                >
                  {t.product.fitOversize}
                </button>
                <button
                  type="button"
                  className={fitCut === "justo" ? "is-active" : ""}
                  aria-pressed={fitCut === "justo"}
                  onClick={() => {
                    feedback.tap();
                    setFitCut("justo");
                  }}
                >
                  {t.product.fitJusto}
                </button>
              </div>
            </div>
            {suggestedSize && (
              <div className="size-guide__result" role="status">
                <span>
                  {t.product.fitResult} <b>{suggestedSize}</b>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    feedback.tap();
                    setSize(suggestedSize);
                  }}
                >
                  {t.product.fitApply} {suggestedSize} →
                </button>
              </div>
            )}
          </div>
        )}
        <Button onClick={() => onAdd(size, wash)} wide>{t.product.addToBag} — {money(product.price, language)}</Button>
        <div className="product-tabs">
          <div className="product-tabs__nav" role="tablist">
            {([["details", t.product.tabDetails], ["care", t.product.tabCare], ["shipping", t.product.tabShipping]] as const).map(([key, label]) => (
              <button key={key} role="tab" aria-selected={tab === key} className={tab === key ? "active" : ""} onClick={() => setTab(key)}>{label}</button>
            ))}
          </div>
          <ul className="product-tabs__list" role="tabpanel">
            {tabContent.map((item) => <li key={item}>{item}</li>)}
          </ul>
        </div>
        <p className="product-notes__origin">{t.product.origin}</p>
      </aside>
    </main>
    <div className="product-sticky">
      <div className="product-sticky__info">
        <small>
          {name} · {t.cart.size} {size}
        </small>
        <strong>{money(product.price, language)}</strong>
      </div>
      <button type="button" className="product-sticky__cta" onClick={() => onAdd(size, wash)}>
        {t.product.addToBag} <span aria-hidden="true">↗</span>
      </button>
    </div>
    </>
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

function CartContents({
  cart,
  updateQuantity,
  navigate,
}: {
  cart: CartItem[];
  updateQuantity: (id: number, size: string, quantity: number, wash?: CartItem["wash"]) => void;
  navigate: (page: Page) => void;
}) {
  const { language, t } = useLanguage();
  const quantity = cart.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = cart.reduce((sum, item) => sum + item.quantity * (products.find((p) => p.id === item.id)?.price ?? 0), 0);
  const freeLeft = Math.max(0, FREE_SHIPPING_THRESHOLD - subtotal);
  const shippingProgress = Math.min(100, Math.round((subtotal / FREE_SHIPPING_THRESHOLD) * 100));
  if (!cart.length) return <div className="empty-cart"><h2>{t.cart.emptyTitle}</h2><p>{t.cart.emptyText}</p><Button onClick={() => navigate("shop")}>{t.cart.explore}</Button></div>;
  return (
    <div className="cart-content">
      {cart.map((item) => {
        const product = products.find((p) => p.id === item.id) ?? products[0];
        return (
          <div className="cart-item" key={`${item.id}-${item.size}-${item.wash ?? ""}`}>
            <img src={product.image} alt={t.cart.imageAlt.replace("{name}", productName(product.id, t))} />
            <div><span>{product.code}</span><h3>{productName(product.id, t)}</h3><p>{productColor(product.id, t)} / {t.cart.size} {item.size}{item.wash ? ` / ${t.wash[item.wash]}` : ""}</p><div className="quantity"><button onClick={() => updateQuantity(item.id, item.size, Math.max(0, item.quantity - 1), item.wash)} aria-label={t.cart.decrease}>−</button><span>{item.quantity}</span><button onClick={() => updateQuantity(item.id, item.size, item.quantity + 1, item.wash)} aria-label={t.cart.increase}>+</button></div><button className="remove" onClick={() => updateQuantity(item.id, item.size, 0, item.wash)}>{t.cart.remove}</button></div>
            <strong>{money(product.price * item.quantity, language)}</strong>
          </div>
        );
      })}
      <div className="cart-summary">
        <div className={`ship-meter ${freeLeft === 0 ? "is-free" : ""}`}>
          <div className="ship-meter__row">
            <span>
              {freeLeft === 0
                ? t.shipping.free
                : t.shipping.left.replace("{amount}", money(freeLeft, language))}
            </span>
            <strong>{freeLeft === 0 ? "✓" : `${shippingProgress}%`}</strong>
          </div>
          <div className="ship-meter__track" aria-hidden="true">
            <i style={{ width: `${shippingProgress}%` }} />
          </div>
        </div>
        <div><span>{t.cart.subtotal}</span><strong>{money(subtotal, language)}</strong></div>
        {freeLeft > 0 && <p>{t.cart.shippingCalculated}</p>}
        <Button wide>{t.cart.checkout}</Button>
      </div>
    </div>
  );
}

function CartDrawer({
  open,
  close,
  cart,
  updateQuantity,
  navigate,
  openProduct,
}: {
  open: boolean;
  close: () => void;
  cart: CartItem[];
  updateQuantity: (id: number, size: string, quantity: number, wash?: CartItem["wash"]) => void;
  navigate: (page: Page) => void;
  openProduct: (id: number) => void;
}) {
  const { language, t } = useLanguage();
  const quantity = cart.reduce((sum, item) => sum + item.quantity, 0);
  const suggestions = cart.length ? products.filter((p) => !cart.some((item) => item.id === p.id)) : [];
  return (
    <div className={`drawer-shell ${open ? "open" : ""}`} aria-hidden={!open}>
      <button className="drawer-backdrop" onClick={close} aria-label={t.cart.close} tabIndex={open ? 0 : -1} />
      <aside className="cart-drawer">
        <div className="drawer-heading"><h2>{t.cart.heading} [{quantity}]</h2><button onClick={close}>{t.cart.close} ×</button></div>
        {!!suggestions.length && (
          <div className="cart-upsell">
            <span className="cart-upsell__label">{t.cart.completeDrop}</span>
            <div className="cart-upsell__row">
              {suggestions.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className="cart-upsell__item"
                  onClick={() => {
                    close();
                    openProduct(p.id);
                  }}
                >
                  <img src={p.image} alt="" />
                  <span>
                    <strong>{productName(p.id, t)}</strong>
                    <small>{money(p.price, language)} · +</small>
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
        <CartContents cart={cart} updateQuantity={updateQuantity} navigate={(page) => { close(); navigate(page); }} />
        {!!cart.length && <button className="view-bag" onClick={() => { close(); navigate("cart"); }}>{t.cart.viewFull} →</button>}
      </aside>
    </div>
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

function CartPage({ cart, updateQuantity, navigate }: { cart: CartItem[]; updateQuantity: (id: number, size: string, quantity: number, wash?: CartItem["wash"]) => void; navigate: (page: Page) => void }) {
  const { t } = useLanguage();
  const quantity = cart.reduce((sum, item) => sum + item.quantity, 0);
  return <main className="page cart-page"><div className="cart-page__heading"><span>04 — {t.cart.checkout}</span><h1>{t.cart.heading} <em>[{quantity}]</em></h1></div><CartContents cart={cart} updateQuantity={updateQuantity} navigate={navigate} /></main>;
}

function Footer() {
  const { t } = useLanguage();
  return (
    <footer>
      <section className="newsletter">
        <div><span>{t.footer.privateAccess}</span><h2>{t.footer.innerCircle.split("\n").map((line, index) => <span key={line}>{index > 0 && <br />}{index > 0 ? <em>{line}</em> : line}</span>)}</h2></div>
        <form onSubmit={(event) => event.preventDefault()}><label htmlFor="email">{t.footer.email}</label><div><input id="email" type="email" placeholder={t.footer.placeholder} /><button type="submit">{t.footer.join} ↗</button></div><small>{t.footer.newsletter}</small></form>
      </section>
      <section className="footer-main">
        <Brand inverse />
        <div><span>{t.footer.navigation}</span><button>{t.nav.shop}</button><button>{t.nav.collections}</button><button>{t.nav.about}</button></div>
        <div><span>{t.footer.information}</span><button>{t.footer.shipping}</button><button>{t.footer.returns}</button><button>{t.footer.sizeGuide}</button></div>
        <div><span>{t.footer.social}</span><button>INSTAGRAM ↗</button><button>TIKTOK ↗</button></div>
      </section>
      <div className="footer-bottom"><span>© KAFUR 2025</span><span>{t.footer.designed}</span><span>{t.footer.region}</span></div>
    </footer>
  );
}

export default function App() {
  const [language, setLanguage] = useState<Language>(() => window.localStorage.getItem("kafur-language") === "en" ? "en" : "es");
  const [page, setPage] = useState<Page>("home");
  const [selectedId, setSelectedId] = useState(1);
  const [cart, setCart] = useState<CartItem[]>([]);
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
  const cartCount = useMemo(() => cart.reduce((sum, item) => sum + item.quantity, 0), [cart]);
  const cartSubtotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity * (products.find((p) => p.id === item.id)?.price ?? 0), 0),
    [cart],
  );
  const t = messages[language];
  const fromPrice = money(Math.min(...products.map((product) => product.price)), language);

  useEffect(() => {
    window.localStorage.setItem("kafur-language", language);
    document.documentElement.lang = language;
    document.title = language === "es" ? "KAFUR® — Diseño independiente de indumentaria. Buenos Aires" : "KAFUR® — Independent clothing design. Buenos Aires";
  }, [language]);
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
  const jumpTop = () => {
    // "instant" evita que el scroll-behavior: smooth del CSS anime el salto
    // mientras la cortina tapa la página nueva.
    window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior });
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
                : t.nav.bag;
  const navigate = (next: Page) => {
    if (next === pageRef.current) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    transition(pageLabel(next), () => setPage(next));
  };
  const openProduct = (id: number) => {
    if (pageRef.current === "product" && selectedRef.current === id) return;
    transition(pageLabel("product"), () => {
      setSelectedId(id);
      setPage("product");
    });
  };
  const openBag = () => {
    setToast(null);
    setCartOpen(true);
  };
  const addToCart = (id: number, size: string, wash?: CartItem["wash"], opts?: { openDrawer?: boolean }) => {
    feedback.add();
    setCart((prev) => {
      const index = prev.findIndex((item) => item.id === id && item.size === size && item.wash === wash);
      if (index >= 0) {
        const next = [...prev];
        next[index] = { ...next[index], quantity: next[index].quantity + 1 };
        return next;
      }
      return [...prev, { id, size, quantity: 1, wash }];
    });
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
    const selector = page === "home" ? ".kaf-catalogue" : ".product-grid--catalogue";
    const node = document.querySelector<HTMLElement>(selector);
    if (!node) {
      navigate("shop");
      return;
    }
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    node.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  };
  const updateQuantity = (id: number, size: string, quantity: number, wash?: CartItem["wash"]) =>
    setCart((prev) =>
      quantity
        ? prev.map((item) => (item.id === id && item.size === size && item.wash === wash ? { ...item, quantity } : item))
        : prev.filter((item) => !(item.id === id && item.size === size && item.wash === wash)),
    );

  return (
    <LanguageContext.Provider value={{ language, setLanguage }}>
      <div className="app">
        <div className="site-chrome">
          <Announcement />
          <Header page={page} cartCount={cartCount} navigate={navigate} openCart={openBag} />
        </div>
        <ScrollProgress key={page} />
        {page === "home" && <Home navigate={navigate} openProduct={openProduct} addToCart={addToCart} cart={cart} />}
        {page === "shop" && <Shop openProduct={openProduct} addToCart={addToCart} />}
        {page === "product" && <ProductDetail product={products.find((p) => p.id === selectedId) ?? products[0]} onAdd={(size, wash) => addToCart(selectedId, size, wash)} />}
        {page === "lookbook" && <Lookbook addToBag={addToCart} openProduct={openProduct} />}
        {page === "collections" && <Collections navigate={navigate} openProduct={openProduct} />}
        {page === "about" && <About />}
        {page === "cart" && <CartPage cart={cart} updateQuantity={updateQuantity} navigate={navigate} />}
        <Footer />
        <LiveDrop language={language} products={products} onOpen={openProduct} hidden={cartOpen || page === "cart" || !!toast} />
        <AddToast
          toast={toast}
          onOpen={() => {
            setToast(null);
            setCartOpen(true);
          }}
        />
        <MobileDock
          page={page}
          cartCount={cartCount}
          subtotal={cartSubtotal}
          fromPrice={fromPrice}
          hidden={cartOpen}
          onChoose={chooseFromDock}
          onBag={openBag}
        />
        <CartDrawer
          open={cartOpen}
          close={() => setCartOpen(false)}
          cart={cart}
          updateQuantity={updateQuantity}
          navigate={navigate}
          openProduct={openProduct}
        />
        <PageCurtain phase={curtain.phase} label={curtain.label} />
        <PlayCursor />
      </div>
    </LanguageContext.Provider>
  );
}
