import { CalendarClock, Check, Hammer, Monitor, Palmtree, PhoneCall, X } from 'lucide-react';
import { useState } from 'react';
import { getUiText } from '../game/i18n';
import { formatInGameTime, localizeTrainCode, localizeTrainRoute } from '../game/schedule';
import {
  GameStats,
  GardenPlotState,
  HomesteadTask,
  Language,
  ScheduledTrain,
  ShashlikOrder,
  UpgradeCategory,
  UpgradeLevels,
  WorldLocation,
} from '../game/types';
import {
  getLocalizedUpgradeText,
  PRIVATIZATION_CATEGORIES,
  SPECIAL_TRAVEL_CATEGORIES,
  UPGRADE_CATALOG,
  UpgradeDefinition,
} from '../game/upgrades';

interface DispatcherPcModalProps {
  lang: Language;
  dayName: string;
  formattedTime: string;
  isWeekend: boolean;
  location: WorldLocation;
  schedule: ScheduledTrain[];
  stats: GameStats;
  money: number;
  infiniteMoney?: boolean;
  upgrades: UpgradeLevels;
  privatizationUnlocked: boolean;
  gardenPlots: GardenPlotState[];
  basketCrops: number;
  basketMushrooms: number;
  homesteadTasks: HomesteadTask[];
  shashlikOrder: ShashlikOrder;
  onBuy: (category: UpgradeCategory) => void;
  onTravelTo: (loc: WorldLocation) => void;
  onClose: () => void;
}

export function DispatcherPcModal({
  lang,
  dayName,
  formattedTime,
  isWeekend,
  location,
  schedule,
  stats,
  money,
  infiniteMoney = false,
  upgrades,
  privatizationUnlocked,
  gardenPlots,
  basketCrops,
  basketMushrooms,
  homesteadTasks,
  shashlikOrder,
  onBuy,
  onTravelTo,
  onClose,
}: DispatcherPcModalProps) {
  const effectiveMoney = infiniteMoney ? 999_999_999 : money;
  const t = getUiText(lang);
  const [confirmPoolOpen, setConfirmPoolOpen] = useState(false);
  const tracksRemoved = upgrades.remove_railway >= 1;
  const visibleTrains = schedule.filter(
    (tr) => !(tr.isSurprise && tr.status === 'scheduled' && !tr.warnedHour),
  );

  const regularUpgrades = UPGRADE_CATALOG.filter(
    (item) =>
      !PRIVATIZATION_CATEGORIES.includes(item.category) &&
      !SPECIAL_TRAVEL_CATEGORIES.includes(item.category),
  );
  const privatizationUpgrades = UPGRADE_CATALOG.filter((item) =>
    PRIVATIZATION_CATEGORIES.includes(item.category),
  );

  const statusColor: Record<ScheduledTrain['status'], string> = {
    scheduled: 'text-zinc-300',
    approaching: 'text-amber-400 font-semibold',
    passing: 'text-red-400 font-semibold',
    passed: 'text-zinc-500',
  };

  const renderUpgradeCard = (item: UpgradeDefinition) => {
    const currentLevel = upgrades[item.category];
    const curLoc = getLocalizedUpgradeText(item, currentLevel, lang);
    const nextTier = item.tiers[currentLevel + 1];
    const nextLoc = nextTier ? getLocalizedUpgradeText(item, currentLevel + 1, lang) : null;
    const maxLevel = item.tiers.length - 1;
    const isTint = item.category === 'window_tint';
    const isMax = !isTint && !nextTier;
    const needsPrivatizationFirst =
      (item.category === 'remove_railway' ||
        item.category === 'banya' ||
        item.category === 'toll_road') &&
      upgrades.privatization < 1;
    const canAfford = isTint ? true : nextTier ? effectiveMoney >= nextTier.price && !needsPrivatizationFirst : false;
    const isHighlight = item.category === 'barrier_auto' || item.category === 'privatization';

    return (
      <div
        key={item.category}
        className={`flex flex-col justify-between p-4 rounded-md border ${
          isHighlight
            ? 'bg-amber-950/20 border-amber-700/50'
            : 'bg-zinc-950/70 border-zinc-800'
        }`}
      >
        <div>
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="text-sm sm:text-base font-semibold text-zinc-100">{curLoc.title}</h3>
            <span className="font-mono-tabular text-xs text-zinc-400 whitespace-nowrap">
              {t.levelWord} {currentLevel + 1} / {maxLevel + 1}
            </span>
          </div>

          <div className="mt-1.5 text-xs sm:text-sm text-zinc-300">
            {t.nowWord} <span className="font-medium text-zinc-100">{curLoc.name}</span>
          </div>
          <p className="mt-0.5 text-xs text-zinc-400 leading-relaxed">{curLoc.description}</p>

          {nextLoc && (
            <div className="mt-2.5 pt-2.5 border-t border-zinc-800/80">
              <div className="text-xs text-amber-400/95 font-medium">
                {t.nextUpgradeWord} {nextLoc.name}
              </div>
              <p className="mt-0.5 text-xs text-zinc-400 leading-relaxed">{nextLoc.description}</p>
            </div>
          )}
        </div>

        <div className="mt-3.5 pt-2 flex items-center justify-between gap-3">
          {isTint ? (
            <>
              <span className="font-mono-tabular text-base font-bold text-emerald-400">0 ₽</span>
              <button
                onClick={() => onBuy('window_tint')}
                disabled={upgrades.windows < 1 && currentLevel === 0}
                className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  upgrades.windows < 1 && currentLevel === 0
                    ? 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                    : currentLevel === 0
                      ? 'bg-amber-500 text-zinc-950 hover:bg-amber-400 cursor-pointer'
                      : 'bg-zinc-700 text-zinc-100 hover:bg-zinc-600 cursor-pointer'
                }`}
              >
                {upgrades.windows < 1 && currentLevel === 0
                  ? t.installWindowsFirst
                  : currentLevel === 0
                    ? t.applyFreeBtn
                    : t.revertTintBtn}
              </button>
            </>
          ) : isMax ? (
            <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-400">
              <Check className="w-4 h-4" />
              {t.maxUpgrade}
            </div>
          ) : (
            <>
              <span className="font-mono-tabular text-base font-bold text-zinc-100">
                {nextLoc!.price.toLocaleString('ru-RU')} ₽
              </span>
              <button
                onClick={() => {
                  if (item.category === 'pool' && canAfford) {
                    setConfirmPoolOpen(true);
                  } else {
                    onBuy(item.category);
                  }
                }}
                disabled={!canAfford}
                className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  canAfford
                    ? 'bg-amber-500 text-zinc-950 hover:bg-amber-400'
                    : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                }`}
              >
                {needsPrivatizationFirst
                  ? t.requiresPrivatization
                  : canAfford
                    ? t.upgradeBtn
                    : t.notEnoughMoney}
              </button>
            </>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-3 sm:p-5">
      <div className="w-full max-w-5xl max-h-[90vh] flex flex-col bg-zinc-900 border border-zinc-700/80 rounded-lg shadow-2xl overflow-hidden">
        {/* Dispatcher PC Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-zinc-800 bg-zinc-950/90 shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded bg-sky-500/15 border border-sky-500/30 text-sky-400">
              <Monitor className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-xl sm:text-2xl tracking-wide text-zinc-100">
                {t.pcWindowTitle} · {dayName}
              </h2>
              <p className="text-xs text-zinc-400 font-mono-tabular">
                {formattedTime}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-right">
              <div className="text-[11px] text-zinc-400">{t.availableFunds}</div>
              <div className="font-mono-tabular text-lg sm:text-xl font-bold text-amber-400">
                {infiniteMoney ? '∞ ₽' : `${money.toLocaleString('ru-RU')} ₽`}
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-2 rounded-md text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 transition-colors cursor-pointer"
              aria-label={t.closeBtn}
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Unified Two-Section Scrollable PC Screen */}
        <div className="flex-1 overflow-y-auto divide-y divide-zinc-800">
          {/* UPPER HALF: SCHEDULE & STATS */}
          <section className="p-5 bg-zinc-950/35 space-y-4">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-sky-400">
              <CalendarClock className="w-4 h-4" />
              <span>{t.pcSectionSchedule}</span>
            </div>

            {tracksRemoved ? (
              <div className="space-y-3">
                <div className="p-4 rounded-md bg-emerald-950/35 border border-emerald-700/60">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-sm font-semibold text-emerald-300">{t.pcTracksRemovedTitle}</div>
                    <div className="text-xs font-mono-tabular text-amber-300">
                      {t.homesteadBasketHeader}: {t.homesteadCropsLabel} {basketCrops} ·{' '}
                      {t.homesteadMushroomsLabel} {basketMushrooms}
                    </div>
                  </div>
                  <p className="text-xs sm:text-sm text-zinc-300 mt-1 leading-relaxed">
                    {t.pcTracksRemovedBody}
                  </p>
                </div>

                {shashlikOrder.status !== 'none' && (
                  <div className="p-3.5 rounded-md bg-amber-950/35 border border-amber-600/60 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <PhoneCall className="w-4 h-4 text-amber-400 shrink-0" />
                      <div>
                        <div className="text-xs font-semibold text-amber-300">
                          {t.shashlikOrderHeader} · {shashlikOrder.customerName}
                        </div>
                        <div className="text-xs text-zinc-200 mt-0.5">
                          {shashlikOrder.status === 'ringing'
                            ? t.shashlikOrderRinging
                            : shashlikOrder.status === 'accepted'
                              ? t.shashlikOrderAccepted
                              : t.shashlikOrderReady}
                        </div>
                      </div>
                    </div>
                    <span className="font-mono-tabular text-sm font-bold text-amber-300">
                      +{shashlikOrder.reward.toLocaleString('ru-RU')} ₽
                    </span>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-md bg-zinc-950/75 border border-zinc-800 space-y-2">
                    <div className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                      {t.homesteadGardenHeader}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {gardenPlots.map((plot, idx) => {
                        const statusLabel =
                          plot.stage === 'empty'
                            ? t.homesteadPlotEmpty
                            : plot.stage === 'ready'
                              ? t.homesteadPlotReady
                              : plot.watered
                                ? `${t.homesteadPlotGrowing} (${Math.round(plot.progress * 100)}%)`
                                : t.homesteadPlotNeedsWater;
                        const badgeCls =
                          plot.stage === 'ready'
                            ? 'text-emerald-400 font-semibold'
                            : plot.stage === 'empty'
                              ? 'text-zinc-400'
                              : plot.watered
                                ? 'text-sky-300'
                                : 'text-amber-400';
                        return (
                          <div
                            key={`${plot.crop}-${idx}`}
                            className="p-2 rounded bg-zinc-900/90 border border-zinc-800 text-xs"
                          >
                            <div className="font-medium text-zinc-100">
                              #{idx + 1} {t.homesteadCropNames[plot.crop]}
                            </div>
                            <div className={`mt-0.5 text-[11px] ${badgeCls}`}>{statusLabel}</div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="p-3.5 rounded-md bg-zinc-950/75 border border-zinc-800 space-y-2">
                    <div className="text-xs font-semibold uppercase tracking-wider text-amber-400">
                      {t.homesteadTasksHeader}
                    </div>
                    <div className="space-y-1.5">
                      {homesteadTasks.map((task) => (
                        <div
                          key={task.id}
                          className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded border text-xs ${
                            task.completed
                              ? 'bg-emerald-950/30 border-emerald-800/50 text-emerald-300'
                              : 'bg-zinc-900/90 border-zinc-800 text-zinc-200'
                          }`}
                        >
                          <span className={task.completed ? 'line-through opacity-80' : ''}>
                            {t.homesteadTaskNames[task.kind]}
                          </span>
                          <span className="font-mono-tabular font-semibold shrink-0 text-amber-300">
                            {task.completed ? '✓' : `+${task.reward} ₽`}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            ) : isWeekend ? (
              <div className="p-4 rounded-md bg-emerald-950/35 border border-emerald-800/50">
                <div className="text-sm font-semibold text-emerald-300">{t.pcWeekendTitle}</div>
                <p className="text-xs sm:text-sm text-zinc-300 mt-1 leading-relaxed">
                  {t.pcWeekendBody}
                </p>
              </div>
            ) : (
              <div className="border border-zinc-800 rounded-md divide-y divide-zinc-800/80 bg-zinc-950/75">
                {visibleTrains.length === 0 ? (
                  <div className="p-3.5 text-xs sm:text-sm text-zinc-400">{t.pcNoTrains}</div>
                ) : (
                  visibleTrains.map((tr) => (
                    <div
                      key={tr.id}
                      className="flex items-center justify-between gap-4 px-4 py-2.5 text-sm"
                    >
                      <div className="flex items-center gap-4 min-w-0">
                        <span className="font-mono-tabular font-bold text-amber-400 shrink-0">
                          {formatInGameTime(tr.arrivalSec)}
                        </span>
                        <div className="min-w-0">
                          <div className="text-zinc-100 font-medium truncate">
                            {localizeTrainCode(tr.code, lang)} {localizeTrainRoute(tr.routeName, lang)}
                          </div>
                          <div className="text-xs text-zinc-400">
                            {t.kindLabels[tr.kind]} · {tr.carCount} ·{' '}
                            {tr.direction === 1 ? t.dirLR : t.dirRL}
                          </div>
                        </div>
                      </div>
                      <span className={`text-xs whitespace-nowrap shrink-0 ${statusColor[tr.status]}`}>
                        {t.statusLabels[tr.status]}
                      </span>
                    </div>
                  ))
                )}
              </div>
            )}

            <div className={`grid grid-cols-2 ${tracksRemoved ? 'sm:grid-cols-3' : 'sm:grid-cols-4'} gap-2.5`}>
              <div className="p-2.5 rounded-md bg-zinc-950/70 border border-zinc-800/80">
                <div className="text-[11px] text-zinc-400">{t.statHandled}</div>
                <div className="font-mono-tabular text-base font-bold text-zinc-100">
                  {stats.trainsHandled}
                </div>
              </div>
              <div className="p-2.5 rounded-md bg-zinc-950/70 border border-zinc-800/80">
                <div className="text-[11px] text-zinc-400">{t.statPerfect}</div>
                <div className="font-mono-tabular text-base font-bold text-emerald-400">
                  {stats.perfectCrossings}
                </div>
              </div>
              {!tracksRemoved && (
                <div className="p-2.5 rounded-md bg-zinc-950/70 border border-zinc-800/80">
                  <div className="text-[11px] text-zinc-400">{t.statViolations}</div>
                  <div className="font-mono-tabular text-base font-bold text-red-400">
                    {stats.missedClosures}
                  </div>
                </div>
              )}
              <div className="p-2.5 rounded-md bg-zinc-950/70 border border-zinc-800/80">
                <div className="text-[11px] text-zinc-400">{t.statEarned}</div>
                <div className="font-mono-tabular text-base font-bold text-amber-400">
                  {stats.totalEarned.toLocaleString(lang === 'en' ? 'en-US' : 'ru-RU')} ₽
                </div>
              </div>
            </div>
          </section>

          {/* LOWER HALF: SOCHI TRIP, PRIVATIZATION & BOOTH UPGRADES */}
          <section className="p-5 space-y-5">
            <div className="p-4 rounded-md bg-sky-950/30 border border-sky-700/60 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-sm font-semibold text-sky-300">
                  <Palmtree className="w-4 h-4 text-amber-400" />
                  <span>{t.sochiTitle}</span>
                </div>
                <p className="text-xs text-zinc-300 leading-relaxed max-w-2xl">{t.sochiDesc}</p>
                {upgrades.sochi_trip >= 1 && (
                  <div className="text-xs font-medium text-emerald-400">{t.sochiOwnedBadge}</div>
                )}
              </div>
              <div className="shrink-0">
                {upgrades.sochi_trip >= 1 ? (
                  <button
                    type="button"
                    onClick={() => {
                      onTravelTo(location === 'sochi' ? 'station' : 'sochi');
                      onClose();
                    }}
                    className="px-4 py-2.5 rounded-md bg-sky-500 hover:bg-sky-400 text-zinc-950 font-semibold text-xs transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {location === 'sochi' ? t.returnStationBtn : t.goToSochiBtn}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={effectiveMoney < 100000}
                    onClick={() => {
                      onBuy('sochi_trip');
                      onClose();
                    }}
                    className={`px-4 py-2.5 rounded-md font-semibold text-xs transition-colors whitespace-nowrap cursor-pointer ${
                      effectiveMoney >= 100000
                        ? 'bg-amber-500 hover:bg-amber-400 text-zinc-950'
                        : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                    }`}
                  >
                    {effectiveMoney >= 100000 ? t.buySochiBtn : `${t.notEnoughMoney} (100 000 ₽)`}
                  </button>
                )}
              </div>
            </div>

            {privatizationUnlocked && (
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-400">
                  <Hammer className="w-4 h-4" />
                  <span>{t.pcSectionPrivatization}</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {privatizationUpgrades.map(renderUpgradeCard)}
                </div>
              </div>
            )}

            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-400">
                <Hammer className="w-4 h-4" />
                <span>{t.pcSectionShop}</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {regularUpgrades.map(renderUpgradeCard)}
              </div>
            </div>
          </section>
        </div>
      </div>

      {confirmPoolOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-lg bg-zinc-900 border border-amber-500/60 p-6 shadow-2xl text-center">
            <h3 className="font-display text-2xl sm:text-3xl font-bold text-amber-400 tracking-wide">
              {t.poolConfirmTitle}
            </h3>
            <p className="mt-2.5 text-sm text-zinc-300 leading-relaxed">
              {t.poolConfirmBody}
            </p>
            <div className="mt-5 grid grid-cols-3 gap-2.5">
              {[t.poolYes, t.poolNo, t.poolDontKnow].map((label) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => {
                    onBuy('pool');
                    setConfirmPoolOpen(false);
                  }}
                  className="px-3 py-2.5 rounded-md bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-sm transition-colors cursor-pointer"
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
