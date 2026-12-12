import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  Globe,
  Play,
  RotateCcw,
  Save,
  Settings,
  ShieldAlert,
  Upload,
} from 'lucide-react';
import { useState } from 'react';
import { getAugustCalendarNote } from '../game/calendar';
import { getUiText } from '../game/i18n';
import { CheatsState, GameHudSnapshot, Language } from '../game/types';

interface PauseMenuModalProps {
  lang: Language;
  hud: GameHudSnapshot;
  cheats: CheatsState;
  volume: number;
  sensitivity: number;
  hasSavedData: boolean;
  onLanguageChange: (lang: Language) => void;
  onVolumeChange: (v: number) => void;
  onSensitivityChange: (s: number) => void;
  onToggleCheat: (key: 'infiniteMoney' | 'bearCompanion' | 'zombieInvasion' | 'superSprint' | 'deathRace') => void;
  onSetDeathRaceCount: (count: number) => void;
  onJumpToAugustDay: (augDay: number) => void;
  onSave: () => void;
  onLoad: () => void;
  onResetNewGame: () => void;
  onClose: () => void;
}

export function PauseMenuModal({
  lang,
  hud,
  cheats,
  volume,
  sensitivity,
  hasSavedData,
  onLanguageChange,
  onVolumeChange,
  onSensitivityChange,
  onToggleCheat,
  onSetDeathRaceCount,
  onJumpToAugustDay,
  onSave,
  onLoad,
  onResetNewGame,
  onClose,
}: PauseMenuModalProps) {
  const [subScreen, setSubScreen] = useState<'main' | 'settings' | 'cheats_confirm' | 'cheats' | 'cheats_calendar'>('main');
  const [justSaved, setJustSaved] = useState(false);

  const t = getUiText(lang);
  const pm = t.pauseMenu;

  const handleSaveClick = () => {
    onSave();
    setJustSaved(true);
    window.setTimeout(() => setJustSaved(false), 1800);
  };

  return (
    <div className="fixed inset-0 z-40 flex flex-col items-center justify-between bg-slate-950/35 backdrop-blur-[2px] px-4 py-5 sm:py-8 overflow-y-auto">
      {/* Top Game Title Header */}
      <div className="w-full max-w-2xl text-center pt-1 sm:pt-3 select-none">
        <div className="text-[11px] font-semibold tracking-[0.26em] text-amber-200/90 drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)]">
          {pm.pausedTag}
        </div>
        <h2 className="font-display text-3xl sm:text-5xl md:text-6xl font-bold text-slate-50 tracking-wider mt-1 drop-shadow-[0_4px_14px_rgba(0,0,0,0.9)]">
          {pm.gameTitle}
        </h2>
        <div className="mt-2.5 mx-auto w-48 sm:w-64 flex items-center gap-2.5">
          <div className="h-px flex-1 bg-gradient-to-r from-transparent to-amber-200/45" />
          <svg className="w-2.5 h-2.5 text-amber-200/80 shrink-0" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
            <path d="M8 0L10.2 5.8L16 8L10.2 10.2L8 16L5.8 10.2L0 8L5.8 5.8Z" />
          </svg>
          <div className="h-px flex-1 bg-gradient-to-l from-transparent to-amber-200/45" />
        </div>
      </div>

      {/* Center Menu Stack or Sub-Screens */}
      <div className="w-full flex justify-center my-auto py-4 sm:py-6">
        {subScreen === 'main' && (
          <div className="w-full max-w-[390px] flex flex-col gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="w-full min-h-[46px] flex items-center justify-center gap-2.5 px-5 py-3 rounded-xl bg-gradient-to-r from-[#f3d488] via-[#f7e1a6] to-[#e4ba63] hover:brightness-105 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.985] border border-amber-100/65 text-slate-950 font-semibold text-sm tracking-wide shadow-[0_10px_28px_rgba(243,212,136,0.28)] hud-btn-transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200"
            >
              <Play className="w-4 h-4 fill-current shrink-0" />
              <span>{pm.resume}</span>
            </button>

            <button
              type="button"
              onClick={handleSaveClick}
              className="w-full min-h-[44px] relative flex items-center justify-center gap-2.5 px-5 py-2.5 rounded-xl hud-glass hover:bg-slate-900/80 hover:border-amber-200/40 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.985] text-slate-100 font-semibold text-sm hud-btn-transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/70"
            >
              <Save className="w-4 h-4 text-emerald-300 shrink-0" />
              <span>{pm.save}</span>
              {justSaved && (
                <span className="absolute right-4 text-xs font-semibold text-emerald-300">
                  {pm.savedOk}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={onLoad}
              disabled={!hasSavedData}
              className={`w-full min-h-[44px] flex items-center justify-center gap-2.5 px-5 py-2.5 rounded-xl border text-sm font-semibold hud-btn-transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/70 ${
                hasSavedData
                  ? 'hud-glass hover:bg-slate-900/80 hover:border-amber-200/40 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.985] text-slate-100 cursor-pointer'
                  : 'bg-slate-950/40 backdrop-blur-md border-white/8 text-slate-500 cursor-not-allowed'
              }`}
            >
              <Upload className={`w-4 h-4 shrink-0 ${hasSavedData ? 'text-sky-300' : 'text-slate-600'}`} />
              <span>{pm.load}</span>
            </button>

            {/* Bottom Row: [Globe] [Settings] */}
            <div className="flex items-stretch gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => onLanguageChange(lang === 'ru' ? 'en' : 'ru')}
                title={pm.language}
                className="min-w-[68px] min-h-[44px] flex items-center justify-center gap-1.5 px-3 rounded-xl hud-glass hover:bg-slate-900/80 hover:border-amber-200/40 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] text-slate-100 text-xs font-semibold hud-btn-transition cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/70"
              >
                <Globe className="w-4 h-4 text-sky-300 shrink-0" />
                <span>{lang.toUpperCase()}</span>
              </button>

              <button
                type="button"
                onClick={() => setSubScreen('settings')}
                className="flex-1 min-h-[44px] flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl hud-glass hover:bg-slate-900/80 hover:border-amber-200/40 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.985] text-slate-100 font-semibold text-sm hud-btn-transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/70"
              >
                <Settings className="w-4 h-4 text-amber-200 shrink-0" />
                <span>{pm.settings}</span>
              </button>
            </div>
          </div>
        )}

        {subScreen === 'settings' && (
          <div className="w-full max-w-lg max-h-[78vh] overflow-y-auto hud-glass-strong rounded-2xl p-5 sm:p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-white/10 pb-3.5">
              <h3 className="font-display text-2xl text-slate-50 tracking-wide">{pm.settingsTitle}</h3>
              <button
                type="button"
                onClick={() => setSubScreen('main')}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/8 hover:bg-white/15 border border-white/15 hover:border-white/30 active:scale-95 text-xs font-medium text-slate-100 cursor-pointer hud-btn-transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/70"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{pm.back}</span>
              </button>
            </div>

            {/* Language Switcher */}
            <div>
              <div className="flex items-center gap-2 text-xs font-medium text-slate-300 mb-2">
                <Globe className="w-3.5 h-3.5 text-sky-300" />
                <span>{pm.language}</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onLanguageChange('ru')}
                  className={`min-h-[38px] px-3 py-2 rounded-lg text-xs font-semibold border hud-btn-transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/70 ${
                    lang === 'ru'
                      ? 'bg-gradient-to-r from-[#f3d488] to-[#e4ba63] text-slate-950 border-amber-100/60 shadow-sm'
                      : 'bg-white/5 text-slate-200 border-white/12 hover:bg-white/12 hover:border-white/25'
                  }`}
                >
                  Русский
                </button>
                <button
                  type="button"
                  onClick={() => onLanguageChange('en')}
                  className={`min-h-[38px] px-3 py-2 rounded-lg text-xs font-semibold border hud-btn-transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/70 ${
                    lang === 'en'
                      ? 'bg-gradient-to-r from-[#f3d488] to-[#e4ba63] text-slate-950 border-amber-100/60 shadow-sm'
                      : 'bg-white/5 text-slate-200 border-white/12 hover:bg-white/12 hover:border-white/25'
                  }`}
                >
                  English
                </button>
              </div>
            </div>

            {/* Volume */}
            <div>
              <div className="flex justify-between text-xs text-slate-300 mb-2">
                <span>{pm.volume}</span>
                <span className="font-mono-tabular font-semibold text-amber-200">
                  {Math.round(volume * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={volume}
                onChange={(e) => onVolumeChange(parseFloat(e.target.value))}
                className="hud-slider"
              />
            </div>

            {/* Mouse Sensitivity */}
            <div>
              <div className="flex justify-between text-xs text-slate-300 mb-2">
                <span>{pm.sensitivity}</span>
                <span className="font-mono-tabular font-semibold text-amber-200">
                  {(sensitivity * 1000).toFixed(1)}
                </span>
              </div>
              <input
                type="range"
                min={0.001}
                max={0.005}
                step={0.0002}
                value={sensitivity}
                onChange={(e) => onSensitivityChange(parseFloat(e.target.value))}
                className="hud-slider"
              />
            </div>

            {/* Controls Reference */}
            <div className="p-3.5 rounded-xl bg-black/30 border border-white/10 text-xs text-slate-300/90 space-y-1.5">
              <div className="font-semibold text-slate-100 mb-1">{pm.controlsHeader}</div>
              <div>{pm.ctrlMove}</div>
              <div>{pm.ctrlLook}</div>
              <div>{pm.ctrlInteract}</div>
              <div>{pm.ctrlBarrier}</div>
              <div>{pm.ctrlShortcuts}</div>
            </div>

            {/* Cheats & Start from Scratch */}
            <div className="pt-2 border-t border-white/10 space-y-2.5">
              <button
                type="button"
                onClick={() => setSubScreen('cheats_confirm')}
                className="w-full min-h-[42px] flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-amber-950/45 hover:bg-amber-900/60 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.985] border border-amber-200/25 hover:border-amber-200/50 text-amber-100 font-semibold text-sm hud-btn-transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/70"
              >
                <ShieldAlert className="w-4 h-4 text-amber-300 shrink-0" />
                <span>{pm.cheatsBtn}</span>
              </button>

              <button
                type="button"
                onClick={onResetNewGame}
                className="w-full min-h-[42px] flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-rose-950/40 hover:bg-rose-900/55 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.985] border border-rose-300/25 hover:border-rose-300/50 text-rose-200 font-semibold text-sm hud-btn-transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-200/70"
              >
                <RotateCcw className="w-4 h-4 shrink-0" />
                <span>{pm.newGame}</span>
              </button>
            </div>
          </div>
        )}

        {subScreen === 'cheats_confirm' && (
          <div className="w-full max-w-md hud-glass-strong border-amber-200/30 rounded-2xl p-6 space-y-4 text-center">
            <div className="mx-auto w-11 h-11 rounded-xl bg-amber-400/15 border border-amber-200/35 flex items-center justify-center text-amber-300">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <h3 className="font-display text-2xl text-amber-200 tracking-wide">
              {pm.cheatsConfirmTitle}
            </h3>
            <p className="text-sm text-slate-200/90 leading-relaxed">{pm.cheatsConfirmBody}</p>
            <div className="pt-2 flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={() => setSubScreen('settings')}
                className="flex-1 min-h-[42px] px-4 py-2 rounded-xl bg-white/8 hover:bg-white/15 border border-white/15 text-slate-100 text-xs font-semibold hud-btn-transition cursor-pointer active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/70"
              >
                {pm.cheatsConfirmCancel}
              </button>
              <button
                type="button"
                onClick={() => setSubScreen('cheats')}
                className="flex-1 min-h-[42px] px-4 py-2 rounded-xl bg-gradient-to-r from-[#f3d488] to-[#e4ba63] hover:brightness-105 border border-amber-100/60 text-slate-950 text-xs font-semibold hud-btn-transition cursor-pointer active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200"
              >
                {pm.cheatsConfirmYes}
              </button>
            </div>
          </div>
        )}

        {subScreen === 'cheats' && (
          <div className="w-full max-w-lg max-h-[78vh] overflow-y-auto hud-glass-strong border-amber-200/25 rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3.5">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-5 h-5 text-amber-300" />
                <h3 className="font-display text-2xl text-amber-200 tracking-wide">{pm.cheatsTitle}</h3>
              </div>
              <button
                type="button"
                onClick={() => setSubScreen('settings')}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/8 hover:bg-white/15 border border-white/15 hover:border-white/30 active:scale-95 text-xs font-medium text-slate-100 cursor-pointer hud-btn-transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/70"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{pm.back}</span>
              </button>
            </div>

            <div className="space-y-3">
              {(
                [
                  {
                    key: 'infiniteMoney' as const,
                    name: pm.cheatMoneyName,
                    desc: pm.cheatMoneyDesc,
                  },
                  {
                    key: 'bearCompanion' as const,
                    name: pm.cheatBearName,
                    desc: pm.cheatBearDesc,
                  },
                  {
                    key: 'zombieInvasion' as const,
                    name: pm.cheatZombieName,
                    desc: pm.cheatZombieDesc,
                  },
                  {
                    key: 'superSprint' as const,
                    name: pm.cheatSuperSprintName,
                    desc: pm.cheatSuperSprintDesc,
                  },
                  {
                    key: 'deathRace' as const,
                    name: pm.cheatDeathRaceName,
                    desc: pm.cheatDeathRaceDesc,
                  },
                ]
              ).map((item) => {
                const active = cheats[item.key];
                return (
                  <div
                    key={item.key}
                    className={`flex items-start justify-between gap-4 p-3.5 rounded-xl border transition-colors ${
                      active
                        ? 'bg-emerald-950/35 border-emerald-300/35'
                        : 'bg-black/30 border-white/10'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold text-slate-100">{item.name}</div>
                      <div className="text-xs text-slate-300/80 mt-0.5 leading-relaxed">{item.desc}</div>
                      {item.key === 'deathRace' && (
                        <div className="mt-2.5 inline-flex flex-wrap items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-amber-200/25 bg-black/40">
                          <span className="text-[11px] font-semibold text-amber-200 mr-1">
                            {pm.cheatDeathRaceCountLabel}
                          </span>
                          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => {
                            const selected = cheats.deathRaceCount === num;
                            return (
                              <button
                                key={num}
                                type="button"
                                onClick={() => onSetDeathRaceCount(num)}
                                className={`w-6 h-6 rounded-md text-[11px] font-bold hud-btn-transition cursor-pointer ${
                                  selected
                                    ? 'bg-gradient-to-r from-[#f3d488] to-[#e4ba63] text-slate-950 shadow-sm'
                                    : 'bg-white/10 hover:bg-white/20 text-slate-200'
                                }`}
                              >
                                {num}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => onToggleCheat(item.key)}
                      className={`min-h-[34px] px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 hud-btn-transition cursor-pointer active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/70 ${
                        active
                          ? 'bg-emerald-400/90 hover:bg-emerald-300 text-slate-950'
                          : 'bg-white/10 hover:bg-white/18 border border-white/15 text-slate-100'
                      }`}
                    >
                      {active ? pm.cheatOn : pm.cheatOff}
                    </button>
                  </div>
                );
              })}

              {/* August Calendar Day Jumper */}
              <div className="flex items-center justify-between gap-4 p-3.5 rounded-xl border bg-black/30 border-white/10">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-100 flex items-center gap-1.5">
                    <Calendar className="w-4 h-4 text-amber-300 shrink-0" />
                    <span>{pm.cheatCalendarName}</span>
                  </div>
                  <div className="text-xs text-slate-300/80 mt-0.5 leading-relaxed">{pm.cheatCalendarDesc}</div>
                </div>
                <button
                  type="button"
                  onClick={() => setSubScreen('cheats_calendar')}
                  className="min-h-[34px] px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 bg-gradient-to-r from-[#f3d488] to-[#e4ba63] hover:brightness-105 text-slate-950 hud-btn-transition cursor-pointer active:scale-95"
                >
                  {lang === 'en' ? 'Open' : 'Открыть'}
                </button>
              </div>
            </div>
          </div>
        )}

        {subScreen === 'cheats_calendar' && (
          <div className="w-full max-w-lg max-h-[78vh] overflow-y-auto rounded-2xl border border-white/25 bg-[#faf6ee] text-zinc-900 shadow-[0_24px_60px_rgba(0,0,0,0.6)]">
            <div className="bg-red-700 text-red-50 px-5 py-3.5 flex items-center justify-between sticky top-0 z-10">
              <div className="flex items-center gap-2.5">
                <Calendar className="w-5 h-5 text-red-200" />
                <div>
                  <div className="text-[10px] font-semibold tracking-[0.18em] text-red-200">
                    {pm.cheatsTitle}
                  </div>
                  <h3 className="font-display text-2xl font-bold leading-tight">
                    {lang === 'en' ? 'August · 30 Days' : 'Август · 30 дней'}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSubScreen('cheats')}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-black/25 hover:bg-black/40 border border-white/20 text-xs font-semibold text-red-50 cursor-pointer hud-btn-transition active:scale-95"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{pm.back}</span>
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-3">
              <p className="text-xs text-zinc-600 leading-relaxed">{pm.cheatCalendarDesc}</p>
              <div className="grid grid-cols-5 sm:grid-cols-6 gap-2">
                {Array.from({ length: 30 }, (_, idx) => idx + 1).map((dayNum) => {
                  const isCurrent = hud.augustDay === dayNum;
                  const note = getAugustCalendarNote(dayNum, lang);
                  return (
                    <button
                      key={dayNum}
                      type="button"
                      title={`${dayNum} ${pm.cheatCalendarWord}: ${note}`}
                      onClick={() => onJumpToAugustDay(dayNum)}
                      className={`group flex flex-col items-center justify-center py-2 px-1 rounded-lg border text-center hud-btn-transition cursor-pointer active:scale-95 ${
                        isCurrent
                          ? 'bg-red-700 border-red-800 text-white shadow-md'
                          : 'bg-white hover:bg-amber-100 border-stone-300 hover:border-amber-500 text-zinc-900'
                      }`}
                    >
                      <span className="font-display text-lg font-bold leading-none">{dayNum}</span>
                      <span
                        className={`text-[10px] mt-0.5 ${
                          isCurrent ? 'text-red-100' : 'text-zinc-500 group-hover:text-amber-900'
                        }`}
                      >
                        {pm.cheatCalendarWord}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Quiet Bottom Corner Metadata */}
      <div className="w-full flex flex-wrap items-center justify-between gap-2 text-xs text-slate-200/85 drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)] select-none">
        <div className="flex items-center gap-2 font-mono-tabular">
          <span>{hud.dayName}</span>
          <span aria-hidden="true">·</span>
          <span>{hud.formattedTime}</span>
          <span aria-hidden="true">·</span>
          <span className="text-emerald-300 font-semibold">
            {cheats.infiniteMoney
              ? '∞ ₽'
              : `${hud.money.toLocaleString(lang === 'en' ? 'en-US' : 'ru-RU')} ₽`}
          </span>
        </div>
        <div className="text-slate-200/80">
          {lang === 'en' ? 'Esc — Return to shift' : 'Esc — Вернуться к смене'}
        </div>
      </div>
    </div>
  );
}
