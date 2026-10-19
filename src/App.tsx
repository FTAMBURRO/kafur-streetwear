import { useEffect, useMemo, useRef, useState } from "react";
import { LanguageContext, messages, useLanguage, type Language } from "./i18n";
import Drop001Cinematic from "./components/drop001/Drop001Cinematic";
import KafurDepthHero from "./components/hero/KafurDepthHero";
import LogoInterlude from "./components/hero/LogoInterlude";

type Page = "home" | "shop" | "product" | "collections" | "about" | "cart";
type CartItem = { id: number; size: string; quantity: number };

const photos = {
  campaign: "https://images.unsplash.com/photo-1635650804060-bb009bcb2ea5?auto=format&fit=crop&w=1600&q=88",
  about: "https://images.unsplash.com/photo-1705944910791-887c4ed535c8?auto=format&fit=crop&w=1400&q=88",
  editorial: "https://images.unsplash.com/photo-1635650804483-2a77a8c9e728?auto=format&fit=crop&w=1400&q=88",
};

const products = [
  {
    id: 1,
    code: "KFR-001",
    name: "OBSERVATION",
    price: 58000,
    color: "OFF WHITE",
    swatch: "#ece9dc",
    cardColor: "#2f7d57",
    cardFocus: "50% 32%",
    image: "https://images.unsplash.com/photo-1615525694019-4a674aca7783?auto=format&fit=crop&w=1000&q=88",
    alternate: "https://images.unsplash.com/photo-1559697242-a465f2578a95?auto=format&fit=crop&w=1000&q=88",
  },
  {
    id: 2,
    code: "KFR-002",
    name: "ALL EYES ON NOTHING",
    price: 62000,
    color: "WASHED BLACK",
    swatch: "#3a3835",
    cardColor: "#2b4cc0",
    cardFocus: "50% 28%",
    image: "https://images.unsplash.com/photo-1661110546797-d86cc72a2765?auto=format&fit=crop&w=1000&q=88",
    alternate: "https://images.unsplash.com/photo-1518590713842-629f89f09c9f?auto=format&fit=crop&w=1000&q=88",
  },
  {
    id: 3,
    code: "KFR-003",
    name: "AFTERIMAGE",
    price: 58000,
    color: "BONE",
    swatch: "#ded7c7",
    cardColor: "#c23f7c",
    cardFocus: "50% 30%",
    image: "https://images.unsplash.com/photo-1657779650831-2e2b6d5fa314?auto=format&fit=crop&w=1000&q=88",
    alternate: "https://images.unsplash.com/photo-1659522761084-79196b64abe4?auto=format&fit=crop&w=1000&q=88",
  },
  {
    id: 4,
    code: "KFR-004",
    name: "DIVINE ERROR",
    price: 64000,
    color: "BLACK",
    swatch: "#111110",
    cardColor: "#7a1f22",
    cardFocus: "50% 26%",
    image: "https://images.unsplash.com/photo-1778759335271-91d85dacaf96?auto=format&fit=crop&w=1000&q=88",
    alternate: "https://images.unsplash.com/photo-1618453292507-4959ece6429e?auto=format&fit=crop&w=1000&q=88",
  },
];

const money = (value: number, language: Language) =>
  new Intl.NumberFormat(language === "es" ? "es-AR" : "en-US", {
    style: "currency",
    currency: "ARS",
    maximumFractionDigits: 0,
  }).format(value);

const productName = (id: number, t: ReturnType<typeof useLanguage>["t"]) =>
  [t.productNames.observation, t.productNames.eyes, t.productNames.afterimage, t.productNames.divine][id - 1] ?? "";

const productColor = (id: number, t: ReturnType<typeof useLanguage>["t"]) =>
  [t.colors.offWhite, t.colors.washedBlack, t.colors.bone, t.colors.black][id - 1] ?? "";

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
  const go = (next: Page) => {
    navigate(next);
    setMenuOpen(false);
  };

  return (
    <>
      <header className="header">
        <button className="logo-button" onClick={() => go("home")} aria-label={t.nav.home}>
          <Brand />
        </button>
        <nav className="nav" aria-label={t.nav.primary}>
          <button className={page === "shop" ? "is-active" : ""} onClick={() => go("shop")}>{t.nav.shop}</button>
          <button className={page === "collections" ? "is-active" : ""} onClick={() => go("collections")}>{t.nav.collections}</button>
          <button className={page === "about" ? "is-active" : ""} onClick={() => go("about")}>{t.nav.about}</button>
        </nav>
        <div className="header-actions">
          <button className="bag-link" onClick={openCart}>{t.nav.bag} <span>[{cartCount}]</span></button>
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

function Home({ navigate, openProduct }: { navigate: (page: Page) => void; openProduct: (id: number) => void }) {
  const { language, t } = useLanguage();
  return (
    <main>
      {/* 1 — HERO KAFUR: imagen definitiva intacta, fijada con recorrido.
          El carrusel DROP 001 queda segundo. */}
      <div className="hero-pin">
        <KafurDepthHero language={language} onExplore={() => navigate("shop")} />
      </div>
      {/* Momento de oscuridad: el logo clavado, entre la foto y el carrusel. */}
      <LogoInterlude />

      <Drop001Cinematic language={language} onExplore={() => navigate("shop")} />

      <section className="products-section">
        <SectionHeader number="01" title={t.home.releases} side={t.home.limited} />
        <div className="product-grid">
          {products.map((product, index) => (
            <ProductCard key={product.id} product={product} index={index} onSelect={() => openProduct(product.id)} />
          ))}
        </div>
      </section>

      <section className="manifesto-strip">
        <p>{t.home.manifestoFirst}</p>
        <span>KFR — BUENOS AIRES</span>
        <p>{t.home.manifestoLast}</p>
      </section>

      <section className="campaign">
        <div className="campaign__image">
          <img src={photos.campaign} alt={t.home.campaignAlt2} />
          <span>{t.home.campaignLabel}</span>
        </div>
        <div className="campaign__copy">
          <span>{t.home.editorial}</span>
          <h2>{t.home.campaignTitle.split("\n").map((line, index) => <span key={line}>{index > 0 && <br />}{line}</span>)}</h2>
          <p>{t.home.campaignText}</p>
          <Button onClick={() => navigate("collections")}>{t.home.viewCampaign}</Button>
        </div>
      </section>

      <section className="shop-all">
        <div>
          <span>{t.home.fullCollection}</span>
          <h2>{t.home.shopHeadline}<br /><em>{t.home.shopEmphasis}</em></h2>
        </div>
        <Button onClick={() => navigate("shop")} wide>{t.home.shopAll}</Button>
      </section>

      <section className="identity">
        <div className="identity__number">K / 01</div>
        <div className="identity__copy">
          <span>{t.home.about}</span>
          <p>{t.home.aboutText}</p>
          <button onClick={() => navigate("about")}>{t.home.story} <span>→</span></button>
        </div>
      </section>
    </main>
  );
}

function Shop({
  openProduct,
  addToCart,
}: {
  openProduct: (id: number) => void;
  addToCart: (id: number, size: string) => void;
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
            onAdd={(size) => addToCart(product.id, size)}
            onSelect={() => openProduct(product.id)}
          />
        ))}
      </div>
      <div className="shop-end"><span>{t.shop.end}</span><Brand /></div>
    </main>
  );
}

function ProductDetail({ product, onAdd }: { product: (typeof products)[number]; onAdd: (size: string) => void }) {
  const { language, t } = useLanguage();
  const [size, setSize] = useState("M");
  const [guideOpen, setGuideOpen] = useState(false);
  const [tab, setTab] = useState<"details" | "care" | "shipping">("details");
  const name = productName(product.id, t);
  const color = productColor(product.id, t);
  const description = t.product.descriptionByCode[product.code] ?? "";
  const tabContent = { details: t.product.detailsList, care: t.product.careList, shipping: t.product.shipList }[tab];
  return (
    <main className="page product-detail">
      <div className="product-gallery">
        <figure className="product-gallery__primary"><img src={product.image} alt={`${name} — ${t.product.front.toLowerCase()}`} /><span>01 / {t.product.front}</span></figure>
        <figure><img src={product.alternate} alt={`${name} — ${t.product.fit.toLowerCase()}`} /><span>02 / {t.product.fit}</span></figure>
        <figure><img src={photos.editorial} alt={`${name} — ${t.product.detail.toLowerCase()}`} /><span>03 / {t.product.detail}</span></figure>
      </div>
      <aside className="product-info">
        <span>{product.code} / DROP 001</span>
        <h1>{name}</h1>
        <p className="product-info__price">{money(product.price, language)}</p>
        <p className="product-info__description">{description}</p>
        <div className="color-row"><span>{t.product.color}</span><strong><i /> {color}</strong></div>
        <div className="size-heading"><span>{t.product.size}</span><button onClick={() => setGuideOpen(!guideOpen)}>{t.product.sizeGuide} ↗</button></div>
        <div className="sizes">{["S", "M", "L", "XL"].map((item) => <button key={item} className={size === item ? "active" : ""} onClick={() => setSize(item)}>{item}</button>)}</div>
        {guideOpen && <div className="size-guide"><span>{t.product.fit}</span><p>S 54cm / M 57cm / L 60cm / XL 63cm</p></div>}
        <Button onClick={() => onAdd(size)} wide>{t.product.addToBag} — {money(product.price, language)}</Button>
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
    </main>
  );
}

function CartContents({
  cart,
  updateQuantity,
  navigate,
}: {
  cart: CartItem[];
  updateQuantity: (id: number, size: string, quantity: number) => void;
  navigate: (page: Page) => void;
}) {
  const { language, t } = useLanguage();
  const quantity = cart.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = cart.reduce((sum, item) => sum + item.quantity * (products.find((p) => p.id === item.id)?.price ?? 0), 0);
  if (!cart.length) return <div className="empty-cart"><h2>{t.cart.emptyTitle}</h2><p>{t.cart.emptyText}</p><Button onClick={() => navigate("shop")}>{t.cart.explore}</Button></div>;
  return (
    <div className="cart-content">
      {cart.map((item) => {
        const product = products.find((p) => p.id === item.id) ?? products[0];
        return (
          <div className="cart-item" key={`${item.id}-${item.size}`}>
            <img src={product.image} alt={t.cart.imageAlt.replace("{name}", productName(product.id, t))} />
            <div><span>{product.code}</span><h3>{productName(product.id, t)}</h3><p>{productColor(product.id, t)} / {t.cart.size} {item.size}</p><div className="quantity"><button onClick={() => updateQuantity(item.id, item.size, Math.max(0, item.quantity - 1))} aria-label={t.cart.decrease}>−</button><span>{item.quantity}</span><button onClick={() => updateQuantity(item.id, item.size, item.quantity + 1)} aria-label={t.cart.increase}>+</button></div><button className="remove" onClick={() => updateQuantity(item.id, item.size, 0)}>{t.cart.remove}</button></div>
            <strong>{money(product.price * item.quantity, language)}</strong>
          </div>
        );
      })}
      <div className="cart-summary"><div><span>{t.cart.subtotal}</span><strong>{money(subtotal, language)}</strong></div><p>{t.cart.shippingCalculated}</p><Button wide>{t.cart.checkout}</Button></div>
    </div>
  );
}

function CartDrawer({
  open,
  close,
  cart,
  updateQuantity,
  navigate,
}: {
  open: boolean;
  close: () => void;
  cart: CartItem[];
  updateQuantity: (id: number, size: string, quantity: number) => void;
  navigate: (page: Page) => void;
}) {
  const { t } = useLanguage();
  const quantity = cart.reduce((sum, item) => sum + item.quantity, 0);
  return (
    <div className={`drawer-shell ${open ? "open" : ""}`} aria-hidden={!open}>
      <button className="drawer-backdrop" onClick={close} aria-label={t.cart.close} />
      <aside className="cart-drawer">
        <div className="drawer-heading"><h2>{t.cart.heading} [{quantity}]</h2><button onClick={close}>{t.cart.close} ×</button></div>
        <CartContents cart={cart} updateQuantity={updateQuantity} navigate={(page) => { close(); navigate(page); }} />
        {!!cart.length && <button className="view-bag" onClick={() => { close(); navigate("cart"); }}>{t.cart.viewFull} →</button>}
      </aside>
    </div>
  );
}

function CartPage({ cart, updateQuantity, navigate }: { cart: CartItem[]; updateQuantity: (id: number, size: string, quantity: number) => void; navigate: (page: Page) => void }) {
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
  const cartCount = useMemo(() => cart.reduce((sum, item) => sum + item.quantity, 0), [cart]);
  const t = messages[language];

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [page]);
  useEffect(() => {
    window.localStorage.setItem("kafur-language", language);
    document.documentElement.lang = language;
    document.title = language === "es" ? "KAFUR® — Diseño independiente de indumentaria. Buenos Aires" : "KAFUR® — Independent clothing design. Buenos Aires";
  }, [language]);
  const navigate = (next: Page) => setPage(next);
  const openProduct = (id: number) => {
    setSelectedId(id);
    setPage("product");
  };
  const addToCart = (id: number, size: string) => {
    setCart((prev) => {
      const index = prev.findIndex((item) => item.id === id && item.size === size);
      if (index >= 0) {
        const next = [...prev];
        next[index] = { ...next[index], quantity: next[index].quantity + 1 };
        return next;
      }
      return [...prev, { id, size, quantity: 1 }];
    });
    setCartOpen(true);
  };
  const updateQuantity = (id: number, size: string, quantity: number) =>
    setCart((prev) =>
      quantity
        ? prev.map((item) => (item.id === id && item.size === size ? { ...item, quantity } : item))
        : prev.filter((item) => !(item.id === id && item.size === size)),
    );

  return (
    <LanguageContext.Provider value={{ language, setLanguage }}>
      <div className="app">
        <div className="site-chrome">
          <div className="announcement"><span>{t.announcement.shipping}</span><span>{t.announcement.drop}</span><span>{t.announcement.location}</span></div>
          <Header page={page} cartCount={cartCount} navigate={navigate} openCart={() => setCartOpen(true)} />
        </div>
        {page === "home" && <Home navigate={navigate} openProduct={openProduct} />}
        {page === "shop" && <Shop openProduct={openProduct} addToCart={addToCart} />}
        {page === "product" && <ProductDetail product={products.find((p) => p.id === selectedId) ?? products[0]} onAdd={(size) => addToCart(selectedId, size)} />}
        {page === "collections" && <Collections navigate={navigate} openProduct={openProduct} />}
        {page === "about" && <About />}
        {page === "cart" && <CartPage cart={cart} updateQuantity={updateQuantity} navigate={navigate} />}
        <Footer />
        <CartDrawer open={cartOpen} close={() => setCartOpen(false)} cart={cart} updateQuantity={updateQuantity} navigate={navigate} />
      </div>
    </LanguageContext.Provider>
  );
}
