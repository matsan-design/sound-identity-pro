import { Link, useLocation } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import logo from "@/assets/sancin-logo.png";
import { LangToggle, useLang } from "@/lib/i18n";
import { AudioToggle, useAudio, introSwoosh } from "@/lib/audio";
import { useContactPopup } from "@/components/contact-popup";
import { LiquidGlassLogo } from "@/components/liquid-glass-logo";
import { Menu, X } from "lucide-react";

type NavHandler = (to: string) => (e: React.MouseEvent) => void;

function MobileLabel({
  to: _to,
  label,
  mobileLabel,
}: {
  to: string;
  label: string;
  mobileLabel?: string;
}) {
  return <span>{mobileLabel ?? label}</span>;
}

/** Small custom-drawn icons for the dark mobile dropdown. */
function MobileNavIcon({ to }: { to: string }) {
  const common = {
    className: "h-6 w-6 shrink-0",
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true as const,
  };

  switch (to) {
    case "/our-expertise":
      return (
        <svg {...common}>
          <path d="M3.5 10v4M7.5 7v10M11.5 4v16M15.5 8v8" />
          <path d="m19 2 .7 2.3L22 5l-2.3.7L19 8l-.7-2.3L16 5l2.3-.7L19 2Z" fill="#ed72b3" stroke="none" />
          <path d="M19.5 12v4" />
        </svg>
      );
    case "/selected-work":
      return (
        <svg {...common}>
          <rect x="3" y="7" width="18" height="13" rx="2.5" />
          <path d="M3 11.5h18M7 3.5l-1.6 3.5M13 3.5 11.4 7M19 3.5 17.4 7" />
          <path d="m10 13.2 4.5 2.3-4.5 2.3v-4.6Z" fill="currentColor" stroke="none" />
        </svg>
      );
    case "/about-us":
      return (
        <svg {...common}>
          <circle cx="12" cy="8" r="3.5" />
          <path d="M5.2 20v-1.3c0-3.1 3-5.3 6.8-5.3s6.8 2.2 6.8 5.3V20" />
          <path d="M4 20h16" />
        </svg>
      );
    case "/contact":
      return (
        <svg {...common}>
          <rect x="3" y="5.5" width="18" height="13" rx="2.7" />
          <path d="m4.5 8 7.5 5.3L19.5 8" />
          <path d="M17.5 20.5h3M19 19v3" />
        </svg>
      );
    default:
      return null;
  }
}

/** Session-scoped guard: the logo reveal only plays on the first landing-page entry. */
let logoIntroPlayed = false;




/** Tracks the cursor for the glass illumination and spins the pill on click. */
function useGlassInteractions() {
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  const onMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    const el = e.currentTarget;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--mx", `${e.clientX - r.left}px`);
    el.style.setProperty("--my", `${e.clientY - r.top}px`);
  };

  const onMouseLeave = (e: React.MouseEvent<HTMLElement>) => {
    const el = e.currentTarget;
    el.style.setProperty("--mx", "50%");
    el.style.setProperty("--my", "50%");
  };

  const spin = (e: React.MouseEvent<HTMLElement>) => {
    const el = e.currentTarget;
    const key = el.getAttribute("data-nav-key") ?? "x";
    el.classList.remove("glass-nav-spinning");
    // force reflow so the animation can restart
    void el.offsetWidth;
    el.classList.add("glass-nav-spinning");
    clearTimeout(timers.current[key]);
    timers.current[key] = setTimeout(
      () => el.classList.remove("glass-nav-spinning"),
      500,
    );
  };

  return { onMouseMove, onMouseLeave, spin };
}


function LandingLogo({
  enabled,
  isLanding,
}: {
  enabled: boolean;
  isLanding: boolean;
}) {
  const logoRef = useRef<HTMLImageElement>(null);

  const [showGlass, setShowGlass] = useState(enabled);
  const [settled, setSettled] = useState(false);
  const [finalScale, setFinalScale] = useState(1);

  // Calcola la dimensione finale in base al vero logo
  useEffect(() => {
    const img = logoRef.current;
    if (!img) return;

    const updateScale = () => {
      const desktop = window.innerWidth >= 768;
      const canvasWidth = desktop ? 300 : 230;
      const canvasHeight = desktop ? 230 : 190;

      const logoSize = 256;
      const logoScale = 0.9;

      const fit = Math.min(
        1,
        canvasWidth / (logoSize * 1.9),
        canvasHeight / (logoSize * 1.5)
      );

      const originalSize = Math.max(
        img.offsetWidth,
        img.offsetHeight
      );

      if (!originalSize) return;

      const scale = originalSize / (logoSize * fit * logoScale);

      setFinalScale(Math.max(0.1, Math.min(3, scale)));
    };

    updateScale();

    const observer = new ResizeObserver(updateScale);
    observer.observe(img);
    window.addEventListener("resize", updateScale);

    return () => {
      observer.disconnect();
      window.removeEventListener("resize", updateScale);
    };
  }, []);

  // Avvia l'effetto quando entriamo nella Landing
  useEffect(() => {
    if (
      !enabled ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      setShowGlass(false);
      setSettled(false);
      return;
    }

    setShowGlass(true);
    setSettled(false);

    // Riporta dolcemente il logo nella sua posizione definitiva
    const timer = window.setTimeout(() => {
      setSettled(true);
    }, 1600);

    return () => window.clearTimeout(timer);
  }, [enabled]);

  return (
    <div className="relative inline-flex w-full min-w-0 items-center md:w-auto md:shrink-0">

      {/* Logo originale: usato per dimensioni e fallback */}
      <img
        ref={logoRef}
        src={logo}
        alt="Sancin Audio"
        className={`block h-auto max-h-[3.5rem] w-full min-w-0 object-contain object-left select-none md:h-[4.4rem] md:max-h-none md:w-auto ${isLanding ? "opacity-0 motion-reduce:opacity-100" : "opacity-100"
          }`}
        draggable={false}
        onLoad={() => {
          window.dispatchEvent(new Event("resize"));
        }}
      />

      {/* L'effetto rimane montato anche dopo la fine */}
      {showGlass && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute left-1/2 top-1/2 z-10
            h-[190px] w-[230px] md:h-[230px] md:w-[300px]
            -translate-x-1/2
            transition-transform duration-[1100ms]
            ease-[cubic-bezier(0.22,1,0.36,1)]
            ${settled
              ? "-translate-y-1/2"
              : "translate-y-[calc(-50%+12px)]"
            }
          `}
        >
          <LiquidGlassLogo
            logo={logo}
            ending="logo"
            theme="light"
            logoSize={256}
            logoScale={0.9}
            finalLogoScale={finalScale}
            logoColor="original"
            tile={false}
            background="#ffffff"
            depth={2.3}
            dispersion={0.25}
            relief={0.55}
            caustics={2.3}
            highlights={2.6}
            bloom={1.9}
            dropStrength={1.6}
            decay={2.4}
            echoTint={0.2}
            speed={0.65}
            loop={false}
            style={{
              width: "100%",
              height: "100%",
              minHeight: 0,
              background: "transparent",
            }}
          />
        </div>
      )}
    </div>
  );
}



export function SiteHeader({
  onNavigate,
  logoIntro = false,
}: {
  onNavigate?: NavHandler;
  logoIntro?: boolean;
}) {

  const { t, lang } = useLang();

  const currentPath = useLocation({
    select: (location) => location.pathname,
  });
  const isLanding = currentPath === "/";
  const glass = useGlassInteractions();
  const { play } = useAudio();
  const [intro, setIntro] = useState(false);


  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const mobileMenuRef = useRef<HTMLDivElement>(null);

  // Chiude il menu premendo ESC o cliccando fuori.
  useEffect(() => {
    if (!mobileMenuOpen) return;

    const handleOutsideClick = (event: PointerEvent) => {
      if (
        mobileMenuRef.current &&
        !mobileMenuRef.current.contains(event.target as Node)
      ) {
        setMobileMenuOpen(false);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileMenuOpen(false);
      }
    };

    document.addEventListener("pointerdown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("pointerdown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [mobileMenuOpen]);



  const playRef = useRef(play);
  playRef.current = play;

  useEffect(() => {
    if (!logoIntro || logoIntroPlayed) return;
    logoIntroPlayed = true;
    setIntro(true);
    if (!introSwoosh.played) {
      introSwoosh.played = true;
      playRef.current("/sounds/SFX_Landing_Page_Initial_Magic.wav", Math.pow(10, -8 / 20));
    }
  }, [logoIntro]);



  const items = [
    { to: "/our-expertise", label: t("navFree"), mobileLabel: t("navWork") },

    { to: "/selected-work", label: lang === "it" ? "In evidenza" : "Selected work" },

    { to: "/about-us", label: t("navAbout") },
    { to: "/contact", label: t("navContact") },
  ];


  const popup = useContactPopup();
  const interactions = (to: string, extra?: (e: React.MouseEvent) => void) => ({
    "data-nav-key": to,
    onMouseMove: glass.onMouseMove,
    onMouseLeave: glass.onMouseLeave,
    onClick: (e: React.MouseEvent) => {
      if (window.innerWidth < 768) setMobileMenuOpen(false);
      glass.spin(e as React.MouseEvent<HTMLElement>);
      if (to === "/contact") {
        e.preventDefault();
        popup.open();
        return;
      }
      extra?.(e);
    },
  });

  return (
    <>
      <header className="relative z-50 flex items-center justify-between">

        <Link to="/" className="flex min-w-0 max-w-[42vw] flex-1 items-center md:max-w-none md:flex-none" aria-label="Sancin Audio">
          <LandingLogo enabled={logoIntro} isLanding={isLanding} />
        </Link>

        <nav className="hidden md:flex items-center gap-2 px-2 py-2 text-sm">
          {items.map((it) =>
            onNavigate ? (
              <a
                key={it.to}
                href={it.to}
                className="glass-nav px-7 py-[0.7rem]"
                {...interactions(it.to, onNavigate(it.to))}
              >
                <span>{it.label}</span>
              </a>
            ) : (
              <Link
                key={it.to}
                to={it.to}
                className="glass-nav px-7 py-[0.7rem]"
                {...interactions(it.to)}
              >
                <span>{it.label}</span>
              </Link>
            ),
          )}
        </nav>

        {/* Desktop — invariato */}
        <div className="hidden md:flex flex-col items-end gap-2 text-black">
          <LangToggle />
          <AudioToggle />
        </div>

        {/* Mobile — Audio, Language, Hamburger */}
        <div
          ref={mobileMenuRef}
          className="relative z-30 flex shrink-0 items-center gap-2 text-black md:hidden"
        >
          <div className="shrink-0">
            <AudioToggle />
          </div>

          <div className="shrink-0">
            <LangToggle />
          </div>

          <button
            type="button"
            aria-label={
              mobileMenuOpen
                ? lang === "it" ? "Chiudi menu" : "Close menu"
                : lang === "it" ? "Apri menu" : "Open menu"
            }
            aria-expanded={mobileMenuOpen}
            aria-controls="sancin-mobile-menu"
            onClick={() => setMobileMenuOpen((open) => !open)}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-black/10 bg-white/75 shadow-sm backdrop-blur-xl transition-all duration-300 hover:bg-white active:scale-95"
          >
            {mobileMenuOpen ? (
              <X size={22} strokeWidth={1.6} />
            ) : (
              <Menu size={22} strokeWidth={1.6} />
            )}
          </button>

          {/* Mobile dropdown — dark, rounded, custom iconography. */}
          <nav
            id="sancin-mobile-menu"
            aria-label={lang === "it" ? "Navigazione mobile" : "Mobile navigation"}
            aria-hidden={!mobileMenuOpen}
            className={`absolute right-0 top-full mt-3 w-[min(82vw,320px)]
              origin-top-right overflow-hidden rounded-[30px]
              border border-white/15 bg-[#1d1d1f]/95 p-[10px]
              shadow-[0_24px_70px_rgba(0,0,0,0.38)]
              backdrop-blur-[30px] backdrop-saturate-150
              transition-[opacity,transform,visibility] duration-[420ms]
              ease-[cubic-bezier(0.22,1,0.36,1)]
              motion-reduce:transition-none
              ${mobileMenuOpen
                ? "visible translate-y-0 scale-100 opacity-100 pointer-events-auto"
                : "invisible -translate-y-2 scale-[0.96] opacity-0 pointer-events-none"
              }`}
          >
            {items.map((it) => {
              const isCurrent = currentPath === it.to;
              const itemContent = (
                <>
                  <span className={`flex h-8 w-8 shrink-0 items-center justify-center transition-colors duration-200 ${isCurrent ? "text-white" : "text-[#c9c9cf] group-hover:text-white group-focus-visible:text-white"}`}>
                    <MobileNavIcon to={it.to} />
                  </span>
                  <span className="min-w-0 flex-1 truncate text-[17px] font-medium tracking-[-0.025em] leading-tight">
                    <MobileLabel
                      to={it.to}
                      label={it.label}
                      mobileLabel={it.mobileLabel}
                    />
                  </span>
                </>
              );
              const itemClass = `group flex min-h-[65px] w-full items-center gap-[17px]
                rounded-[23px] px-[17px] text-left text-white
                outline-none transition-[background-color,transform] duration-[250ms]
                ease-[cubic-bezier(0.22,1,0.36,1)]
                hover:bg-white/10 active:scale-[0.985] active:bg-white/15
                focus-visible:bg-white/10 focus-visible:ring-2 focus-visible:ring-white/40
                ${isCurrent ? "bg-white/10" : "bg-transparent"}`;

              return onNavigate ? (
                <a
                  key={it.to}
                  href={it.to}
                  className={itemClass}
                  aria-current={isCurrent ? "page" : undefined}
                  tabIndex={mobileMenuOpen ? 0 : -1}
                  {...interactions(it.to, onNavigate(it.to))}
                >
                  {itemContent}
                </a>
              ) : (
                <Link
                  key={it.to}
                  to={it.to}
                  className={itemClass}
                  aria-current={isCurrent ? "page" : undefined}
                  tabIndex={mobileMenuOpen ? 0 : -1}
                  {...interactions(it.to)}
                >
                  {itemContent}
                </Link>
              );
            })}
          </nav>
        </div>
      </header>
    </>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-16 md:mt-24 pt-6 border-t border-black/10 text-center">
      <p className="text-xs tracking-wide text-neutral-400">© Sancin Audio 2026</p>
    </footer>
  );
}

export function PageShell({ children, expertise = false }: { children: React.ReactNode; expertise?: boolean }) {
  return (
    <div className={expertise ? "expertise-page min-h-screen p-4 md:p-8" : "min-h-screen bg-[#e9e9e9] p-4 md:p-8"}>
      <div className={expertise ? "mx-auto max-w-none px-6 py-8 md:px-14 md:py-10 animate-page-morph" : "mx-auto max-w-none rounded-3xl bg-white px-6 py-8 md:px-14 md:py-10 shadow-sm animate-page-morph"}>
        <SiteHeader />
        {children}
        <SiteFooter />
      </div>
    </div>
  );
}
