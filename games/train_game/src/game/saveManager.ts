import { deferUnresolvedTrains, generateDailySchedule } from './schedule';
import { GardenCropKind, GardenPlotState, HomesteadTask, HomesteadTaskKind, SaveState } from './types';
import { DEFAULT_UPGRADES } from './upgrades';

const SAVE_KEY = 'railway_crossing_dispatcher_save_v1';

const DEFAULT_CROPS: GardenCropKind[] = ['tomato', 'carrot', 'strawberry', 'pumpkin'];

export function createDefaultGardenPlots(): GardenPlotState[] {
  return DEFAULT_CROPS.map((crop) => ({
    crop,
    stage: 'empty',
    watered: false,
    progress: 0,
  }));
}

export function generateHomesteadTasks(hasBanya: boolean, hasCoffee: boolean): HomesteadTask[] {
  const pool: { kind: HomesteadTaskKind; reward: number }[] = [
    { kind: 'harvest_crop', reward: 900 },
    { kind: 'pick_mushroom', reward: 700 },
    { kind: 'cook_bbq', reward: 840 },
    { kind: 'sell_stall', reward: 1000 },
    { kind: 'play_guitar', reward: 600 },
    { kind: 'play_dog_ball', reward: 640 },
  ];
  if (hasBanya) pool.push({ kind: 'heat_banya', reward: 760 });
  if (hasCoffee) pool.push({ kind: 'brew_coffee', reward: 680 });

  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, 3).map((item, idx) => ({
    id: `${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
    kind: item.kind,
    reward: item.reward,
    completed: false,
  }));
}

export function createInitialSaveState(): SaveState {
  // Start Monday at 07:30 in-game (07:30 / 24 * 600s = 187.5s)
  return {
    version: 3,
    dayCount: 0,
    timeSec: 187.5,
    money: 0,
    reputation: 85,
    upgrades: { ...DEFAULT_UPGRADES },
    stats: {
      trainsHandled: 0,
      perfectCrossings: 0,
      missedClosures: 0,
      falseClosures: 0,
      daysWorked: 0,
      totalEarned: 0,
      dogsFed: 0,
    },
    schedule: generateDailySchedule(0, true),
    lastSavedAt: Date.now(),
    postmanWarningSent: false,
    nightKnocksThisWeek: 0,
    lastNightKnockDay: -99,
    gardenPlots: createDefaultGardenPlots(),
    basketCrops: 0,
    basketMushrooms: 0,
    homesteadTasks: generateHomesteadTasks(false, false),
    shellsCollected: 0,
    currentLocation: 'station',
    cellarFinds: [],
    cellarNodesDay: -1,
    cellarNodesHarvested: [],
  };
}

export function saveGameProgress(state: SaveState): boolean {
  try {
    const payload: SaveState = {
      ...state,
      lastSavedAt: Date.now(),
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

export function loadGameProgress(): SaveState | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SaveState;
    if (
      typeof parsed !== 'object' ||
      parsed === null ||
      typeof parsed.dayCount !== 'number' ||
      typeof parsed.timeSec !== 'number' ||
      typeof parsed.money !== 'number' ||
      !parsed.upgrades
    ) {
      return null;
    }
    const base = createInitialSaveState();
    const migratedSchedule = Array.isArray(parsed.schedule)
      ? parsed.schedule.map((tr) => ({
          ...tr,
          warnedHour: Boolean((tr as unknown as { warnedHour?: boolean }).warnedHour),
          announcedPA: Boolean((tr as unknown as { announcedPA?: boolean }).announcedPA),
        }))
      : base.schedule;
    const resumedSchedule = deferUnresolvedTrains(migratedSchedule, parsed.timeSec);

    const mergedUpgrades = {
      ...DEFAULT_UPGRADES,
      ...parsed.upgrades,
    };
    const migratedState: SaveState = {
      ...base,
      ...parsed,
      version: 3,
      money: parsed.money,
      upgrades: mergedUpgrades,
      stats: {
        ...base.stats,
        ...(parsed.stats || {}),
      },
      schedule: resumedSchedule,
      gardenPlots:
        Array.isArray(parsed.gardenPlots) && parsed.gardenPlots.length === 4
          ? parsed.gardenPlots
          : createDefaultGardenPlots(),
      basketCrops: typeof parsed.basketCrops === 'number' ? parsed.basketCrops : 0,
      basketMushrooms: typeof parsed.basketMushrooms === 'number' ? parsed.basketMushrooms : 0,
      homesteadTasks:
        Array.isArray(parsed.homesteadTasks) && parsed.homesteadTasks.length > 0
          ? parsed.homesteadTasks
          : generateHomesteadTasks(mergedUpgrades.banya >= 1, mergedUpgrades.coffee >= 1),
      shellsCollected: typeof parsed.shellsCollected === 'number' ? parsed.shellsCollected : 0,
      currentLocation:
        parsed.currentLocation === 'sochi' && mergedUpgrades.sochi_trip >= 1
          ? 'sochi'
          : parsed.currentLocation === 'cellar'
            ? 'cellar'
            : 'station',
      cellarFinds: Array.isArray(parsed.cellarFinds) ? parsed.cellarFinds : [],
      cellarNodesDay: typeof parsed.cellarNodesDay === 'number' ? parsed.cellarNodesDay : -1,
      cellarNodesHarvested: Array.isArray(parsed.cellarNodesHarvested) ? parsed.cellarNodesHarvested : [],
    };

    return migratedState;
  } catch {
    return null;
  }
}

export function clearSavedProgress(): void {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // ignore storage errors
  }
}
