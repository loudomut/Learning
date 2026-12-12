export type TrainKind =
  | 'express'
  | 'passenger'
  | 'freight'
  | 'elektrichka'
  | 'locomotive'
  | 'tram';

export type RadioStation = 'off' | 'chanson' | 'talk' | 'lounge' | 'ambient';

export type Language = 'ru' | 'en';

export interface ScheduledTrain {
  id: string;
  kind: TrainKind;
  code: string;
  routeName: string;
  /** Scheduled arrival time at x=0 crossing in real-seconds from 00:00 of that day (0..600) */
  arrivalSec: number;
  /** Direction: 1 = -X -> +X, -1 = +X -> -X */
  direction: 1 | -1;
  /** Number of wagons/units (freight can be up to 50!) */
  carCount: number;
  /** Speed in world units (meters) per real second */
  speed: number;
  /** Status during the current day */
  status: 'scheduled' | 'approaching' | 'passing' | 'passed';
  /** Whether the 1-in-game-hour (25 real sec) warning was triggered */
  warnedHour: boolean;
  /** Whether the PA loudspeaker announcement was triggered */
  announcedPA: boolean;
  /** Whether this train is an unexpected tram surprise */
  isSurprise?: boolean;
  /** Whether this train is a spectral ghost train (August 12 event) */
  isGhost?: boolean;
}

export type UpgradeCategory =
  | 'barrier_auto'
  | 'bed'
  | 'fridge'
  | 'toilet'
  | 'dog_house'
  | 'dog_bowl'
  | 'walls'
  | 'windows'
  | 'window_tint'
  | 'floor'
  | 'ceiling'
  | 'comfort'
  | 'pool'
  | 'coffee'
  | 'yard_decor'
  | 'privatization'
  | 'remove_railway'
  | 'banya'
  | 'toll_road'
  | 'bird_rifle'
  | 'sochi_trip';

export type UpgradeLevels = Record<UpgradeCategory, number>;

export interface CheatsState {
  infiniteMoney: boolean;
  bearCompanion: boolean;
  zombieInvasion: boolean;
  superSprint: boolean;
  deathRace: boolean;
  deathRaceCount: number;
}

export type WorldLocation = 'station' | 'sochi' | 'cellar';

export interface ShashlikOrder {
  status: 'none' | 'ringing' | 'accepted' | 'ready';
  reward: number;
  customerName: string;
}

export interface GameStats {
  trainsHandled: number;
  perfectCrossings: number;
  missedClosures: number;
  falseClosures: number;
  daysWorked: number;
  totalEarned: number;
  dogsFed: number;
}

export type GardenCropKind = 'tomato' | 'carrot' | 'strawberry' | 'pumpkin';

export interface GardenPlotState {
  crop: GardenCropKind;
  stage: 'empty' | 'growing' | 'ready';
  watered: boolean;
  progress: number; // 0..1
}

export type HomesteadTaskKind =
  | 'harvest_crop'
  | 'pick_mushroom'
  | 'cook_bbq'
  | 'sell_stall'
  | 'heat_banya'
  | 'play_guitar'
  | 'play_dog_ball'
  | 'brew_coffee';

export interface HomesteadTask {
  id: string;
  kind: HomesteadTaskKind;
  reward: number;
  completed: boolean;
}

export interface SaveState {
  version: number;
  dayCount: number; // 0 = Monday, 1 = Tuesday, ..., 5 = Saturday, 6 = Sunday
  timeSec: number; // 0..600 (600s = 24h in-game)
  money: number;
  reputation: number; // 0..100
  upgrades: UpgradeLevels;
  stats: GameStats;
  schedule: ScheduledTrain[];
  lastSavedAt: number;
  postmanWarningSent?: boolean;
  privatizationOfferReceived?: boolean;
  privatizationUnlocked?: boolean;
  nightKnocksThisWeek?: number;
  lastNightKnockDay?: number;
  testGrant100kApplied?: boolean;
  gardenPlots?: GardenPlotState[];
  basketCrops?: number;
  basketMushrooms?: number;
  homesteadTasks?: HomesteadTask[];
  shellsCollected?: number;
  currentLocation?: WorldLocation;
  cellarFinds?: string[];
  cellarNodesDay?: number;
  cellarNodesHarvested?: number[];
}

export interface DispatcherMessage {
  id: string;
  text: string;
  tone: 'info' | 'warning' | 'danger' | 'success';
  timestamp: number;
}

export type InteractiveTarget =
  | { type: 'barrier_console'; label: string }
  | { type: 'monitor'; label: string }
  | { type: 'clock'; label: string }
  | { type: 'chair'; label: string }
  | { type: 'bed'; label: string }
  | { type: 'fridge'; label: string }
  | { type: 'dog_food'; label: string }
  | { type: 'tomato'; label: string }
  | { type: 'cola'; label: string }
  | { type: 'toilet'; label: string }
  | { type: 'bathroom_door'; label: string }
  | { type: 'exterior_door'; label: string }
  | { type: 'dog_bowl'; label: string }
  | { type: 'dog'; label: string }
  | { type: 'radio'; label: string }
  | { type: 'postman_letter'; label: string }
  | { type: 'eerie_note'; label: string }
  | { type: 'pool'; label: string }
  | { type: 'coffee'; label: string }
  | { type: 'banya'; label: string }
  | { type: 'banya_door'; label: string }
  | { type: 'cellar_hatch'; label: string }
  | { type: 'cellar_hole'; label: string }
  | { type: 'cellar_ladder'; label: string }
  | { type: 'cellar_find'; id: string; label: string }
  | { type: 'cellar_node'; index: number; label: string }
  | { type: 'yard_gate'; label: string }
  | { type: 'desk_fan'; label: string }
  | { type: 'desk_duck'; label: string }
  | { type: 'desk_phone'; label: string }
  | { type: 'light_switch'; label: string }
  | { type: 'guitar'; label: string }
  | { type: 'dog_ball'; label: string }
  | { type: 'garden_plot'; index: number; label: string }
  | { type: 'bbq_grill'; label: string }
  | { type: 'roadside_stall'; label: string }
  | { type: 'yard_mushroom'; index: number; label: string }
  | { type: 'sochi_lounger'; index: number; label: string }
  | { type: 'sochi_bar'; label: string }
  | { type: 'sochi_reception'; label: string }
  | { type: 'sochi_restaurant'; label: string }
  | { type: 'sochi_door'; index: number; label: string }
  | { type: 'sochi_shell'; index: number; label: string }
  | { type: 'sochi_bed'; label: string }
  | { type: 'sochi_return'; label: string }
  | { type: 'sniper_rifle'; label: string }
  | { type: 'calendar'; label: string };

export interface GameHudSnapshot {
  dayCount: number;
  augustDay: number;
  dayName: string;
  isWeekend: boolean;
  isNight: boolean;
  isSunny: boolean;
  isRaining: boolean;
  formattedTime: string;
  timeSec: number;
  money: number;
  reputation: number;
  barrierDown: boolean;
  barrierProgress: number; // 0 = open, 1 = closed
  isSeated: boolean;
  isOnLounger: boolean;
  isSwimming: boolean;
  isOutside: boolean;
  location: WorldLocation;
  holdingDogFood: boolean;
  holdingTomato: boolean;
  holdingSniper: boolean;
  sniperScoped: boolean;
  holdingPistol: boolean;
  holdingDualPistols: boolean;
  playerHp: number;
  ninjaHp: number;
  ninjaMaxHp: number;
  ninjasAlive: number;
  ninjasTotal: number;
  cheats: CheatsState;
  dogFedToday: boolean;
  nearConsole: boolean;
  activeTrainName: string | null;
  activeTrainProgress: string | null;
  nextTrain: ScheduledTrain | null;
  nextTrainEtaGameMins: number | null;
  schedule: ScheduledTrain[];
  upgrades: UpgradeLevels;
  stats: GameStats;
  hoveredTarget: InteractiveTarget | null;
  pointerLocked: boolean;
  fridgeOpen: boolean;
  driversAngryCount: number;
  canSleep: boolean;
  radioStation: RadioStation;
  postmanWaiting: boolean;
  eerieNoteWaiting: boolean;
  coffeeSprintSec: number;
  privatizationUnlocked: boolean;
  gardenPlots: GardenPlotState[];
  basketCrops: number;
  basketMushrooms: number;
  homesteadTasks: HomesteadTask[];
  shashlikOrder: ShashlikOrder;
  shellsCollected: number;
  shellsTotal: number;
  flashlightOn: boolean;
  cellarFindsCount: number;
  cellarFindsTotal: number;
}

export const DAY_CYCLE_REAL_SECONDS = 600; // 10 real minutes = 24 game hours
export const ONE_GAME_HOUR_REAL_SEC = DAY_CYCLE_REAL_SECONDS / 24; // 25 real seconds = 1 game hour

export const WEEKDAY_NAMES = [
  'Понедельник',
  'Вторник',
  'Среда',
  'Четверг',
  'Пятница',
  'Суббота',
  'Воскресенье',
] as const;

export const WEEKDAY_NAMES_EN = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
] as const;

export const SHORT_DAY_NAMES = ['ПН', 'ВТ', 'СР', 'ЧТ', 'ПТ', 'СБ', 'ВС'] as const;
export const SHORT_DAY_NAMES_EN = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'] as const;
