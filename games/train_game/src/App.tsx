import {
  Armchair,
  ArrowDownToLine,
  ArrowUpFromLine,
  BedDouble,
  ChevronDown,
  ChevronUp,
  Clock,
  Coins,
  Flashlight,
  LogOut,
  Palmtree,
  Play,
  RotateCcw,
  Shield,
  TrainFront,
  Waves,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import menuSplashImg from './assets/images/crossing_menu_splash_1796461495750.jpg';
import { DispatcherPcModal } from './components/DispatcherPcModal';
import { PauseMenuModal } from './components/PauseMenuModal';
import { formatAugustDate } from './game/calendar';
import { EngineCallbacks, GameEngine } from './game/GameEngine';
import { loadGameModelCatalog } from './game/GameModelAssets';
import { getUiText, loadSavedLanguage, saveLanguagePreference } from './game/i18n';
import {
  clearSavedProgress,
  createInitialSaveState,
  loadGameProgress,
  saveGameProgress,
} from './game/saveManager';
import { formatInGameTime, localizeTrainCode } from './game/schedule';
import {
  DispatcherMessage,
  GameHudSnapshot,
  GameStats,
  Language,
  SaveState,
  UpgradeCategory,
  WEEKDAY_NAMES,
  WEEKDAY_NAMES_EN,
} from './game/types';

type ActiveModal = 'none' | 'pc' | 'pause';

interface DocumentModalData {
  title: string;
  subtitle?: string;
  body: string;
  variant: 'warning' | 'eerie' | 'calendar';
}

function formatEtaGameMinutes(mins: number, nowText: string, hText: string, mText: string): string {
  if (mins <= 2) return nowText;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h > 0) return `~${h} ${hText} ${m} ${mText}`;
  return `~${m} ${mText}`;
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [savedOnLaunch] = useState<SaveState | null>(() => loadGameProgress());
  const [language, setLanguage] = useState<Language>(() => loadSavedLanguage());
  const [started, setStarted] = useState(false);
  const [activeModal, setActiveModal] = useState<ActiveModal>('none');
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [volume, setVolume] = useState(0.7);
  const [sensitivity, setSensitivity] = useState(0.0024);
  const [hud, setHud] = useState<GameHudSnapshot | null>(null);
  const [messages, setMessages] = useState<DispatcherMessage[]>([]);
  const [sleepBanner, setSleepBanner] = useState<string | null>(null);
  const [documentModal, setDocumentModal] = useState<DocumentModalData | null>(null);
  const [screamerFlash, setScreamerFlash] = useState<'none' | 'babayka' | 'pennywise'>('none');
  const [firedState, setFiredState] = useState<{ stats: GameStats; dayCount: number } | null>(null);
  const [splashImgError, setSplashImgError] = useState(false);

  const t = getUiText(language);

  const pushMessage = useCallback((msg: DispatcherMessage) => {
    setMessages((prev) => [msg, ...prev].slice(0, 3));
  }, []);

  useEffect(() => {
    if (messages.length === 0) return;
    const timer = window.setInterval(() => {
      const now = Date.now();
      setMessages((prev) => prev.filter((m) => now - m.timestamp < 6500));
    }, 1000);
    return () => clearInterval(timer);
  }, [messages.length]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const initialState = savedOnLaunch ?? createInitialSaveState();
    let cancelled = false;
    let engine: GameEngine | null = null;
    const callbacks: EngineCallbacks = {
        onHudUpdate: (snapshot) => setHud(snapshot),
        onMessage: (msg) => pushMessage(msg),
        onOpenMonitorModal: () => setActiveModal('pc'),
        onOpenDocumentModal: (doc) => setDocumentModal(doc),
        onScreamerFlash: (kind = 'babayka') => {
          setScreamerFlash(kind);
          window.setTimeout(() => setScreamerFlash('none'), kind === 'pennywise' ? 900 : 650);
        },
        onFiredGameOver: (stats, dayCount) => {
          setDocumentModal(null);
          setActiveModal('none');
          setFiredState({ stats, dayCount });
        },
        onSleepTransition: (summary) => {
          setSleepBanner(summary);
          window.setTimeout(() => setSleepBanner(null), 3200);
        },
      };
    void loadGameModelCatalog()
      .catch((error: unknown) => {
        console.warn('Character assets could not be loaded; using the built-in character fallback.', error);
        return {};
      })
      .then((characterModels) => {
        if (cancelled) return;
        engine = new GameEngine(
          container,
          initialState,
          callbacks,
          loadSavedLanguage(),
          characterModels,
        );
        engine.setPaused(true);
        engineRef.current = engine;
      });

    return () => {
      cancelled = true;
      engine?.dispose();
      engineRef.current = null;
    };
  }, [pushMessage, savedOnLaunch]);

  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.setPaused(
      !started || activeModal !== 'none' || Boolean(documentModal) || Boolean(firedState),
    );
    engine.setPausePanorama(false);
  }, [started, activeModal, documentModal, firedState]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!started) return;
      if (e.code === 'Tab' || e.code === 'KeyB') {
        e.preventDefault();
        setActiveModal((m) => (m === 'pc' ? 'none' : 'pc'));
      } else if (e.code === 'KeyH') {
        setDockCollapsed((c) => !c);
      } else if (e.code === 'Escape') {
        setActiveModal((m) => (m === 'none' ? 'pause' : 'none'));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [started]);

  const handleStartNewOrContinue = (fresh: boolean) => {
    const engine = engineRef.current;
    if (!engine) return;
    if (fresh) {
      clearSavedProgress();
      const freshState = createInitialSaveState();
      saveGameProgress(freshState);
      engine.resetWithState(freshState);
    }
    setStarted(true);
    engine.setPaused(false);
    engine.requestPointerLock();
  };

  const handleLanguageChange = (nextLang: Language) => {
    setLanguage(nextLang);
    saveLanguagePreference(nextLang);
    engineRef.current?.setLanguage(nextLang);
  };

  const handleBuyUpgrade = (cat: UpgradeCategory) => {
    engineRef.current?.buyUpgrade(cat);
  };

  const handleVolumeChange = (v: number) => {
    setVolume(v);
    engineRef.current?.setVolume(v);
  };

  const handleSensitivityChange = (s: number) => {
    setSensitivity(s);
    engineRef.current?.setMouseSensitivity(s);
  };

  const handleSave = () => {
    engineRef.current?.saveNow();
  };

  const handleLoad = () => {
    const loaded = loadGameProgress();
    if (loaded && engineRef.current) {
      engineRef.current.resetWithState(loaded);
      pushMessage({
        id: `${Date.now()}`,
        text: language === 'en' ? 'Save loaded.' : 'Сохранение загружено.',
        tone: 'success',
        timestamp: Date.now(),
      });
      setActiveModal('none');
    }
  };

  const handleResetNewGame = () => {
    clearSavedProgress();
    const fresh = createInitialSaveState();
    saveGameProgress(fresh);
    engineRef.current?.resetWithState(fresh);
    setFiredState(null);
    setDocumentModal(null);
    pushMessage({
      id: `${Date.now()}`,
      text: language === 'en' ? 'Started a new dispatcher career.' : 'Начата новая карьера диспетчера.',
      tone: 'info',
      timestamp: Date.now(),
    });
    setActiveModal('none');
  };

  const barrierStateLabel = hud
    ? hud.barrierProgress > 0.92
      ? t.barrierStates.closed
      : hud.barrierProgress < 0.08
        ? t.barrierStates.open
        : hud.barrierDown
          ? t.barrierStates.closing
          : t.barrierStates.raising
    : t.barrierStates.open;

  const launchDays = language === 'en' ? WEEKDAY_NAMES_EN : WEEKDAY_NAMES;

  return (
    <div className="relative w-full h-full overflow-hidden bg-zinc-950">
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {screamerFlash === 'babayka' && (
        <div className="fixed inset-0 z-40 pointer-events-none bg-red-950/65 border-[12px] border-red-700/80 transition-opacity" />
      )}
      {screamerFlash === 'pennywise' && (
        <div className="fixed inset-0 z-40 pointer-events-none flex items-center justify-center bg-black/80 border-[16px] border-red-700">
          <svg
            viewBox="0 0 240 240"
            className="w-[62vmin] h-[62vmin] drop-shadow-[0_0_32px_rgba(220,38,38,0.9)]"
            aria-hidden="true"
          >
            {/* Pale white clown head */}
            <ellipse cx="120" cy="122" rx="74" ry="90" fill="#f5f5f4" />
            {/* Wild orange hair tufts */}
            <circle cx="48" cy="92" r="28" fill="#ea580c" />
            <circle cx="192" cy="92" r="28" fill="#ea580c" />
            <circle cx="62" cy="54" r="22" fill="#dc2626" />
            <circle cx="178" cy="54" r="22" fill="#dc2626" />
            {/* Glowing red demon eyes */}
            <ellipse cx="88" cy="98" rx="18" ry="12" fill="#09090b" />
            <ellipse cx="152" cy="98" rx="18" ry="12" fill="#09090b" />
            <circle cx="88" cy="98" r="7" fill="#ef4444" />
            <circle cx="152" cy="98" r="7" fill="#ef4444" />
            {/* Crimson vertical clown streaks */}
            <path d="M88 68 L88 144" stroke="#dc2626" strokeWidth="7" strokeLinecap="round" />
            <path d="M152 68 L152 144" stroke="#dc2626" strokeWidth="7" strokeLinecap="round" />
            {/* Red clown nose */}
            <circle cx="120" cy="126" r="15" fill="#dc2626" />
            {/* Gaping jagged-toothed screamer mouth */}
            <ellipse cx="120" cy="172" rx="44" ry="30" fill="#1a0305" stroke="#dc2626" strokeWidth="8" />
            <polygon points="86,152 94,174 102,152" fill="#fef3c7" />
            <polygon points="103,148 111,175 119,148" fill="#fef3c7" />
            <polygon points="121,148 129,175 137,148" fill="#fef3c7" />
            <polygon points="138,152 146,174 154,152" fill="#fef3c7" />
            <polygon points="94,192 102,174 110,194" fill="#fef3c7" />
            <polygon points="112,195 120,174 128,195" fill="#fef3c7" />
            <polygon points="130,194 138,174 146,192" fill="#fef3c7" />
          </svg>
        </div>
      )}

      {sleepBanner && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 backdrop-blur-md transition-opacity">
          <div className="text-center max-w-md px-6">
            <div className="font-display text-3xl sm:text-4xl text-amber-200 tracking-wide">
              {t.wakeUpTitle}
            </div>
            <div className="my-3 mx-auto w-40 flex items-center gap-2">
              <div className="h-px flex-1 bg-gradient-to-r from-transparent to-amber-200/45" />
              <svg className="w-2.5 h-2.5 text-amber-200/80 shrink-0" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                <path d="M8 0L10.2 5.8L16 8L10.2 10.2L8 16L5.8 10.2L0 8L5.8 5.8Z" />
              </svg>
              <div className="h-px flex-1 bg-gradient-to-l from-transparent to-amber-200/45" />
            </div>
            <p className="text-sm text-slate-300">{sleepBanner}</p>
          </div>
        </div>
      )}

      {(!started || activeModal === 'pause') && (
        <div
          className="fixed inset-0 z-30 pointer-events-none select-none overflow-hidden"
          style={{
            background:
              'radial-gradient(circle at 60% 45%, #3b2d23 0%, #1d2636 45%, #090b10 100%)',
          }}
          aria-hidden="true"
        >
          {!splashImgError && (
            <img
              src={menuSplashImg}
              alt=""
              referrerPolicy="no-referrer"
              onError={() => setSplashImgError(true)}
              className="w-full h-full object-cover object-center"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-b from-zinc-950/60 via-zinc-950/45 to-zinc-950/80" />
        </div>
      )}

      {!started && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/25 p-4">
          <div className="w-full max-w-lg max-h-[92vh] overflow-y-auto hud-glass-strong rounded-2xl p-6 sm:p-8">
            <div className="flex items-center justify-between gap-3">
              <div className="text-xs font-medium text-amber-200/90 tracking-wide">
                {t.subtitle}
              </div>
              <div className="flex items-center gap-1 bg-black/35 border border-white/12 rounded-lg p-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => handleLanguageChange('ru')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold hud-btn-transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/70 ${
                    language === 'ru'
                      ? 'bg-gradient-to-r from-[#f3d488] to-[#e4ba63] text-slate-950 shadow-sm'
                      : 'text-slate-300 hover:text-white hover:bg-white/10'
                  }`}
                >
                  RU
                </button>
                <button
                  type="button"
                  onClick={() => handleLanguageChange('en')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold hud-btn-transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/70 ${
                    language === 'en'
                      ? 'bg-gradient-to-r from-[#f3d488] to-[#e4ba63] text-slate-950 shadow-sm'
                      : 'text-slate-300 hover:text-white hover:bg-white/10'
                  }`}
                >
                  EN
                </button>
              </div>
            </div>

            <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-50 mt-2 tracking-wide">
              {t.title}
            </h1>

            <div className="my-3.5 flex items-center gap-2.5">
              <div className="h-px flex-1 bg-gradient-to-r from-amber-200/35 to-transparent" />
              <svg className="w-2.5 h-2.5 text-amber-200/75 shrink-0" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                <path d="M8 0L10.2 5.8L16 8L10.2 10.2L8 16L5.8 10.2L0 8L5.8 5.8Z" />
              </svg>
              <div className="h-px flex-1 bg-gradient-to-l from-amber-200/35 to-transparent" />
            </div>

            <p className="text-sm text-slate-200/90 leading-relaxed">
              {t.introDesc}
            </p>

            <div className="mt-4 pt-3.5 border-t border-white/10 text-xs text-slate-300/80 space-y-1.5">
              <div>{t.introCycles}</div>
              <div>{t.introControls}</div>
            </div>

            <div className="mt-6">
              {savedOnLaunch ? (
                <button
                  type="button"
                  onClick={() => handleStartNewOrContinue(false)}
                  className="w-full min-h-[46px] flex items-center justify-center gap-2.5 px-5 py-3 rounded-xl bg-gradient-to-r from-[#f3d488] via-[#f7e1a6] to-[#e4ba63] hover:brightness-105 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.985] border border-amber-100/60 text-slate-950 font-semibold text-sm shadow-[0_8px_24px_rgba(243,212,136,0.28)] hud-btn-transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200"
                >
                  <Play className="w-4 h-4 fill-current shrink-0" />
                  <span className="truncate">
                    {t.continueBtn} ({formatAugustDate(savedOnLaunch.dayCount, language)},{' '}
                    {launchDays[savedOnLaunch.dayCount % 7]},{' '}
                    {formatInGameTime(savedOnLaunch.timeSec)} ·{' '}
                    {savedOnLaunch.money.toLocaleString(language === 'en' ? 'en-US' : 'ru-RU')} ₽)
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleStartNewOrContinue(false)}
                  className="w-full min-h-[46px] flex items-center justify-center gap-2.5 px-5 py-3 rounded-xl bg-gradient-to-r from-[#f3d488] via-[#f7e1a6] to-[#e4ba63] hover:brightness-105 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.985] border border-amber-100/60 text-slate-950 font-semibold text-sm shadow-[0_8px_24px_rgba(243,212,136,0.28)] hud-btn-transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200"
                >
                  <Play className="w-4 h-4 fill-current shrink-0" />
                  <span>{t.startBtn}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {started && hud && (
        <>
          {activeModal !== 'pause' && (
            <>
          {/* Minimal Stylized Game HUD Top Bar — or HP duel bars during Race Against Death */}
          {hud.cheats.deathRace ? (
            <div className="fixed top-3 left-3 right-3 z-20 flex items-start justify-between gap-3 pointer-events-none">
              <div className="hud-glass rounded-xl px-3 sm:px-3.5 py-2 w-40 sm:w-52">
                <div className="flex items-center justify-between text-xs font-semibold mb-1.5">
                  <span className="text-slate-100 tracking-wide">{t.playerHpLabel}</span>
                  <span className="font-mono-tabular text-emerald-300">
                    {hud.playerHp} / 100
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-white/12 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-150 ${
                      hud.playerHp > 50
                        ? 'bg-emerald-400'
                        : hud.playerHp > 25
                          ? 'bg-amber-400'
                          : 'bg-rose-500'
                    }`}
                    style={{ width: `${Math.max(0, Math.min(100, hud.playerHp))}%` }}
                  />
                </div>
              </div>

              <div className="hud-glass rounded-xl px-3 sm:px-3.5 py-2 w-44 sm:w-56 border-rose-300/25">
                <div className="flex items-center justify-between text-xs font-semibold mb-1.5">
                  <span className="text-rose-200 tracking-wide truncate pr-2">
                    {t.ninjaHpLabel}
                    {hud.ninjasTotal > 1 ? ` · ${hud.ninjasAlive}/${hud.ninjasTotal}` : ''}
                  </span>
                  <span className="font-mono-tabular text-rose-300 shrink-0">
                    {hud.ninjaHp} / {hud.ninjaMaxHp}
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-white/12 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-rose-500 to-red-400 transition-all duration-150"
                    style={{
                      width: `${Math.max(0, Math.min(100, (hud.ninjaHp / Math.max(1, hud.ninjaMaxHp)) * 100))}%`,
                    }}
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="fixed top-2.5 sm:top-3 left-2.5 sm:left-3 right-2.5 sm:right-3 z-20 flex items-start justify-start gap-2 sm:gap-3 pointer-events-none">
              <div className="pointer-events-auto hud-glass rounded-xl px-3 sm:px-3.5 py-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-[13px] max-w-[calc(100vw-1.5rem)]">
                <span className="font-medium text-slate-100 whitespace-nowrap">
                  {hud.location === 'sochi'
                    ? `${formatAugustDate(hud.dayCount, language)} · ${t.sochiTitle}`
                    : hud.location === 'cellar'
                      ? `${formatAugustDate(hud.dayCount, language)} · ${t.cellarTitle}`
                      : `${formatAugustDate(hud.dayCount, language)} · ${hud.dayName}`}
                </span>
                <span className="h-3 w-px bg-white/15 shrink-0" aria-hidden="true" />
                <span className="inline-flex items-center gap-1 font-mono-tabular font-semibold text-amber-200 whitespace-nowrap">
                  <Clock className="w-3.5 h-3.5 text-amber-300/90 shrink-0" />
                  {hud.formattedTime}
                </span>
                {hud.location !== 'cellar' && (
                  <span className="hidden sm:inline text-slate-300/80 text-xs whitespace-nowrap">
                    {hud.location === 'station' && hud.isWeekend ? `${t.dayOff} · ` : ''}
                    {hud.isNight ? t.night : hud.isSunny ? t.sunny : t.overcast}
                    {hud.isRaining ? ` · ${t.rain}` : ''}
                  </span>
                )}
                <span className="h-3 w-px bg-white/15 shrink-0" aria-hidden="true" />
                <span className="inline-flex items-center gap-1 font-mono-tabular font-semibold text-emerald-300 whitespace-nowrap">
                  <Coins className="w-3.5 h-3.5 text-emerald-300/90 shrink-0" />
                  {hud.cheats.infiniteMoney
                    ? '∞ ₽'
                    : `${hud.money.toLocaleString(language === 'en' ? 'en-US' : 'ru-RU')} ₽`}
                </span>
                {hud.location === 'sochi' && (
                  <>
                    <span className="h-3 w-px bg-white/15 shrink-0" aria-hidden="true" />
                    <span className="font-mono-tabular text-xs font-medium text-amber-200 whitespace-nowrap">
                      {t.shellsLabel}: {hud.shellsCollected}/{hud.shellsTotal}
                    </span>
                  </>
                )}
                {hud.location === 'cellar' && (
                  <>
                    <span className="h-3 w-px bg-white/15 shrink-0" aria-hidden="true" />
                    <span className="font-mono-tabular text-xs font-medium text-amber-200 whitespace-nowrap">
                      {t.cellarFindsLabel}: {hud.cellarFindsCount}/{hud.cellarFindsTotal}
                    </span>
                  </>
                )}
                {hud.location === 'station' && hud.upgrades.remove_railway < 1 && (
                  <>
                    <span className="h-3 w-px bg-white/15 shrink-0" aria-hidden="true" />
                    <span
                      className={`font-mono-tabular text-xs whitespace-nowrap ${
                        hud.reputation <= 10 ? 'text-rose-300 font-semibold' : 'text-slate-200/85'
                      }`}
                    >
                      {t.repShort} {hud.reputation}%
                    </span>
                  </>
                )}
                {hud.location === 'station' && hud.radioStation !== 'off' && (
                  <>
                    <span className="hidden md:inline-block h-3 w-px bg-white/15 shrink-0" aria-hidden="true" />
                    <span className="hidden md:inline text-xs text-amber-200/90 whitespace-nowrap">
                      {t.radioNames[hud.radioStation]}
                    </span>
                  </>
                )}
                {hud.location === 'station' &&
                  hud.upgrades.remove_railway < 1 &&
                  !hud.isWeekend &&
                  hud.nextTrain &&
                  hud.nextTrainEtaGameMins !== null && (
                    <>
                      <span className="hidden lg:inline-block h-3 w-px bg-white/15 shrink-0" aria-hidden="true" />
                      <span className="hidden lg:inline text-xs text-slate-200/85 whitespace-nowrap">
                        {localizeTrainCode(hud.nextTrain.code, language)}:{' '}
                        {formatEtaGameMinutes(hud.nextTrainEtaGameMins, t.etaNow, t.etaHour, t.etaMin)}
                      </span>
                    </>
                  )}
                {hud.cheats.superSprint ? (
                  <>
                    <span className="h-3 w-px bg-white/15 shrink-0" aria-hidden="true" />
                    <span className="font-mono-tabular text-xs font-medium text-amber-200 whitespace-nowrap">
                      {t.superSprintBadge}
                    </span>
                  </>
                ) : (
                  hud.coffeeSprintSec > 0 && (
                    <>
                      <span className="h-3 w-px bg-white/15 shrink-0" aria-hidden="true" />
                      <span className="font-mono-tabular text-xs font-medium text-sky-300 whitespace-nowrap">
                        {t.coffeeSprintBadge}: {hud.coffeeSprintSec}{language === 'en' ? 's' : 'с'}
                      </span>
                    </>
                  )
                )}
                {hud.location === 'station' && hud.holdingDogFood && (
                  <>
                    <span className="h-3 w-px bg-white/15 shrink-0" aria-hidden="true" />
                    <span className="text-xs font-medium text-amber-200 whitespace-nowrap">{t.inHandsFood}</span>
                  </>
                )}
                {hud.location === 'station' && hud.holdingTomato && (
                  <>
                    <span className="h-3 w-px bg-white/15 shrink-0" aria-hidden="true" />
                    <span className="text-xs font-medium text-rose-300 whitespace-nowrap">{t.inHandsTomato}</span>
                  </>
                )}
                {hud.holdingSniper && (
                  <>
                    <span className="h-3 w-px bg-white/15 shrink-0" aria-hidden="true" />
                    <span className="text-xs font-medium text-amber-200 whitespace-nowrap">{t.inHandsSniper}</span>
                  </>
                )}
                {hud.holdingPistol && (
                  <>
                    <span className="h-3 w-px bg-white/15 shrink-0" aria-hidden="true" />
                    <span className="text-xs font-medium text-rose-300 whitespace-nowrap">{t.inHandsPistol}</span>
                  </>
                )}
              </div>
            </div>
          )}

          {/* Dispatch Notifications */}
          {messages.length > 0 && (
            <div className="fixed top-14 sm:top-16 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-1.5 pointer-events-none w-full max-w-lg px-4">
              {messages.map((m) => {
                const style =
                  m.tone === 'danger'
                    ? 'bg-rose-950/75 border-rose-300/35 text-rose-100'
                    : m.tone === 'warning'
                      ? 'bg-amber-950/75 border-amber-300/35 text-amber-100'
                      : m.tone === 'success'
                        ? 'bg-emerald-950/75 border-emerald-300/35 text-emerald-100'
                        : 'bg-[#0b101b]/75 border-white/16 text-slate-100';
                return (
                  <div
                    key={m.id}
                    className={`px-4 py-2 rounded-xl border backdrop-blur-md text-xs sm:text-sm font-medium text-center shadow-[0_10px_28px_rgba(0,0,0,0.45)] ${style}`}
                  >
                    {m.text}
                  </div>
                );
              })}
            </div>
          )}

          {/* Optical Sniper Scope or Minimal Center Crosshair */}
          {activeModal === 'none' &&
            (hud.sniperScoped ? (
              <div
                className="fixed inset-0 z-10 pointer-events-none flex items-center justify-center"
                style={{
                  background:
                    'radial-gradient(circle, rgba(0,0,0,0) 0%, rgba(0,0,0,0) 32%, rgba(5,8,14,0.98) 35%, #020306 100%)',
                }}
              >
                <div className="relative w-[68vmin] h-[68vmin] rounded-full border-[5px] border-zinc-900 ring-2 ring-sky-400/25 flex items-center justify-center">
                  {/* Horizontal & vertical precision reticles */}
                  <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-[1.5px] bg-black/80" />
                  <div className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-[1.5px] bg-black/80" />
                  {/* Fine glowing micro center dot */}
                  <div className="w-2 h-2 rounded-full bg-red-500 ring-2 ring-black/60" />
                </div>
              </div>
            ) : (
              <div className="fixed inset-0 z-10 pointer-events-none flex flex-col items-center justify-center">
                <div
                  className={`w-1.5 h-1.5 rounded-full transition-transform ${
                    hud.hoveredTarget ? 'bg-amber-400 scale-150' : 'bg-white/70'
                  }`}
                />
              </div>
            ))}

          {!hud.cheats.deathRace && hud.hoveredTarget && (
            <div className="fixed left-1/2 top-[56%] z-20 -translate-x-1/2 pointer-events-none max-w-[min(90vw,28rem)]">
              <div className="hud-glass flex items-center gap-2 rounded-xl px-3 py-2 text-xs sm:text-sm text-slate-50 shadow-xl">
                <kbd className="min-w-7 rounded-md border border-amber-200/50 bg-amber-300/15 px-1.5 py-0.5 text-center font-mono-tabular font-bold text-amber-100">E</kbd>
                <span className="truncate">{hud.hoveredTarget.label}</span>
                <span className="hidden sm:inline text-[10px] uppercase tracking-wider text-slate-400">{language === 'ru' ? 'или нажмите' : 'or click'}</span>
              </div>
            </div>
          )}

          {/* Compact Collapsible Bottom Action HUD */}
          {!hud.cheats.deathRace && (
          <div className="fixed bottom-3 sm:bottom-4 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center max-w-[calc(100vw-1rem)]">
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={(e) => {
                e.currentTarget.blur();
                setDockCollapsed((c) => !c);
              }}
              className="mb-1.5 px-3 py-1 rounded-lg hud-glass text-[11px] font-medium text-slate-300 hover:text-amber-100 hover:border-amber-200/40 hover:-translate-y-0.5 active:translate-y-0 active:scale-95 flex items-center gap-1.5 cursor-pointer hud-btn-transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/70"
            >
              {dockCollapsed ? (
                <>
                  <ChevronUp className="w-3.5 h-3.5 text-amber-200/90" />
                  <span>{t.showPanel}</span>
                </>
              ) : (
                <>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-300" />
                  <span>{t.hidePanel}</span>
                </>
              )}
            </button>

            {!dockCollapsed && (
              <div className="hud-glass rounded-xl p-1.5 flex flex-wrap items-center justify-center gap-1.5">
                {hud.location === 'cellar' ? (
                  <>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        engineRef.current?.toggleFlashlight();
                      }}
                      className={`min-h-[36px] flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer hud-btn-transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/70 ${
                        hud.flashlightOn
                          ? 'bg-amber-900/70 hover:bg-amber-800/80 border-amber-200/60 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] text-amber-50'
                          : 'bg-white/10 hover:bg-white/18 border-white/20 hover:border-amber-200/45 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] text-slate-200'
                      }`}
                    >
                      <Flashlight
                        className={`w-3.5 h-3.5 shrink-0 ${
                          hud.flashlightOn ? 'text-amber-300' : 'text-slate-400'
                        }`}
                      />
                      <span>{hud.flashlightOn ? t.flashlightOnBtn : t.flashlightOffBtn}</span>
                    </button>
                    <span className="hidden sm:inline px-2.5 text-[11px] text-slate-300/85 whitespace-nowrap">
                      {t.cellarHintLabel}
                    </span>
                  </>
                ) : hud.location === 'sochi' ? (
                  <>
                    {hud.isOnLounger && (
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          engineRef.current?.standUpFromLounger();
                        }}
                        className="min-h-[36px] flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-950/60 hover:bg-amber-900/75 border border-amber-200/35 hover:border-amber-200/60 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] text-amber-50 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer hud-btn-transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/70"
                      >
                        <Armchair className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                        <span>{t.standUpLounger}</span>
                      </button>
                    )}

                    {hud.canSleep && (
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          engineRef.current?.trySleep();
                        }}
                        className="min-h-[36px] flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-950/65 hover:bg-indigo-900/75 border border-indigo-300/35 hover:border-indigo-200/60 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] text-indigo-50 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer hud-btn-transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-200/70"
                      >
                        <BedDouble className="w-3.5 h-3.5 text-indigo-300 shrink-0" />
                        <span>{t.sleepHotel}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        engineRef.current?.travelTo('station');
                      }}
                      className="min-h-[36px] flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-950/65 hover:bg-emerald-900/75 border border-emerald-300/35 hover:border-emerald-200/60 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] text-emerald-50 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer hud-btn-transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-200/70"
                    >
                      <TrainFront className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                      <span>{t.returnStationBtn}</span>
                    </button>
                  </>
                ) : (
                  <>
                    {hud.upgrades.remove_railway < 1 && (
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          engineRef.current?.tryToggleBarrier();
                        }}
                        disabled={!hud.nearConsole}
                        className={`min-h-[36px] flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 max-w-[82vw] sm:max-w-none hud-btn-transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/70 ${
                          !hud.nearConsole
                            ? 'bg-white/5 border-white/10 text-slate-400 cursor-not-allowed'
                            : hud.barrierDown
                              ? 'bg-rose-950/65 hover:bg-rose-900/75 border-rose-300/35 hover:border-rose-200/60 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] text-rose-50 cursor-pointer'
                              : 'bg-emerald-950/65 hover:bg-emerald-900/75 border-emerald-300/35 hover:border-emerald-200/60 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] text-emerald-50 cursor-pointer'
                        }`}
                      >
                        {!hud.nearConsole ? (
                          <Shield className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        ) : hud.barrierDown ? (
                          <ArrowUpFromLine className="w-3.5 h-3.5 text-rose-300 shrink-0" />
                        ) : (
                          <ArrowDownToLine className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                        )}
                        <span className="truncate">
                          {hud.nearConsole
                            ? `${hud.barrierDown ? t.raiseBarrier : t.lowerBarrier} [${barrierStateLabel}]`
                            : `${t.approachConsole} [${barrierStateLabel}] — ${t.approachHint}`}
                        </span>
                      </button>
                    )}

                    {hud.isSeated && (
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          engineRef.current?.standUpFromChair();
                        }}
                        className="min-h-[36px] flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/18 border border-white/20 hover:border-amber-200/45 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] text-slate-100 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer hud-btn-transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/70"
                      >
                        <LogOut className="w-3.5 h-3.5 text-slate-300 shrink-0" />
                        <span>{t.standUp}</span>
                      </button>
                    )}

                    {hud.isSwimming && (
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          engineRef.current?.exitPool();
                        }}
                        className="min-h-[36px] flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-950/65 hover:bg-cyan-900/75 border border-cyan-300/35 hover:border-cyan-200/60 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] text-cyan-50 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer hud-btn-transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-200/70"
                      >
                        <Waves className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                        <span>{t.exitPool}</span>
                      </button>
                    )}

                    {hud.canSleep && (
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          engineRef.current?.trySleep();
                        }}
                        className="min-h-[36px] flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-950/65 hover:bg-indigo-900/75 border border-indigo-300/35 hover:border-indigo-200/60 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] text-indigo-50 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer hud-btn-transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-200/70"
                      >
                        <BedDouble className="w-3.5 h-3.5 text-indigo-300 shrink-0" />
                        <span>
                          {hud.isWeekend
                            ? hud.dayCount % 7 === 5
                              ? t.sleepNextDay
                              : t.sleepWeekend
                            : t.sleepShift}
                        </span>
                      </button>
                    )}

                    {hud.upgrades.sochi_trip >= 1 && (
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          engineRef.current?.travelTo('sochi');
                        }}
                        className="min-h-[36px] flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-950/65 hover:bg-sky-900/75 border border-amber-200/35 hover:border-amber-200/65 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] text-sky-50 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer hud-btn-transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/70"
                      >
                        <Palmtree className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                        <span>{t.goToSochiBtn}</span>
                      </button>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
          )}
            </>
          )}

          {activeModal === 'pc' && (
            <DispatcherPcModal
              lang={language}
              dayName={`${formatAugustDate(hud.dayCount, language)} · ${hud.dayName}`}
              formattedTime={hud.formattedTime}
              isWeekend={hud.isWeekend}
              location={hud.location}
              schedule={hud.schedule}
              stats={hud.stats}
              money={hud.money}
              infiniteMoney={hud.cheats.infiniteMoney}
              upgrades={hud.upgrades}
              privatizationUnlocked={hud.privatizationUnlocked}
              gardenPlots={hud.gardenPlots}
              basketCrops={hud.basketCrops}
              basketMushrooms={hud.basketMushrooms}
              homesteadTasks={hud.homesteadTasks}
              shashlikOrder={hud.shashlikOrder}
              onBuy={handleBuyUpgrade}
              onTravelTo={(loc) => engineRef.current?.travelTo(loc)}
              onClose={() => {
                setActiveModal('none');
                engineRef.current?.setPaused(false);
                engineRef.current?.requestPointerLock();
              }}
            />
          )}

          {documentModal && (
            <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4">
              {documentModal.variant === 'calendar' ? (
                <div className="w-full max-w-sm rounded-lg overflow-hidden border-2 border-stone-300 bg-[#faf6ee] text-zinc-900 shadow-2xl">
                  <div className="bg-red-700 text-red-50 px-6 py-4 text-center">
                    <div className="text-xs font-semibold uppercase tracking-[0.2em] text-red-200">
                      {documentModal.subtitle}
                    </div>
                    <div className="font-display text-4xl font-bold mt-0.5 tracking-wide">
                      {documentModal.title}
                    </div>
                  </div>
                  <div className="p-6 text-center">
                    <p className="text-base font-medium text-zinc-800 leading-relaxed">
                      «{documentModal.body}»
                    </p>
                    <div className="mt-6 flex justify-center">
                      <button
                        type="button"
                        onClick={() => setDocumentModal(null)}
                        className="px-5 py-2 rounded bg-zinc-900 hover:bg-zinc-800 text-amber-50 text-xs font-semibold cursor-pointer transition-colors"
                      >
                        {t.closeBtn}
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div
                  className={`w-full max-w-md rounded-lg border p-6 shadow-2xl ${
                    documentModal.variant === 'eerie'
                      ? 'bg-zinc-950 border-red-900/80 text-zinc-200'
                      : 'bg-amber-50 border-amber-300 text-zinc-900'
                  }`}
                >
                  <div
                    className={`text-xs uppercase tracking-wider font-semibold ${
                      documentModal.variant === 'eerie' ? 'text-red-400' : 'text-amber-800'
                    }`}
                  >
                    {documentModal.title}
                  </div>
                  <p
                    className={`mt-4 leading-relaxed ${
                      documentModal.variant === 'eerie'
                        ? 'font-serif italic text-xl text-red-200 text-center py-4'
                        : 'text-sm sm:text-base font-medium text-zinc-800'
                    }`}
                  >
                    {documentModal.body}
                  </p>
                  <div className="mt-6 flex justify-end">
                    <button
                      type="button"
                      onClick={() => setDocumentModal(null)}
                      className={`px-4 py-2 rounded text-xs font-semibold cursor-pointer transition-colors ${
                        documentModal.variant === 'eerie'
                          ? 'bg-red-900/70 hover:bg-red-800 text-red-100'
                          : 'bg-zinc-900 hover:bg-zinc-800 text-amber-50'
                      }`}
                    >
                      {t.closeBtn}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {firedState && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-sm p-4">
              <div className="w-full max-w-md hud-glass-strong border-rose-300/30 rounded-2xl p-6 sm:p-7 text-center">
                <div className="text-xs font-semibold tracking-wider text-rose-300">
                  {t.firedSubtitle}
                </div>
                <h2 className="font-display text-3xl sm:text-4xl font-bold text-slate-50 mt-1">
                  {t.firedTitle}
                </h2>
                <p className="mt-3 text-sm text-slate-300 leading-relaxed">
                  {t.firedDesc}
                </p>

                <div className="mt-5 grid grid-cols-2 gap-2 text-left bg-black/35 border border-white/10 rounded-xl p-3.5 text-xs">
                  <div className="text-slate-400">{t.firedShifts}</div>
                  <div className="text-right font-mono-tabular text-slate-100">
                    {firedState.stats.daysWorked} ({formatAugustDate(firedState.dayCount, language)})
                  </div>
                  <div className="text-slate-400">{t.firedPassed}</div>
                  <div className="text-right font-mono-tabular text-emerald-300">
                    {firedState.stats.perfectCrossings}
                  </div>
                  <div className="text-slate-400">{t.firedMissed}</div>
                  <div className="text-right font-mono-tabular text-rose-300">
                    {firedState.stats.missedClosures}
                  </div>
                  <div className="text-slate-400">{t.firedDogs}</div>
                  <div className="text-right font-mono-tabular text-amber-200">
                    {firedState.stats.dogsFed}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleResetNewGame}
                  className="mt-6 w-full min-h-[44px] flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-[#f3d488] via-[#f7e1a6] to-[#e4ba63] hover:brightness-105 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.985] border border-amber-100/60 text-slate-950 font-semibold text-sm shadow-[0_8px_24px_rgba(243,212,136,0.25)] hud-btn-transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200"
                >
                  <RotateCcw className="w-4 h-4 shrink-0" />
                  <span>{t.restartCareer}</span>
                </button>
              </div>
            </div>
          )}

          {activeModal === 'pause' && (
            <PauseMenuModal
              lang={language}
              hud={hud}
              cheats={hud.cheats}
              volume={volume}
              sensitivity={sensitivity}
              hasSavedData={Boolean(loadGameProgress())}
              onLanguageChange={handleLanguageChange}
              onVolumeChange={handleVolumeChange}
              onSensitivityChange={handleSensitivityChange}
              onToggleCheat={(key) => {
                engineRef.current?.setCheats({ [key]: !hud.cheats[key] });
              }}
              onSetDeathRaceCount={(count) => {
                engineRef.current?.setCheats({ deathRaceCount: count });
              }}
              onJumpToAugustDay={(augDay) => {
                engineRef.current?.jumpToAugustDay(augDay);
                setActiveModal('none');
                engineRef.current?.setPaused(false);
                engineRef.current?.requestPointerLock();
              }}
              onSave={handleSave}
              onLoad={handleLoad}
              onResetNewGame={handleResetNewGame}
              onClose={() => {
                setActiveModal('none');
                engineRef.current?.setPaused(false);
                engineRef.current?.requestPointerLock();
              }}
            />
          )}
        </>
      )}
    </div>
  );
}
