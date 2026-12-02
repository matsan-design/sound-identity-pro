import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
    ArrowLeft,
    ArrowRight,
    Pause,
    Play,
    Volume2,
    VolumeX,
} from "lucide-react";
import { SiteHeader, SiteFooter } from "@/components/site-header";
import { useLang } from "@/lib/i18n";

export const Route = createFileRoute("/selected-work")({
    head: () => ({
        meta: [
            { title: "Selected Work | Sancin Audio" },
            {
                name: "description",
                content:
                    "Explore selected projects by Sancin Audio, including music production, sound design and audio for film, fashion and branded content.",
            },
        ],
    }),
    component: SelectedWork,
});

// Stessi otto progetti e stessi ID della versione precedente.
const portfolioVideos = [
    { title: "Giorgio Armani — Crossroads", youtubeId: "2UaJmfm5SR8" },
    { title: "NIKE x FC Inter", youtubeId: "BhWVXftU9nU" },
    { title: "Sun68 - Everyone, Everyday", youtubeId: "n4HsLpR3pRg" },
    { title: "Atelier Emé - Layers of Leisure", youtubeId: "9wnJl6PRKJk" },
    { title: "Adidas - The Sound of Altitude", youtubeId: "OJ-z4rzcapU" },
    { title: "Trigno — Insuperabile feat. Ermal Meta", youtubeId: "lxO2_G58vPs" },
    { title: "Chimera", youtubeId: "DzS7BJ9I6cg" },
    { title: "Leica — Time", youtubeId: "q4zPU5N4WPU" },
];

type YouTubePlayer = {
    playVideo: () => void;
    pauseVideo: () => void;
    mute: () => void;
    unMute: () => void;
    setVolume: (volume: number) => void;
    getCurrentTime: () => number;
    getDuration: () => number;
    getPlayerState: () => number;
    seekTo: (seconds: number, allowSeekAhead: boolean) => void;
    loadVideoById: (options: { videoId: string; startSeconds?: number }) => void;
    destroy: () => void;
};

type YouTubeAPI = {
    Player: new (
        element: HTMLElement,
        options: {
            videoId: string;
            playerVars: Record<string, string | number>;
            events: {
                onReady: (event: { target: YouTubePlayer }) => void;
                onStateChange: (event: { data: number }) => void;
                onError: (event: { data: number }) => void;
            };
        },
    ) => YouTubePlayer;
};

type YouTubeWindow = Window & {
    YT?: YouTubeAPI;
    onYouTubeIframeAPIReady?: () => void;
};

let youtubeAPIPromise: Promise<YouTubeAPI> | null = null;

function loadYouTubeAPI(): Promise<YouTubeAPI> {
    const w = window as YouTubeWindow;
    if (w.YT?.Player) return Promise.resolve(w.YT);
    if (youtubeAPIPromise) return youtubeAPIPromise;

    youtubeAPIPromise = new Promise<YouTubeAPI>((resolve, reject) => {
        const previous = w.onYouTubeIframeAPIReady;
        w.onYouTubeIframeAPIReady = () => {
            previous?.();
            if (w.YT?.Player) resolve(w.YT);
            else reject(new Error("YouTube API unavailable"));
        };

        if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
            const script = document.createElement("script");
            script.src = "https://www.youtube.com/iframe_api";
            script.async = true;
            script.onerror = () => {
                youtubeAPIPromise = null;
                reject(new Error("Unable to load YouTube API"));
            };
            document.head.appendChild(script);
        }
    });
    return youtubeAPIPromise;
}

function VideoThumbnail({
    id,
    alt = "",
    className = "",
}: {
    id: string;
    alt?: string;
    className?: string;
}) {
    return (
        <img
            src={`https://i.ytimg.com/vi/${id}/maxresdefault.jpg`}
            onError={(event) => {
                const img = event.currentTarget;
                if (img.src.endsWith("maxresdefault.jpg")) {
                    img.src = `https://i.ytimg.com/vi/${id}/sddefault.jpg`;
                } else if (img.src.endsWith("sddefault.jpg")) {
                    img.src = `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
                }
            }}
            alt={alt}
            draggable={false}
            loading="lazy"
            className={className}
        />
    );
}

const formatTime = (seconds: number) => {
    if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
    const s = Math.floor(seconds);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

const modulo = (value: number, length: number) =>
    ((value % length) + length) % length;

// Indice relativo sul cerchio. La posizione del carosello e' NON limitata a 0..7:
// passando dall'ultimo al primo, tutte le card scorrono in avanti senza tornare indietro.
function relativeSlot(index: number, position: number, length: number) {
    const base = index - position;
    return base + Math.round(-base / length) * length;
}

// Il player di ogni card visibile rimane montato anche quando diventa centrale:
// nessun cambio immediato fra un iframe laterale e uno centrale.
function CardVideo({
    index,
    videoId,
    onReady,
    onState,
    onError,
    onDispose,
}: {
    index: number;
    videoId: string;
    onReady: (index: number, player: YouTubePlayer) => void;
    onState: (index: number, state: number) => void;
    onError: (index: number) => void;
    onDispose: (index: number, player: YouTubePlayer) => void;
}) {
    const hostRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const host = hostRef.current;
        if (!host) return;
        let cancelled = false;
        let player: YouTubePlayer | null = null;

        void loadYouTubeAPI()
            .then((api) => {
                if (cancelled || !host.isConnected) return;
                const mount = document.createElement("div");
                mount.style.width = "100%";
                mount.style.height = "100%";
                host.appendChild(mount);

                player = new api.Player(mount, {
                    videoId,
                    playerVars: {
                        autoplay: 1,
                        mute: 1,
                        controls: 0,
                        playsinline: 1,
                        rel: 0,
                        fs: 0,
                        disablekb: 1,
                        enablejsapi: 1,
                        origin: window.location.origin,
                    },
                    events: {
                        onReady: (event) => {
                            if (cancelled) return;
                            event.target.mute();
                            onReady(index, event.target);
                        },
                        onStateChange: (event) => {
                            if (!cancelled) onState(index, event.data);
                        },
                        onError: () => {
                            if (!cancelled) onError(index);
                        },
                    },
                });
            })
            .catch(() => {
                if (!cancelled) onError(index);
            });

        return () => {
            cancelled = true;
            if (player) {
                onDispose(index, player);
                try { player.destroy(); } catch { /* unmounted by YouTube */ }
            }
            host.replaceChildren();
        };
    }, [index, videoId, onReady, onState, onError, onDispose]);

    return (
        <div
            ref={hostRef}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full [&_iframe]:pointer-events-none [&_iframe]:h-full [&_iframe]:w-full"
        />
    );
}

// Un secondo player, SEMPRE muto, rende lo sfondo vivo: non si limita
// ai colori della copertina, ma mostra il video in movimento e sfocato.
// Una verifica periodica sincronizza questo player con quello centrale.
function MovingAmbient({
    videoId,
    getMainPlayer,
}: {
    videoId: string;
    getMainPlayer: () => YouTubePlayer | undefined;
}) {
    const hostRef = useRef<HTMLDivElement>(null);
    const ambientRef = useRef<YouTubePlayer | null>(null);
    const loadedVideoRef = useRef(videoId);
    const latestVideoRef = useRef(videoId);
    latestVideoRef.current = videoId;
    const [revealed, setRevealed] = useState(false);

    // Il player dello sfondo viene creato UNA SOLA VOLTA: al cambio progetto
    // carica soltanto il nuovo filmato, evitando di ricreare l'iframe YouTube.
    useEffect(() => {
        const host = hostRef.current;
        if (!host) return;
        let cancelled = false;
        let player: YouTubePlayer | null = null;

        void loadYouTubeAPI()
            .then((api) => {
                if (cancelled || !host.isConnected) return;
                const mount = document.createElement("div");
                mount.style.width = "100%";
                mount.style.height = "100%";
                host.appendChild(mount);

                player = new api.Player(mount, {
                    videoId: loadedVideoRef.current,
                    playerVars: {
                        autoplay: 1,
                        mute: 1,
                        controls: 0,
                        playsinline: 1,
                        rel: 0,
                        fs: 0,
                        disablekb: 1,
                        enablejsapi: 1,
                        origin: window.location.origin,
                    },
                    events: {
                        onReady: ({ target }) => {
                            if (cancelled) return;
                            ambientRef.current = target;
                            target.mute();
                            const main = getMainPlayer();
                            let seconds = 0;
                            try { seconds = main?.getCurrentTime() ?? 0; } catch { /* not ready */ }

                            // Se il carosello è cambiato durante il caricamento,
                            // apri subito il progetto più recente.
                            if (loadedVideoRef.current !== latestVideoRef.current) {
                                loadedVideoRef.current = latestVideoRef.current;
                                target.loadVideoById({
                                    videoId: loadedVideoRef.current,
                                    startSeconds: Number.isFinite(seconds) ? seconds : 0,
                                });
                            } else {
                                if (Number.isFinite(seconds) && seconds > 0) {
                                    target.seekTo(seconds, true);
                                }
                                target.playVideo();
                            }
                        },
                        onStateChange: ({ data }) => {
                            if (!cancelled && data === 1) setRevealed(true);
                        },
                        onError: () => { /* copertina come fallback */ },
                    },
                });
            })
            .catch(() => { /* copertina come fallback */ });

        return () => {
            cancelled = true;
            if (ambientRef.current === player) ambientRef.current = null;
            try { player?.destroy(); } catch { /* YouTube already removed it */ }
            host.replaceChildren();
        };
    }, [getMainPlayer]);

    // Cambia filmato nel player già montato, partendo dal tempo del centrale.
    useEffect(() => {
        const ambient = ambientRef.current;
        if (!ambient || loadedVideoRef.current === videoId) return;
        setRevealed(false);
        loadedVideoRef.current = videoId;
        let seconds = 0;
        try { seconds = getMainPlayer()?.getCurrentTime() ?? 0; } catch { /* not ready */ }
        try {
            ambient.mute();
            ambient.loadVideoById({
                videoId,
                startSeconds: Number.isFinite(seconds) ? seconds : 0,
            });
        } catch { /* YouTube might still be loading */ }
    }, [videoId, getMainPlayer]);

    // Sincronizzazione più frequente: 200ms anziché 900ms.
    useEffect(() => {
        const timer = window.setInterval(() => {
            const ambient = ambientRef.current;
            const main = getMainPlayer();
            if (!ambient || !main) return;
            try {
                const mainState = main.getPlayerState();
                if (mainState === 1) {
                    if (ambient.getPlayerState() !== 1) ambient.playVideo();
                    const mainTime = main.getCurrentTime();
                    const delta = Math.abs(ambient.getCurrentTime() - mainTime);
                    if (Number.isFinite(delta) && delta > 0.5) {
                        ambient.seekTo(mainTime, true);
                    }
                } else if (mainState === 2 && ambient.getPlayerState() === 1) {
                    ambient.pauseVideo();
                }
            } catch { /* player loading a new video */ }
        }, 200);
        return () => window.clearInterval(timer);
    }, [getMainPlayer]);

    return (
        <div
            className={`pointer-events-none absolute inset-[-16%] transition-opacity duration-[180ms] ease-out ${revealed ? "opacity-100" : "opacity-0"}`}
            aria-hidden="true"
        >
            <div className="absolute inset-0 scale-[1.14] blur-[45px] saturate-[1.8] md:blur-[65px]">
                <div
                    className="absolute left-1/2 top-1/2 aspect-video -translate-x-1/2 -translate-y-1/2"
                    style={{ width: "max(120vw, 214vh)" }}
                >
                    <div ref={hostRef} className="h-full w-full [&_iframe]:h-full [&_iframe]:w-full" />
                </div>
            </div>
        </div>
    );
}

function SelectedWork() {
    const { lang } = useLang();
    const [position, setPosition] = useState(0);
    const [stageWidth, setStageWidth] = useState(1440);
    const [isPlaying, setIsPlaying] = useState(false);
    const [isMuted, setIsMuted] = useState(true);
    const [volume, setVolume] = useState(75);
    const [volumeOpen, setVolumeOpen] = useState(false);
    const [controlsVisible, setControlsVisible] = useState(false);
    const [playerReady, setPlayerReady] = useState(false);
    const [errorIds, setErrorIds] = useState<Set<number>>(() => new Set());
    const [currentTime, setCurrentTime] = useState(0);
    const [duration, setDuration] = useState(0);
    const [previousBackground, setPreviousBackground] = useState<string | null>(null);

    const stageRef = useRef<HTMLDivElement>(null);
    const volumeControlRef = useRef<HTMLDivElement>(null);
    const volumeCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const controlsHideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const controlsHoveredRef = useRef(false);
    const controlsFocusedRef = useRef(false);
    const playersRef = useRef<Map<number, YouTubePlayer>>(new Map());
    const positionRef = useRef(position);
    const activeIndexRef = useRef(0);
    const mutedRef = useRef(isMuted);
    const volumeRef = useRef(volume);

    const activeIndex = modulo(position, portfolioVideos.length);
    const activeVideo = portfolioVideos[activeIndex];
    positionRef.current = position;
    activeIndexRef.current = activeIndex;
    mutedRef.current = isMuted;
    volumeRef.current = volume;

    const getMainPlayer = useCallback(
        () => playersRef.current.get(activeIndexRef.current),
        [],
    );

    // Il volume parte dal 75%. Ricordiamo soltanto il mute esplicito
    // impostato dall'utente, anche quando torna su Selected Work.
    useEffect(() => {
        let userMuted = false;
        try {
            userMuted = window.localStorage.getItem("sancin:selected-work:muted") === "1";
        } catch { /* localStorage may be unavailable */ }
        mutedRef.current = userMuted;
        setIsMuted(userMuted);
    }, []);

    // Alcuni browser permettono di attivare l'audio solo dopo un gesto
    // dell'utente: riproviamo nell'interazione, senza sovrascrivere il mute.
    useEffect(() => {
        if (isMuted) return;
        const tryEnableSound = () => {
            const player = getMainPlayer();
            if (!player) return;
            try {
                player.setVolume(volumeRef.current);
                player.unMute();
            } catch { /* YouTube player not ready */ }
        };
        window.addEventListener("pointerdown", tryEnableSound, { passive: true });
        window.addEventListener("keydown", tryEnableSound);
        return () => {
            window.removeEventListener("pointerdown", tryEnableSound);
            window.removeEventListener("keydown", tryEnableSound);
        };
    }, [isMuted, getMainPlayer]);

    const clearControlsHide = useCallback(() => {
        if (controlsHideTimerRef.current !== null) {
            window.clearTimeout(controlsHideTimerRef.current);
            controlsHideTimerRef.current = null;
        }
    }, []);

    const scheduleControlsHide = useCallback(() => {
        clearControlsHide();
        if (controlsHoveredRef.current || controlsFocusedRef.current) return;
        controlsHideTimerRef.current = window.setTimeout(() => {
            setControlsVisible(false);
            controlsHideTimerRef.current = null;
        }, 2000);
    }, [clearControlsHide]);

    const revealControls = useCallback(() => {
        setControlsVisible(true);
        scheduleControlsHide();
    }, [scheduleControlsHide]);

    // Reset dei controlli quando cambia il video centrale e cleanup.
    useEffect(() => {
        controlsHoveredRef.current = false;
        controlsFocusedRef.current = false;
        clearControlsHide();
        setControlsVisible(false);
    }, [activeIndex, clearControlsHide]);

    useEffect(() => () => clearControlsHide(), [clearControlsHide]);

    const goTo = useCallback((index: number) => {
        const length = portfolioVideos.length;
        const currentPosition = positionRef.current;
        const currentIndex = modulo(currentPosition, length);
        const target = modulo(index, length);
        if (currentIndex === target) return;

        const delta = relativeSlot(target, currentPosition, length);
        const nextPosition = currentPosition + delta;
        positionRef.current = nextPosition;
        activeIndexRef.current = target;
        setPreviousBackground(portfolioVideos[currentIndex].youtubeId);
        setPosition(nextPosition);

        const nextPlayer = playersRef.current.get(target);
        setPlayerReady(Boolean(nextPlayer));
        setIsPlaying(Boolean(nextPlayer && nextPlayer.getPlayerState() === 1));
        setCurrentTime(nextPlayer?.getCurrentTime() ?? 0);
        setDuration(nextPlayer?.getDuration() ?? 0);
        try { nextPlayer?.playVideo(); } catch { /* player loading */ }
    }, []);

    const onCardReady = useCallback((index: number, player: YouTubePlayer) => {
        playersRef.current.set(index, player);
        try {
            player.setVolume(volumeRef.current);
            if (index === activeIndexRef.current && !mutedRef.current && volumeRef.current > 0) {
                player.unMute();
            } else {
                player.mute();
            }
            player.playVideo();
        } catch { /* autoplay may be blocked by browser */ }
        if (index === activeIndexRef.current) setPlayerReady(true);
    }, []);

    const onCardState = useCallback((index: number, state: number) => {
        if (state === 0) {
            if (index === activeIndexRef.current) {
                goTo(activeIndexRef.current + 1);
            } else {
                const player = playersRef.current.get(index);
                try {
                    player?.seekTo(0, true);
                    player?.playVideo();
                } catch { /* video unavailable */ }
            }
            return;
        }
        if (index === activeIndexRef.current) {
            if (state === 1) setIsPlaying(true);
            if (state === 2 || state === 3) setIsPlaying(false);
        }
    }, [goTo]);

    const onCardError = useCallback((index: number) => {
        setErrorIds((current) => new Set(current).add(index));
    }, []);

    const onCardDispose = useCallback((index: number, player: YouTubePlayer) => {
        if (playersRef.current.get(index) === player) {
            playersRef.current.delete(index);
        }
    }, []);

    useEffect(() => {
        const stage = stageRef.current;
        if (!stage) return;
        const resize = () => setStageWidth(stage.clientWidth);
        resize();
        const observer = new ResizeObserver(resize);
        observer.observe(stage);
        return () => observer.disconnect();
    }, []);

    // Tutte le card visibili riproducono il video, ma SOLO quella centrale
    // puo' avere l'audio. Le altre rimangono sempre silenziose.
    useEffect(() => {
        playersRef.current.forEach((player, index) => {
            try {
                player.setVolume(volume);
                if (index === activeIndex && !isMuted && volume > 0) player.unMute();
                else player.mute();
            } catch { /* iframe may not be ready */ }
        });
    }, [activeIndex, isMuted, volume]);

    useEffect(() => {
        const timer = window.setInterval(() => {
            const player = playersRef.current.get(activeIndexRef.current);
            if (!player) return;
            try {
                const nextDuration = player.getDuration();
                const nextTime = player.getCurrentTime();
                if (Number.isFinite(nextDuration)) setDuration(nextDuration);
                if (Number.isFinite(nextTime)) setCurrentTime(nextTime);
            } catch { /* loading */ }
        }, 400);
        return () => window.clearInterval(timer);
    }, []);

    const scheduleVolumeClose = useCallback(() => {
        if (volumeCloseTimerRef.current !== null) {
            window.clearTimeout(volumeCloseTimerRef.current);
        }
        volumeCloseTimerRef.current = window.setTimeout(() => {
            setVolumeOpen(false);
            volumeCloseTimerRef.current = null;
        }, 1000);
    }, []);

    useEffect(() => {
        if (volumeOpen) {
            scheduleVolumeClose();
        } else if (volumeCloseTimerRef.current !== null) {
            window.clearTimeout(volumeCloseTimerRef.current);
            volumeCloseTimerRef.current = null;
        }
        return () => {
            if (volumeCloseTimerRef.current !== null) {
                window.clearTimeout(volumeCloseTimerRef.current);
                volumeCloseTimerRef.current = null;
            }
        };
    }, [volumeOpen, scheduleVolumeClose]);

    useEffect(() => {
        if (!volumeOpen) return;
        const onOutside = (event: PointerEvent) => {
            if (!volumeControlRef.current?.contains(event.target as Node)) {
                setVolumeOpen(false);
            }
        };
        const onEscape = (event: KeyboardEvent) => {
            if (event.key === "Escape") setVolumeOpen(false);
        };
        document.addEventListener("pointerdown", onOutside);
        document.addEventListener("keydown", onEscape);
        return () => {
            document.removeEventListener("pointerdown", onOutside);
            document.removeEventListener("keydown", onEscape);
        };
    }, [volumeOpen]);

    const changeVolume = (value: number) => {
        const next = Math.max(0, Math.min(100, value));
        volumeRef.current = next;
        mutedRef.current = next === 0;
        setVolume(next);
        setIsMuted(next === 0);
        try {
            if (next === 0) window.localStorage.setItem("sancin:selected-work:muted", "1");
            else window.localStorage.removeItem("sancin:selected-work:muted");
        } catch { /* localStorage may be unavailable */ }
        const player = playersRef.current.get(activeIndexRef.current);
        if (player) {
            player.setVolume(next);
            if (next === 0) player.mute();
            else player.unMute();
        }
    };

    const togglePlayback = () => {
        const player = playersRef.current.get(activeIndex);
        if (!player) return;
        if (isPlaying) player.pauseVideo();
        else player.playVideo();
    };

    const compact = stageWidth < 680;
    // Questi sono i parametri per personalizzare le dimensioni.
    // Ogni card usa LA STESSA dimensione base: soltanto scale/transform cambiano.
    // Questo rende il cambio di card una vera transizione continua.
    const centerWidth = Math.min(1360, stageWidth * (compact ? 0.84 : 0.79));
    const centerHeight = centerWidth * 9 / 16;
    const stageHeight = centerHeight + (compact ? 32 : 80);
    const cardTransition =
        "transform 1050ms cubic-bezier(0.19,1,0.22,1), opacity 650ms ease, filter 1050ms ease";

    return (
        <div className="relative isolate min-h-screen overflow-hidden bg-[#c8c2b9] p-4 md:p-8">
            <style>{`
        @media (prefers-reduced-motion: reduce) {
          .sw-wheel-card { transition: none !important; }
          .sw-live-ambient { display: none !important; }
          .sw-player-controls { transition-duration: 0ms !important; }
        }
        @keyframes sw-poster-in {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        .sw-background-poster { animation: sw-poster-in 180ms ease-out both; }
        .sw-volume-range { accent-color: #171717; }
        .sw-progress-range { accent-color: #ffffff; }
        @media (hover: none) {
          .sw-player-controls {
            opacity: 1 !important;
            visibility: visible !important;
            pointer-events: auto !important;
            transform: translateY(0) !important;
          }
          .sw-active-card .sw-card-title-overlay { padding-bottom: 70px !important; }
        }
      `}</style>

            {/* Sfondo vivo: una seconda riproduzione del video attivo,
          sincronizzata circa ogni secondo, ingrandita e sfocata. */}
            <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden" aria-hidden="true">
                <VideoThumbnail
                    id={previousBackground ?? activeVideo.youtubeId}
                    className="absolute -inset-[15%] h-[130%] w-[130%] scale-110 object-cover blur-[48px] saturate-[1.85] opacity-90 md:blur-[68px]"
                />
                <VideoThumbnail
                    key={activeVideo.youtubeId}
                    id={activeVideo.youtubeId}
                    className="sw-background-poster absolute -inset-[15%] h-[130%] w-[130%] scale-110 object-cover blur-[48px] saturate-[1.85] opacity-95 md:blur-[68px]"
                />
                <div className="sw-live-ambient absolute inset-0">
                    <MovingAmbient
                        videoId={activeVideo.youtubeId}
                        getMainPlayer={getMainPlayer}
                    />
                </div>
                <div className="absolute inset-0 bg-white/15" />
            </div>

            <div className="relative z-10 mx-auto max-w-none rounded-[30px] border border-white/45 bg-white/20 px-3 py-8 shadow-[0_22px_85px_rgba(0,0,0,0.12)] backdrop-blur-[24px] md:px-10 md:py-10">
                <SiteHeader />

                <main className="mx-auto w-full max-w-[1850px] pb-10 pt-12 md:pb-20 md:pt-20">
                    <div className="relative z-10 mb-4 text-center md:mb-9">
                        <h1 className="expertise-heading font-bold leading-[1.02] tracking-tight text-black">
                            {lang === "it" ? "In evidenza" : "Selected Work"}
                        </h1>
                        <p className="mt-4 text-base text-neutral-700 md:text-lg">
                            {lang === "it" ? "Una selezione dei nostri progetti." : "Explore some of our projects."}
                        </p>
                    </div>

                    <section aria-label={lang === "it" ? "Portfolio video" : "Video portfolio"}>
                        <div
                            ref={stageRef}
                            tabIndex={0}
                            aria-label={lang === "it" ? "Carosello dei progetti" : "Project carousel"}
                            onFocusCapture={() => {
                                controlsFocusedRef.current = true;
                                clearControlsHide();
                                setControlsVisible(true);
                            }}
                            onBlurCapture={(event) => {
                                const next = event.relatedTarget;
                                if (!next || !event.currentTarget.contains(next as Node)) {
                                    controlsFocusedRef.current = false;
                                    scheduleControlsHide();
                                }
                            }}
                            onKeyDown={(event) => {
                                if (event.target !== event.currentTarget) return;
                                if (event.key === "ArrowLeft") { event.preventDefault(); goTo(activeIndex - 1); }
                                if (event.key === "ArrowRight") { event.preventDefault(); goTo(activeIndex + 1); }
                            }}
                            className="relative mx-auto w-full outline-none [perspective:1600px] focus-visible:ring-2 focus-visible:ring-black/30"
                            style={{ height: stageHeight }}
                        >
                            {portfolioVideos.map((video, index) => {
                                const offset = relativeSlot(index, position, portfolioVideos.length);
                                const distance = Math.abs(offset);
                                const active = distance === 0;
                                const visible = distance <= (compact ? 1 : 2);
                                const direction = Math.sign(offset);

                                // La ruota usa SEMPRE width/height costanti: da laterale a
                                // centrale cambiano posizione, scala, rotazione e profondita'.
                                const scale = active ? 1 : distance === 1 ? (compact ? 0.72 : 0.70) : 0.53;
                                const x = active ? 0 : direction * stageWidth * (
                                    distance === 1 ? (compact ? 0.49 : 0.43) : 0.68
                                );
                                const y = active ? 0 : distance === 1 ? 5 : -centerHeight * 0.19;
                                const rotate = active ? 0 : -direction * (distance === 1 ? 27 : 39);
                                const z = active ? 80 : distance === 1 ? -110 : -260;

                                return (
                                    <div
                                        key={video.youtubeId}
                                        className={`sw-wheel-card absolute left-1/2 top-1/2 ${active ? "sw-active-card" : ""}`}
                                        onPointerEnter={active ? (event) => {
                                            if (event.pointerType === "mouse" || event.pointerType === "pen") revealControls();
                                        } : undefined}
                                        onPointerMove={active ? (event) => {
                                            if (event.pointerType === "mouse" || event.pointerType === "pen") revealControls();
                                        } : undefined}
                                        onPointerDown={active ? revealControls : undefined}
                                        onPointerLeave={active ? scheduleControlsHide : undefined}
                                        onFocusCapture={active ? () => {
                                            controlsFocusedRef.current = true;
                                            clearControlsHide();
                                            setControlsVisible(true);
                                        } : undefined}
                                        onBlurCapture={active ? (event) => {
                                            const next = event.relatedTarget;
                                            if (!next || !event.currentTarget.contains(next as Node)) {
                                                controlsFocusedRef.current = false;
                                                scheduleControlsHide();
                                            }
                                        } : undefined}
                                        style={{
                                            width: centerWidth,
                                            height: centerHeight,
                                            transform: `translate(-50%, -50%) translate3d(${x}px,${y}px,${z}px) rotateY(${rotate}deg) scale(${scale})`,
                                            opacity: visible ? (distance === 2 ? 0.82 : 1) : 0,
                                            filter: visible ? "none" : "blur(5px)",
                                            zIndex: active ? 30 : 20 - distance,
                                            transformStyle: "preserve-3d",
                                            backfaceVisibility: "hidden",
                                            pointerEvents: visible ? "auto" : "none",
                                            transition: cardTransition,
                                        }}
                                    >
                                        <div
                                            className={`relative h-full w-full overflow-hidden rounded-[22px] border border-white/60 bg-[#131313] shadow-[0_28px_75px_rgba(0,0,0,0.30)] md:rounded-[34px] ${active ? "shadow-[0_35px_100px_rgba(0,0,0,0.34)]" : ""}`}
                                        >
                                            <VideoThumbnail
                                                id={video.youtubeId}
                                                className="absolute inset-0 h-full w-full object-cover"
                                            />
                                            {visible && (
                                                <CardVideo
                                                    index={index}
                                                    videoId={video.youtubeId}
                                                    onReady={onCardReady}
                                                    onState={onCardState}
                                                    onError={onCardError}
                                                    onDispose={onCardDispose}
                                                />
                                            )}

                                            {/* Ogni card ha lo stesso titolo Glass, anche durante il movimento. */}
                                            <div className={`sw-card-title-overlay pointer-events-none absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/55 via-black/15 to-transparent px-3 pt-12 transition-[padding] duration-300 md:px-5 md:pt-20 ${active && controlsVisible ? "pb-[65px] md:pb-[76px]" : "pb-3 md:pb-5"}`}>
                                                <div className="inline-flex max-w-full rounded-[14px] border border-white/30 bg-white/20 px-3 py-1.5 text-white shadow-lg backdrop-blur-xl backdrop-saturate-150 md:rounded-[17px] md:px-4 md:py-2">
                                                    <span className="truncate text-[11px] font-semibold drop-shadow-sm md:text-base">
                                                        {video.title}
                                                    </span>
                                                </div>
                                            </div>

                                            {/* Player controls: overlay bottom of the active video. */}
                                            {active && !errorIds.has(index) && (
                                                <div
                                                    className={`sw-player-controls absolute inset-x-3 bottom-3 z-30 mx-auto flex h-[40px] w-[calc(100%-24px)] max-w-[980px] items-center gap-2 rounded-full border border-white/60 bg-white/55 px-2 shadow-[0_12px_38px_rgba(0,0,0,0.18)] backdrop-blur-2xl backdrop-saturate-150 transition-[opacity,transform,visibility] duration-500 ease-out md:inset-x-5 md:bottom-5 md:h-[44px] md:w-[calc(100%-40px)] md:gap-4 md:px-4 ${controlsVisible ? "visible translate-y-0 opacity-100 pointer-events-auto" : "invisible translate-y-2 opacity-0 pointer-events-none"}`}
                                                    onPointerEnter={() => {
                                                        controlsHoveredRef.current = true;
                                                        clearControlsHide();
                                                    }}
                                                    onPointerLeave={() => {
                                                        controlsHoveredRef.current = false;
                                                        scheduleControlsHide();
                                                    }}
                                                    onPointerDown={() => {
                                                        controlsHoveredRef.current = true;
                                                        clearControlsHide();
                                                    }}
                                                    onPointerUp={() => {
                                                        controlsHoveredRef.current = true;
                                                        clearControlsHide();
                                                    }}
                                                >
                                                    <div className="flex shrink-0 items-center gap-0.5 md:gap-1.5">
                                                        <button
                                                            type="button"
                                                            onClick={() => goTo(activeIndex - 1)}
                                                            aria-label={lang === "it" ? "Video precedente" : "Previous video"}
                                                            className="flex h-7 w-7 items-center justify-center rounded-full text-black transition hover:bg-white/55 active:scale-95 md:h-8 md:w-8"
                                                        >
                                                            <ArrowLeft size={17} />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={togglePlayback}
                                                            disabled={!playerReady}
                                                            aria-label={isPlaying ? (lang === "it" ? "Pausa" : "Pause") : (lang === "it" ? "Riproduci" : "Play")}
                                                            className="flex h-7 w-7 items-center justify-center rounded-full bg-black/85 text-white transition hover:bg-black active:scale-95 disabled:opacity-40 md:h-8 md:w-8"
                                                        >
                                                            {isPlaying ? <Pause size={15} fill="currentColor" /> : <Play size={15} fill="currentColor" />}
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => goTo(activeIndex + 1)}
                                                            aria-label={lang === "it" ? "Video successivo" : "Next video"}
                                                            className="flex h-7 w-7 items-center justify-center rounded-full text-black transition hover:bg-white/55 active:scale-95 md:h-8 md:w-8"
                                                        >
                                                            <ArrowRight size={17} />
                                                        </button>
                                                    </div>

                                                    <div className="flex min-w-0 flex-1 items-center gap-2 rounded-full border border-white/35 bg-black/70 px-2.5 py-1 md:gap-3 md:px-4">
                                                        <input
                                                            type="range"
                                                            min={0}
                                                            max={Math.max(1, duration)}
                                                            step={0.1}
                                                            value={Math.min(currentTime, Math.max(1, duration))}
                                                            disabled={!playerReady || duration <= 0}
                                                            onChange={(event) => {
                                                                const time = Number(event.currentTarget.value);
                                                                setCurrentTime(time);
                                                                playersRef.current.get(activeIndex)?.seekTo(time, true);
                                                            }}
                                                            aria-label={lang === "it" ? "Avanzamento video" : "Video progress"}
                                                            className="sw-progress-range h-1 min-w-0 flex-1 cursor-pointer disabled:cursor-default"
                                                        />
                                                        <span className="shrink-0 whitespace-nowrap text-[9px] tabular-nums text-white/80 md:text-[10px]">
                                                            {formatTime(currentTime)} / {formatTime(duration)}
                                                        </span>
                                                    </div>

                                                    <div ref={volumeControlRef} className="relative shrink-0">
                                                        <button
                                                            type="button"
                                                            onClick={() => setVolumeOpen((open) => !open)}
                                                            aria-label={lang === "it" ? "Regola volume" : "Adjust volume"}
                                                            aria-expanded={volumeOpen}
                                                            aria-controls="sw-volume-slider"
                                                            className="flex h-8 w-8 items-center justify-center rounded-full text-black transition hover:bg-white/55 active:scale-95"
                                                        >
                                                            {isMuted || volume === 0 ? <VolumeX size={19} /> : <Volume2 size={19} />}
                                                        </button>

                                                        <div
                                                            id="sw-volume-slider"
                                                            onPointerDown={() => {
                                                                if (volumeCloseTimerRef.current !== null) {
                                                                    window.clearTimeout(volumeCloseTimerRef.current);
                                                                    volumeCloseTimerRef.current = null;
                                                                }
                                                            }}
                                                            onPointerUp={scheduleVolumeClose}
                                                            onPointerCancel={scheduleVolumeClose}
                                                            onKeyDown={scheduleVolumeClose}
                                                            className={`absolute bottom-full right-0 mb-3 flex w-[58px] flex-col items-center gap-2 rounded-2xl border border-white/70 bg-white/85 px-2 py-3 shadow-[0_18px_45px_rgba(0,0,0,0.18)] backdrop-blur-2xl transition-all duration-300 ease-out ${volumeOpen
                                                                ? "visible translate-y-0 scale-100 opacity-100"
                                                                : "invisible translate-y-2 scale-95 opacity-0 pointer-events-none"
                                                                }`}
                                                        >
                                                            <Volume2 size={16} className="shrink-0 text-black" aria-hidden="true" />
                                                            <input
                                                                type="range"
                                                                min={0}
                                                                max={100}
                                                                step={1}
                                                                value={isMuted ? 0 : volume}
                                                                onChange={(event) => {
                                                                    changeVolume(Number(event.currentTarget.value));
                                                                    scheduleVolumeClose();
                                                                }}
                                                                tabIndex={volumeOpen ? 0 : -1}
                                                                aria-label={lang === "it" ? "Volume video" : "Video volume"}
                                                                className="sw-volume-range h-[105px] w-4 cursor-pointer"
                                                                style={{ writingMode: "vertical-lr", direction: "rtl" }}
                                                            />
                                                            <span className="shrink-0 text-center text-[10px] tabular-nums text-black/75">
                                                                {isMuted ? 0 : volume}%
                                                            </span>
                                                        </div>
                                                    </div>
                                                </div>
                                            )}

                                            {active && errorIds.has(index) && (
                                                <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-black/75 p-5 text-center text-white">
                                                    <span className="text-sm">
                                                        {lang === "it" ? "Questo video non puo' essere riprodotto qui." : "This video cannot be played here."}
                                                    </span>
                                                    <a
                                                        href={`https://www.youtube.com/watch?v=${video.youtubeId}`}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="pointer-events-auto rounded-full bg-white px-4 py-2 text-xs font-semibold text-black"
                                                    >
                                                        {lang === "it" ? "Guarda su YouTube" : "Watch on YouTube"}
                                                    </a>
                                                </div>
                                            )}

                                            {!active && visible && (
                                                <button
                                                    type="button"
                                                    onClick={() => goTo(index)}
                                                    aria-label={`${lang === "it" ? "Apri" : "Open"} ${video.title}`}
                                                    className="absolute inset-0 z-20 cursor-pointer rounded-[inherit] focus-visible:outline focus-visible:outline-4 focus-visible:outline-white"
                                                />
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>


                    </section>
                </main>
                <SiteFooter />
            </div>
        </div>
    );
}
