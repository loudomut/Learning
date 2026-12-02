import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Eye,
  Heart,
  Pause,
  RotateCcw,
  Settings,
  Shovel,
  Skull,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { TRANSLATIONS, type Language } from './i18n';
import type { HudSnapshot, OwnerState, RetroResolution, RouteChoice } from './types';

interface GameUIProps {
  hud: HudSnapshot;
  lang: Language;
  muted: boolean;
  sensitivity: number;
  resolution: RetroResolution;
  brightness: number;
  onLanguageChange: (lang: Language) => void;
  onStart: () => void;
  onResume: () => void;
  onRestart: () => void;
  onRetryLevel: () => void;
  onBarnChoice: (choice: RouteChoice) => void;
  onReplayFromBarnChoice: () => void;
  onToggleMute: () => void;
  onSensitivityChange: (val: number) => void;
  onResolutionChange: (res: RetroResolution) => void;
  onBrightnessChange: (val: number) => void;
}

const RESOLUTIONS: RetroResolution[] = ['640x480', '480x360', '320x240'];

function MeterBar({
  label,
  value,
  barColor,
  warningThreshold = 10,
  criticalThreshold = -1,
}: {
  label: string;
  value: number;
  barColor: string;
  warningThreshold?: number;
  criticalThreshold?: number;
}) {
  const isCritical = value <= criticalThreshold;
  const isReady = value <= warningThreshold;
  const filledBlocks = Math.round((Math.max(0, Math.min(100, value)) / 100) * 10);
  const activeColor = isCritical ? 'bg-red-600' : isReady ? 'bg-amber-500' : barColor;

  return (
    <div className="flex flex-col gap-1 min-w-[122px]">
      <div className="flex items-center justify-between text-[11px] uppercase tracking-wider leading-none">
        <span
          className={
            isCritical
              ? 'text-red-400 font-bold'
              : isReady
                ? 'text-amber-300 font-bold'
                : 'text-stone-300 font-semibold'
          }
        >
          {label}
        </span>
        <span className="font-mono-num text-[11px] text-stone-400">{value}%</span>
      </div>
      <div className="grid grid-cols-10 gap-0.5 bg-black p-0.5 border border-stone-700">
        {Array.from({ length: 10 }, (_, idx) => (
          <div
            key={idx}
            className={`h-2 ${idx < filledBlocks ? activeColor : 'bg-stone-900'}`}
          />
        ))}
      </div>
    </div>
  );
}

export const GameUI: React.FC<GameUIProps> = ({
  hud,
  lang,
  muted,
  sensitivity,
  resolution,
  brightness,
  onLanguageChange,
  onStart,
  onResume,
  onRestart,
  onRetryLevel,
  onBarnChoice,
  onReplayFromBarnChoice,
  onToggleMute,
  onSensitivityChange,
  onResolutionChange,
  onBrightnessChange,
}) => {
  const [showSettings, setShowSettings] = useState(false);
  const t = TRANSLATIONS[lang];

  const ownerLabels: Record<OwnerState, string> = {
    sleeping: t.ownerSleeping,
    patrol: t.ownerPatrol,
    feeding: t.ownerFeeding,
    chasing: t.ownerChasing,
    cleaning: t.ownerCleaning,
    clean_cage: t.ownerCleanCage,
  };

  const panelClass =
    'bg-[#121310]/94 border-2 border-stone-600 shadow-[3px_3px_0px_#000000] rounded-none';

  const renderSettingsPanel = () => (
    <div className="flex flex-col gap-3.5">
      {/* Language Selector (English default, Russian secondary) */}
      <div className="flex items-center justify-between gap-4 bg-black/60 border border-stone-700 px-3.5 py-2 text-xs">
        <span className="text-stone-300 font-bold uppercase tracking-wide">{t.langLabel}</span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onLanguageChange('en')}
            className={`px-3 py-1 border font-bold cursor-pointer ${
              lang === 'en'
                ? 'bg-amber-600 border-amber-400 text-black'
                : 'bg-stone-800 border-stone-600 hover:bg-stone-700 text-stone-300'
            }`}
          >
            English
          </button>
          <button
            type="button"
            onClick={() => onLanguageChange('ru')}
            className={`px-3 py-1 border font-bold cursor-pointer ${
              lang === 'ru'
                ? 'bg-amber-600 border-amber-400 text-black'
                : 'bg-stone-800 border-stone-600 hover:bg-stone-700 text-stone-300'
            }`}
          >
            Русский
          </button>
        </div>
      </div>

      {/* Resolution */}
      <div className="flex items-center justify-between gap-4 bg-black/60 border border-stone-700 px-3.5 py-2 text-xs">
        <span className="text-stone-300 font-bold uppercase tracking-wide">{t.resolutionLabel}</span>
        <div className="flex items-center gap-1.5">
          {RESOLUTIONS.map((res) => (
            <button
              key={res}
              type="button"
              onClick={() => onResolutionChange(res)}
              className={`px-2.5 py-1 border font-mono-num font-bold cursor-pointer ${
                resolution === res
                  ? 'bg-amber-600 border-amber-400 text-black'
                  : 'bg-stone-800 border-stone-600 hover:bg-stone-700 text-stone-300'
              }`}
            >
              {res}
            </button>
          ))}
        </div>
      </div>

      {/* Mouse Sensitivity */}
      <div className="flex items-center justify-between gap-4 text-xs px-1">
        <label htmlFor="sens-slider" className="text-stone-300 font-semibold">
          {t.sensLabel}
        </label>
        <div className="flex items-center gap-3 w-56">
          <input
            id="sens-slider"
            type="range"
            min={0.0008}
            max={0.005}
            step={0.0002}
            value={sensitivity}
            onChange={(e) => onSensitivityChange(parseFloat(e.target.value))}
            className="w-full accent-amber-500 cursor-pointer"
          />
          <span className="font-mono-num text-stone-400 w-10 text-right">
            {Math.round((sensitivity / 0.0022) * 100)}%
          </span>
        </div>
      </div>

      {/* Brightness */}
      {(() => {
        const isMeadowLocked = hud.level === 5 && hud.screen !== 'start';
        const effectiveBrightness = isMeadowLocked ? Math.min(brightness, 1.0) : brightness;
        return (
          <div className="flex items-center justify-between gap-4 text-xs px-1">
            <label htmlFor="brightness-slider" className="text-stone-300 font-semibold">
              {t.brightnessLabel}
            </label>
            <div className="flex items-center gap-3 w-56">
              <input
                id="brightness-slider"
                type="range"
                min={0.75}
                max={isMeadowLocked ? 1.0 : 3.5}
                step={0.05}
                value={effectiveBrightness}
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  onBrightnessChange(isMeadowLocked ? Math.min(1.0, val) : val);
                }}
                className="w-full accent-amber-500 cursor-pointer"
              />
              <span className="font-mono-num text-stone-400 w-12 text-right">
                {Math.round(effectiveBrightness * 100)}%
              </span>
            </div>
          </div>
        );
      })()}

      {/* Sound */}
      <div className="flex items-center justify-between gap-4 bg-black/60 border border-stone-700 px-3.5 py-2 text-xs">
        <span className="text-stone-300 font-bold uppercase tracking-wide">{t.soundLabel}</span>
        <button
          type="button"
          onClick={onToggleMute}
          className="inline-flex items-center gap-2 px-3 py-1 bg-stone-800 hover:bg-stone-700 border border-stone-600 text-stone-200 font-bold cursor-pointer"
        >
          {muted ? <VolumeX className="w-3.5 h-3.5 text-red-400" /> : <Volume2 className="w-3.5 h-3.5 text-amber-400" />}
          <span>{muted ? t.soundOff : t.soundOn}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between">
      {/* Capture Flash Vignette when busted */}
      {hud.captureFlash && (
        <div className="fixed inset-0 bg-red-800/45 pointer-events-none" />
      )}

      {/* Crimson Blood Splatter Overlay during Witch devouring cutscene */}
      {hud.bloodSplatter > 0.01 && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            opacity: Math.min(1, hud.bloodSplatter),
            background:
              'radial-gradient(circle at 50% 48%, rgba(165, 8, 8, 0.18) 12%, rgba(130, 0, 0, 0.72) 72%, rgba(55, 0, 0, 0.94) 100%)',
          }}
        >
          <div className="absolute top-[14%] left-[12%] w-12 h-24 bg-red-700/80 rotate-12" />
          <div className="absolute top-[8%] right-[16%] w-16 h-28 bg-red-800/85 -rotate-6" />
          <div className="absolute bottom-[18%] left-[22%] w-14 h-16 bg-red-700/80 rotate-45" />
          <div className="absolute bottom-[15%] right-[18%] w-20 h-20 bg-red-800/85 -rotate-12" />
          <div className="absolute top-[36%] left-[44%] w-8 h-32 bg-red-600/75" />
          <div className="absolute top-[28%] left-[53%] w-6 h-24 bg-red-700/80" />
        </div>
      )}

      {/* Top Bar: Level 1 (Tunnel + Owner) / Level 2 (Street Mice Hunt) / Level 3 (Forest Kittens) */}
      {hud.screen === 'playing' && hud.level === 1 && (
        <div className="flex items-start justify-between p-3 gap-3">
          <div className={`${panelClass} px-3.5 py-2 flex items-center gap-3 max-w-md`}>
            <Shovel className="w-4 h-4 text-amber-500 shrink-0" />
            <div className="flex-1 flex flex-col gap-0.5">
              <div className="flex items-center justify-between gap-3 text-xs uppercase tracking-wide">
                <span className="font-bold text-stone-200 whitespace-nowrap">{t.tunnelTitle}</span>
                <span className="font-mono-num text-[11px] text-amber-400 whitespace-nowrap">
                  {hud.isOutside
                    ? t.outsideBadge
                    : hud.isUnderground
                      ? `${t.undergroundBadge} · ${hud.tunnelCellsCount}`
                      : `${hud.tunnelCellsCount} ${lang === 'ru' ? 'СЕКЦ.' : 'CELLS'}`}
                </span>
              </div>
              {(hud.isUnderground || hud.isOutside) && (
                <p className="text-[11px] text-stone-300 leading-snug">
                  {hud.isOutside ? t.surfaceHint : t.undergroundHint}
                </p>
              )}
            </div>
          </div>

          <div className={`${panelClass} px-3.5 py-2 flex items-center gap-3.5`}>
            <div className="flex flex-col min-w-[205px] gap-1">
              <div className="flex items-center justify-between gap-3 text-[11px] uppercase tracking-wide">
                <span
                  className={`font-bold whitespace-nowrap ${
                    hud.ownerState === 'chasing'
                      ? 'text-red-400'
                      : hud.ownerState === 'clean_cage'
                        ? 'text-amber-400'
                        : hud.ownerState === 'feeding'
                          ? 'text-emerald-400'
                          : 'text-stone-200'
                  }`}
                >
                  {ownerLabels[hud.ownerState]}
                </span>
                <span className="font-mono-num text-[11px] text-stone-400">
                  {hud.ownerIrritation}%
                </span>
              </div>
              <div className="grid grid-cols-10 gap-0.5 bg-black p-0.5 border border-stone-700">
                {Array.from({ length: 10 }, (_, idx) => {
                  const filled = idx < Math.round(hud.ownerIrritation / 10);
                  const col =
                    hud.ownerIrritation >= 65
                      ? 'bg-red-600'
                      : hud.ownerIrritation >= 35
                        ? 'bg-amber-500'
                        : 'bg-stone-500';
                  return <div key={idx} className={`h-1.5 ${filled ? col : 'bg-stone-900'}`} />;
                })}
              </div>
            </div>

            <div className="h-6 w-0.5 bg-stone-700" />

            <div className="text-[11px] text-stone-400 uppercase whitespace-nowrap">
              <span className="text-amber-400 font-mono-num font-bold">P</span>/
              <span className="text-amber-400 font-mono-num font-bold">ESC</span> {t.pauseHint}
            </div>
          </div>
        </div>
      )}

      {hud.screen === 'playing' && hud.level === 2 && (
        <div className="flex items-start justify-between p-3 gap-3">
          <div className={`${panelClass} px-3.5 py-2 flex flex-col gap-0.5 max-w-md`}>
            <div className="flex items-center justify-between gap-4 text-xs uppercase tracking-wide">
              <span className="font-bold text-amber-400 whitespace-nowrap">{t.level2Title}</span>
              <span className="font-mono-num text-[11px] text-stone-200 whitespace-nowrap">
                {t.miceStatus}: {hud.miceCaught}/{hud.miceTotal}
              </span>
            </div>
            <p className="text-[11px] text-stone-300 leading-snug">
              {hud.miceCaught >= hud.miceTotal ? t.returnToBarnHint : t.barnSafeHint}
            </p>
          </div>

          <div className={`${panelClass} px-3.5 py-2 flex items-center gap-3.5`}>
            <div className="flex flex-col min-w-[175px] gap-1">
              <div className="flex items-center justify-between gap-3 text-[11px] uppercase tracking-wide">
                <span className="font-bold text-stone-200 whitespace-nowrap">{t.level2Subtitle}</span>
                <span className="font-mono-num text-[11px] text-amber-400">
                  {hud.miceCaught}/{hud.miceTotal}
                </span>
              </div>
              <div className="grid grid-cols-5 gap-1 bg-black p-0.5 border border-stone-700">
                {Array.from({ length: hud.miceTotal }, (_, idx) => (
                  <div
                    key={idx}
                    className={`h-1.5 ${idx < hud.miceCaught ? 'bg-amber-500' : 'bg-stone-900'}`}
                  />
                ))}
              </div>
            </div>

            <div className="h-6 w-0.5 bg-stone-700" />

            <div className="text-[11px] text-stone-400 uppercase whitespace-nowrap">
              <span className="text-amber-400 font-mono-num font-bold">P</span>/
              <span className="text-amber-400 font-mono-num font-bold">ESC</span> {t.pauseHint}
            </div>
          </div>
        </div>
      )}

      {hud.screen === 'playing' && hud.level === 3 && (
        <div className="flex items-start justify-between p-3 gap-3">
          <div className={`${panelClass} px-3.5 py-2 flex flex-col gap-0.5 max-w-md`}>
            <div className="flex items-center justify-between gap-4 text-xs uppercase tracking-wide">
              <span className="font-bold text-red-400 whitespace-nowrap">{t.level3Title}</span>
              <span className="font-mono-num text-[11px] text-stone-200 whitespace-nowrap">
                {t.kittensStatus}: {hud.kittensRescued}/{hud.kittensTotal}
              </span>
            </div>
            <p className="text-[11px] text-stone-300 leading-snug">
              {hud.level3Chasing ? t.level3ChaseHint : t.level3Hint}
            </p>
          </div>

          <div className={`${panelClass} px-3.5 py-2 flex items-center gap-3.5`}>
            <div className="flex flex-col min-w-[175px] gap-1">
              <div className="flex items-center justify-between gap-3 text-[11px] uppercase tracking-wide">
                <span className="font-bold text-stone-200 whitespace-nowrap">{t.level3Subtitle}</span>
                <span className="font-mono-num text-[11px] text-red-400">
                  {hud.kittensRescued}/{hud.kittensTotal}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1 bg-black p-0.5 border border-stone-700">
                {Array.from({ length: hud.kittensTotal }, (_, idx) => (
                  <div
                    key={idx}
                    className={`h-1.5 ${idx < hud.kittensRescued ? 'bg-red-500' : 'bg-stone-900'}`}
                  />
                ))}
              </div>
            </div>

            <div className="h-6 w-0.5 bg-stone-700" />

            <div className="text-[11px] text-stone-400 uppercase whitespace-nowrap">
              <span className="text-amber-400 font-mono-num font-bold">P</span>/
              <span className="text-amber-400 font-mono-num font-bold">ESC</span> {t.pauseHint}
            </div>
          </div>
        </div>
      )}

      {hud.screen === 'playing' && hud.level === 4 && (
        <div className="flex items-start justify-between p-3 gap-3">
          <div className={`${panelClass} px-3.5 py-2 flex flex-col gap-0.5 max-w-md`}>
            <div className="flex items-center justify-between gap-4 text-xs uppercase tracking-wide">
              <span
                className={`font-bold whitespace-nowrap ${
                  hud.level4Mode === 'morning' ? 'text-rose-300' : 'text-sky-300'
                }`}
              >
                {hud.level4Mode === 'morning' ? t.level4MorningTitle : t.level4NightTitle}
              </span>
              <span className="font-mono-num text-[11px] text-stone-200 whitespace-nowrap">
                {t.kittensFollowingLabel}: {hud.kittensFollowing}/{hud.kittensTotal}
              </span>
            </div>
            <p className="text-[11px] text-stone-300 leading-snug">
              {hud.level4Mode === 'morning' ? t.level4MorningHint : t.level4NightHint}
            </p>
          </div>

          <div className={`${panelClass} px-3.5 py-2 flex items-center gap-3.5`}>
            <div className="flex flex-col min-w-[175px] gap-1">
              <div className="flex items-center justify-between gap-3 text-[11px] uppercase tracking-wide">
                <span className="font-bold text-stone-200 whitespace-nowrap">
                  {hud.level4Mode === 'morning' ? t.level4MorningSubtitle : t.level4NightSubtitle}
                </span>
                <span
                  className={`font-mono-num text-[11px] ${
                    hud.kittensFollowing > 0 ? 'text-amber-300' : 'text-red-400'
                  }`}
                >
                  {hud.kittensFollowing}/{hud.kittensTotal}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1 bg-black p-0.5 border border-stone-700">
                {Array.from({ length: hud.kittensTotal }, (_, idx) => (
                  <div
                    key={idx}
                    className={`h-1.5 ${
                      idx < hud.kittensFollowing
                        ? hud.level4Mode === 'morning'
                          ? 'bg-rose-400'
                          : 'bg-sky-400'
                        : 'bg-stone-900'
                    }`}
                  />
                ))}
              </div>
            </div>

            <div className="h-6 w-0.5 bg-stone-700" />

            <div className="text-[11px] text-stone-400 uppercase whitespace-nowrap">
              <span className="text-amber-400 font-mono-num font-bold">P</span>/
              <span className="text-amber-400 font-mono-num font-bold">ESC</span> {t.pauseHint}
            </div>
          </div>
        </div>
      )}

      {hud.screen === 'playing' && hud.level === 5 && (
        <div className="flex items-start justify-between p-3 gap-3">
          <div className={`${panelClass} px-3.5 py-2 flex flex-col gap-0.5 max-w-md`}>
            <div className="flex items-center justify-between gap-4 text-xs uppercase tracking-wide">
              <span
                className={`font-bold whitespace-nowrap ${
                  hud.meadowBadMode ? 'text-slate-300' : 'text-emerald-400'
                }`}
              >
                {hud.meadowBadMode ? t.level5BadTitle : t.level5Title}
              </span>
              <span className="font-mono-num text-[11px] text-stone-200 whitespace-nowrap">
                {t.meadowKittensStatus}:{' '}
                {hud.meadowBadMode ? 0 : hud.meadowKittensReturned}/{hud.meadowKittensTotal}
              </span>
            </div>
            <p className="text-[11px] text-stone-300 leading-snug">
              {hud.meadowBadMode
                ? t.level5BadHint
                : hud.allKittensAtPicnic
                  ? t.level5ReturnHint
                  : t.level5Hint}
            </p>
          </div>

          <div className={`${panelClass} px-3.5 py-2 flex items-center gap-3.5`}>
            <div className="flex flex-col min-w-[175px] gap-1">
              <div className="flex items-center justify-between gap-3 text-[11px] uppercase tracking-wide">
                <span className="font-bold text-stone-200 whitespace-nowrap">
                  {hud.meadowBadMode ? t.level5BadSubtitle : t.level5Subtitle}
                </span>
                <span
                  className={`font-mono-num text-[11px] ${
                    hud.meadowBadMode ? 'text-red-400' : 'text-emerald-400'
                  }`}
                >
                  {hud.meadowBadMode ? 0 : hud.meadowKittensReturned}/{hud.meadowKittensTotal}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1 bg-black p-0.5 border border-stone-700">
                {Array.from({ length: hud.meadowKittensTotal }, (_, idx) => (
                  <div
                    key={idx}
                    className={`h-1.5 ${
                      !hud.meadowBadMode && idx < hud.meadowKittensReturned
                        ? 'bg-emerald-500'
                        : 'bg-stone-900'
                    }`}
                  />
                ))}
              </div>
            </div>

            <div className="h-6 w-0.5 bg-stone-700" />

            <div className="text-[11px] text-stone-400 uppercase whitespace-nowrap">
              <span className="text-amber-400 font-mono-num font-bold">P</span>/
              <span className="text-amber-400 font-mono-num font-bold">ESC</span> {t.pauseHint}
            </div>
          </div>
        </div>
      )}

      {/* Alerts: Red Eyes Return Chase, Bogeyman Chase, Guard Dog Danger, Starvation, Cage Banner, Loud Meow */}
      {hud.screen === 'playing' && (
        <div className="flex flex-col items-center gap-2 px-4">
          {hud.level === 2 && hud.returningToBarn && (
            <div className="bg-red-950/95 border-2 border-red-500 shadow-[3px_3px_0px_#000] text-red-200 text-xs font-bold uppercase tracking-wide px-4 py-1.5 flex items-center gap-2">
              <Eye className="w-4 h-4 text-red-400 shrink-0" />
              <span>{t.returnDangerBanner}</span>
            </div>
          )}

          {hud.level === 3 && hud.level3Chasing && (
            <div className="bg-red-950/95 border-2 border-red-500 shadow-[3px_3px_0px_#000] text-red-100 text-xs font-bold uppercase tracking-wide px-4 py-1.5 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
              <span>{t.level3ChaseBanner}</span>
            </div>
          )}

          {hud.dogDanger && (
            <div className="bg-red-950/95 border-2 border-red-500 shadow-[3px_3px_0px_#000] text-red-100 text-xs font-bold uppercase tracking-wide px-4 py-1.5 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
              <span>{t.dogWarningBanner}</span>
            </div>
          )}

          {hud.starvingCritical && (
            <div className="bg-red-950/95 border-2 border-red-600 shadow-[3px_3px_0px_#000] text-red-100 text-xs font-bold uppercase tracking-wide px-4 py-1.5 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
              <span>{t.starvingCritical}</span>
            </div>
          )}

          {!hud.starvingCritical && hud.hungryWarning && (
            <div className="bg-amber-950/95 border-2 border-amber-600 shadow-[3px_3px_0px_#000] text-amber-100 text-xs font-bold px-4 py-1.5 flex items-center gap-2">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>{t.hungryWarning}</span>
            </div>
          )}

          {hud.isInCage && (
            <div className={`${panelClass} border-red-600 text-stone-100 text-xs font-bold uppercase px-4 py-1.5 flex items-center gap-4`}>
              <span className="text-red-400">{t.cageBanner}</span>
              <span>|</span>
              <span className="font-mono-num">
                {t.cageStink}: {hud.cageStink}%
              </span>
              {hud.cageDoorOpen && (
                <>
                  <span>|</span>
                  <span className="text-emerald-400 font-mono-num">
                    {t.cageDoorOpen}: {hud.cageDoorTimer.toFixed(1)}s
                  </span>
                </>
              )}
            </div>
          )}

          {hud.isMeowingLoud && (
            <div className="bg-amber-600 border-2 border-black shadow-[3px_3px_0px_#000] text-black font-display text-xl px-4 py-0.5 tracking-widest">
              {t.loudMeow}
            </div>
          )}
        </div>
      )}

      {/* Center Pixel Crosshair & Context Action Prompts */}
      {hud.screen === 'playing' && (
        <div className="fixed inset-0 pointer-events-none flex flex-col items-center justify-center">
          <div
            className={`w-2 h-2 border border-black ${
              hud.prompt ? 'bg-amber-400 scale-125' : 'bg-stone-200/85'
            }`}
          />
          {hud.prompt && (
            <div className="mt-5 flex flex-col items-center gap-1.5">
              <div className={`${panelClass} px-3 py-1 flex items-center gap-2 text-xs text-stone-100`}>
                <span className="font-mono-num font-bold bg-amber-600 text-black px-1.5 py-0.5 border border-black">
                  {hud.prompt.key}
                </span>
                <span className="font-semibold whitespace-nowrap">{hud.prompt.text}</span>
              </div>
              {hud.prompt.secondaryKey && hud.prompt.secondaryText && (
                <div className={`${panelClass} px-2.5 py-1 flex items-center gap-2 text-[11px] text-stone-300`}>
                  <span className="font-mono-num font-bold bg-stone-700 text-stone-100 px-1.5 py-0.5 border border-stone-900">
                    {hud.prompt.secondaryKey}
                  </span>
                  <span className="whitespace-nowrap">{hud.prompt.secondaryText}</span>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Bottom Dock: Meters (No Hunger/Bladder on Level 3) + Toast */}
      {hud.screen === 'playing' && (
        <div className="flex flex-col items-center pb-3 px-4 gap-1.5 pointer-events-auto">
          {hud.toast && (
            <div className={`${panelClass} pointer-events-none text-amber-200 text-xs font-semibold px-3.5 py-1.5 max-w-lg text-center`}>
              {hud.toast}
            </div>
          )}

          <div className={`${panelClass} px-4 py-2.5 flex flex-wrap items-center justify-center gap-5 max-w-[94vw]`}>
            {hud.level < 3 && (
              <MeterBar
                label={t.satiety}
                value={hud.satiety}
                barColor="bg-emerald-600"
                warningThreshold={20}
                criticalThreshold={5}
              />
            )}
            <MeterBar label={t.energy} value={hud.energy} barColor="bg-sky-600" warningThreshold={15} />
            {hud.level === 1 && (
              <MeterBar label={t.bladder} value={hud.bladder} barColor="bg-amber-600" warningThreshold={10} />
            )}

            {(hud.isCrouching || hud.isSleeping || hud.isDigging) && (
              <>
                <div className="h-6 w-0.5 bg-stone-700 hidden sm:block" />
                <div className="flex items-center gap-3 text-[11px] uppercase font-bold text-stone-300">
                  {hud.isCrouching && <span>{t.crouching}</span>}
                  {hud.isSleeping && <span className="text-sky-400">{t.sleeping}</span>}
                  {hud.isDigging && (
                    <span className="text-amber-400">
                      {lang === 'ru' ? 'КОПАЕМ...' : 'DIGGING...'}
                    </span>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* START MENU ("Cat Story" at top, borderless text buttons centered over live forest backdrop) */}
      {hud.screen === 'start' && (
        <div className="pointer-events-auto fixed inset-0 bg-gradient-to-b from-black/55 via-transparent to-black/55 flex flex-col items-center px-6 py-10">
          {/* Game Title separately at the top */}
          <h1 className="font-display text-6xl sm:text-7xl tracking-widest text-stone-100 leading-none drop-shadow-[0_4px_10px_#000] select-none mt-2">
            {t.gameTitle}
          </h1>

          {/* Buttons in the exact center of the screen */}
          <div className="flex-1 flex flex-col items-center justify-center w-full">
            {!showSettings ? (
              <div className="flex flex-col items-center gap-5">
                <button
                  type="button"
                  onClick={onStart}
                  className="bg-transparent border-0 shadow-none p-0 text-stone-100 hover:text-red-400 font-display text-4xl sm:text-5xl tracking-wider drop-shadow-[0_3px_8px_#000] transition-colors cursor-pointer"
                >
                  {t.startGameBtn}
                </button>

                <button
                  type="button"
                  onClick={() => setShowSettings(true)}
                  className="bg-transparent border-0 shadow-none p-0 text-stone-300 hover:text-amber-400 font-display text-3xl tracking-wider drop-shadow-[0_3px_8px_#000] transition-colors cursor-pointer"
                >
                  {t.settingsBtn}
                </button>
              </div>
            ) : (
              <div className="w-full max-w-md bg-[#0f1214]/88 border border-stone-700/80 p-6 flex flex-col gap-4 shadow-[0_8px_24px_rgba(0,0,0,0.8)]">
                {renderSettingsPanel()}
                <button
                  type="button"
                  onClick={() => setShowSettings(false)}
                  className="self-center mt-1 bg-transparent border-0 shadow-none p-1 text-stone-300 hover:text-amber-400 font-display text-2xl tracking-wider drop-shadow-[0_2px_4px_#000] cursor-pointer"
                >
                  {t.backBtn}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* PAUSE OVERLAY */}
      {hud.screen === 'paused' && (
        <div className="pointer-events-auto fixed inset-0 bg-black/84 flex items-center justify-center p-4">
          <div className="w-full max-w-xl max-h-[94vh] overflow-y-auto bg-[#141512] border-2 border-stone-500 shadow-[6px_6px_0px_#000000] p-6 flex flex-col gap-4">
            <div className="flex items-start justify-between gap-4 border-b-2 border-stone-700 pb-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-widest text-amber-500">
                  {t.pauseSubtitle} ·{' '}
                  {hud.level === 1
                    ? `${t.tunnelTitle}: ${hud.tunnelCellsCount}`
                    : hud.level === 2
                      ? t.level2Title
                      : hud.level === 3
                        ? t.level3Title
                        : hud.level === 4
                          ? hud.level4Mode === 'morning'
                            ? t.level4MorningTitle
                            : t.level4NightTitle
                          : hud.meadowBadMode
                            ? t.level5BadTitle
                            : t.level5Title}
                </p>
                <h1 className="font-display text-4xl leading-none text-stone-100 mt-1">
                  {t.gameTitle}
                </h1>
              </div>

              <button
                type="button"
                onClick={onToggleMute}
                aria-label="Audio toggle"
                className="shrink-0 p-2 bg-stone-800 hover:bg-stone-700 border-2 border-stone-600 text-stone-200 cursor-pointer"
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
            </div>

            {!showSettings ? (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[11px] border-b border-stone-800 pb-3">
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-stone-400">{t.ctrlMove}</span>
                      <span className="font-mono-num text-amber-300 font-bold">{t.ctrlMoveKeys}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-stone-400">{t.ctrlRunJump}</span>
                      <span className="font-mono-num text-amber-300 font-bold">{t.ctrlRunJumpKeys}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-stone-400">{t.ctrlCrouch}</span>
                      <span className="font-mono-num text-amber-300 font-bold">{t.ctrlCrouchKeys}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-stone-400">{t.ctrlPause}</span>
                      <span className="font-mono-num text-amber-300 font-bold">{t.ctrlPauseKeys}</span>
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-stone-400">{t.ctrlDig}</span>
                      <span className="font-mono-num text-amber-300 font-bold">{t.ctrlDigKeys}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-stone-400">{t.ctrlDrop}</span>
                      <span className="font-mono-num text-amber-300 font-bold">{t.ctrlDropKeys}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-stone-400">{t.ctrlUse}</span>
                      <span className="font-mono-num text-amber-300 font-bold">{t.ctrlUseKeys}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-stone-400">{t.ctrlMeow}</span>
                      <span className="font-mono-num text-amber-300 font-bold">{t.ctrlMeowKeys}</span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={onResume}
                    className="flex-1 min-w-[160px] inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-amber-600 hover:bg-amber-500 border-2 border-amber-300 shadow-[3px_3px_0px_#000] text-black font-display text-2xl tracking-wider cursor-pointer"
                  >
                    <Pause className="w-4 h-4" />
                    {t.resumeBtn}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowSettings(true)}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-stone-800 hover:bg-stone-700 border-2 border-stone-500 shadow-[3px_3px_0px_#000] text-stone-100 font-bold text-xs uppercase cursor-pointer"
                  >
                    <Settings className="w-4 h-4" />
                    {t.settingsBtn}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowSettings(false);
                      onRestart();
                    }}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-stone-800 hover:bg-stone-700 border-2 border-stone-500 shadow-[3px_3px_0px_#000] text-stone-100 font-bold text-xs uppercase cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    {t.restartBtn}
                  </button>
                </div>
              </>
            ) : (
              <>
                {renderSettingsPanel()}
                <button
                  type="button"
                  onClick={() => setShowSettings(false)}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-stone-800 hover:bg-stone-700 border-2 border-stone-500 shadow-[3px_3px_0px_#000] text-stone-100 font-bold text-xs uppercase tracking-wider cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  {t.backBtn}
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* BARN CHOICE SCREEN (After escaping Bogeyman into the lit barn) */}
      {hud.screen === 'barn_choice' && (
        <div className="pointer-events-auto fixed inset-0 bg-black/68 flex items-center justify-center p-6">
          <div className="w-full max-w-xl bg-[#141310]/96 border-2 border-amber-500 shadow-[6px_6px_0px_#000] p-7 flex flex-col gap-5">
            <div className="text-center">
              <p className="text-[11px] font-bold uppercase tracking-widest text-amber-400 mb-1">
                {t.level3Title}
              </p>
              <h2 className="font-display text-4xl text-stone-100">{t.barnChoiceTitle}</h2>
              <p className="text-xs sm:text-sm text-stone-300 mt-2 leading-relaxed">
                {t.barnChoiceDesc}
              </p>
            </div>

            <div className="flex flex-col gap-3">
              <button
                type="button"
                onClick={() => onBarnChoice('morning')}
                className="w-full text-left px-5 py-4 bg-amber-950/75 hover:bg-amber-900/90 border-2 border-amber-400 shadow-[3px_3px_0px_#000] cursor-pointer transition-colors"
              >
                <div className="font-display text-2xl text-amber-200 leading-tight">
                  {t.barnChoiceStayBtn}
                </div>
                <div className="text-xs text-stone-300 mt-1">{t.barnChoiceStayDesc}</div>
              </button>

              <button
                type="button"
                onClick={() => onBarnChoice('night_rain')}
                className="w-full text-left px-5 py-4 bg-slate-900/85 hover:bg-red-950/85 border-2 border-red-500 shadow-[3px_3px_0px_#000] cursor-pointer transition-colors"
              >
                <div className="font-display text-2xl text-red-200 leading-tight">
                  {t.barnChoiceLeaveBtn}
                </div>
                <div className="text-xs text-stone-300 mt-1">{t.barnChoiceLeaveDesc}</div>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* VICTORY / STORY ENDING SCREEN (Good or Bad Ending + Replay from Barn Choice) */}
      {hud.screen === 'victory' && (() => {
        const isBad = hud.endingType === 'bad';
        return (
          <div className="pointer-events-auto fixed inset-0 bg-black/88 flex items-center justify-center p-6">
            <div
              className={`w-full max-w-lg border-2 shadow-[6px_6px_0px_#000] p-7 flex flex-col items-center text-center gap-5 ${
                isBad
                  ? 'bg-[#121318] border-slate-500'
                  : 'bg-[#141712] border-emerald-500'
              }`}
            >
              <div
                className={`w-14 h-14 border-2 flex items-center justify-center ${
                  isBad
                    ? 'bg-slate-900 border-slate-500 text-red-400'
                    : 'bg-emerald-950 border-emerald-500 text-emerald-400'
                }`}
              >
                {isBad ? <Skull className="w-7 h-7" /> : <Heart className="w-7 h-7" />}
              </div>

              <div>
                <p
                  className={`text-xs font-bold uppercase tracking-widest mb-1 ${
                    isBad ? 'text-red-400' : 'text-emerald-400'
                  }`}
                >
                  {t.victoryTag} · {isBad ? t.badEndingBadge : t.goodEndingBadge}
                </p>
                <h2 className="font-display text-4xl text-stone-100">
                  {isBad ? t.badEndingTitle : t.victoryTitle}
                </h2>
                <p
                  className={`text-sm mt-2 leading-relaxed font-semibold ${
                    isBad ? 'text-stone-300' : 'text-amber-200'
                  }`}
                >
                  {isBad ? t.badEndingDesc : t.victoryDesc}
                </p>
              </div>

              <div className="w-full grid grid-cols-3 gap-3 border-y-2 border-stone-700 py-3.5 text-xs">
                <div className="flex flex-col gap-0.5">
                  <span className="text-stone-400 uppercase">{t.victoryTime}</span>
                  <span className="font-mono-num font-bold text-amber-400 text-sm">
                    {Math.floor(hud.escapeTimeSec / 60)}:
                    {String(hud.escapeTimeSec % 60).padStart(2, '0')}
                  </span>
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="text-stone-400 uppercase">{t.victoryKittens}</span>
                  <span
                    className={`font-mono-num font-bold text-sm ${
                      isBad ? 'text-red-400' : 'text-emerald-400'
                    }`}
                  >
                    {isBad ? '0 / 3' : '3 / 3'}
                  </span>
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="text-stone-400 uppercase">{t.victoryCages}</span>
                  <span className="font-mono-num font-bold text-amber-400 text-sm">
                    {hud.cageCount}
                  </span>
                </div>
              </div>

              <div className="w-full flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={onReplayFromBarnChoice}
                  className={`w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 border-2 shadow-[3px_3px_0px_#000] font-display text-2xl cursor-pointer ${
                    isBad
                      ? 'bg-amber-600 hover:bg-amber-500 border-amber-300 text-black'
                      : 'bg-emerald-700 hover:bg-emerald-600 border-emerald-400 text-stone-100'
                  }`}
                >
                  <RotateCcw className="w-4 h-4" />
                  {t.replayFromBarnBtn}
                </button>

                <button
                  type="button"
                  onClick={onRestart}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-2 bg-stone-800 hover:bg-stone-700 border-2 border-stone-500 shadow-[3px_3px_0px_#000] text-stone-200 font-bold text-xs uppercase cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  {t.playAgainBtn}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* GAME OVER SCREEN (Always retries exact current level!) */}
      {hud.screen === 'gameover' && (
        <div className="pointer-events-auto fixed inset-0 bg-black/92 flex items-center justify-center p-6">
          <div className="w-full max-w-lg bg-[#141111] border-2 border-red-600 shadow-[6px_6px_0px_#000] p-7 flex flex-col items-center text-center gap-5">
            <div className="w-14 h-14 bg-red-950 border-2 border-red-600 flex items-center justify-center text-red-400">
              <Skull className="w-7 h-7" />
            </div>

            <div>
              <h2 className="font-display text-4xl text-red-300 uppercase">{t.gameOverTitle}</h2>
              <p className="text-xs text-stone-300 mt-2 leading-relaxed">
                {hud.gameOverReason === 'dog'
                  ? t.gameOverDogDesc
                  : hud.gameOverReason === 'bogeyman'
                    ? hud.level === 2
                      ? t.gameOverWitchStreetDesc
                      : t.gameOverBogeymanDesc
                    : t.gameOverDesc}
              </p>
            </div>

            <div className="w-full flex flex-col gap-2.5">
              <button
                type="button"
                onClick={onRetryLevel}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-red-700 hover:bg-red-600 border-2 border-red-400 shadow-[3px_3px_0px_#000] text-white font-display text-2xl cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                {t.retryLevelBtn}
              </button>

              {hud.level > 1 && (
                <button
                  type="button"
                  onClick={onRestart}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-stone-800 hover:bg-stone-700 border-2 border-stone-500 shadow-[3px_3px_0px_#000] text-stone-200 font-bold text-xs uppercase cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  {t.newGameBtn}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
