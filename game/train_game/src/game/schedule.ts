import { DAY_CYCLE_REAL_SECONDS, Language, ScheduledTrain, TrainKind } from './types';

const TRAIN_ROUTE_EN: Record<string, string> = {
  'Москва — Иркутск': 'Moscow — Irkutsk',
  '«Россия» Москва — Владивосток': '"Rossiya" Moscow — Vladivostok',
  'Санкт-Петербург — Мурманск': 'St. Petersburg — Murmansk',
  'Казань — Екатеринбург': 'Kazan — Yekaterinburg',
  'Новосибирск — Адлер': 'Novosibirsk — Adler',
  'Самара — Нижневартовск': 'Samara — Nizhnevartovsk',
  'Красноярск — Чита': 'Krasnoyarsk — Chita',
  'Уфа — Тюмень': 'Ufa — Tyumen',
  'Воронеж — Архангельск': 'Voronezh — Arkhangelsk',
  '«Стриж» Москва — Нижний Новгород': '"Strizh" Moscow — Nizhny Novgorod',
  '«Сапсан» Санкт-Петербург — Москва': '"Sapsan" St. Petersburg — Moscow',
  '«Ласточка» Краснодар — Сочи': '"Lastochka" Krasnodar — Sochi',
  '«Невский экспресс»': '"Nevsky Express"',
  'Электричка Вятка — Сортировочная': 'Commuter Vyatka — Marshalling Yard',
  'Электричка Посёлок Лесной — Вокзал': 'Commuter Lesnoy — Central Station',
  'Пригородный Депо — Луговая': 'Suburban Depot — Lugovaya',
  'Электричка Берёзовка — Город-2': 'Commuter Beryozovka — City-2',
  'Товарный (Уголь Кузбасса)': 'Freight (Kuzbass Coal)',
  'Тяжёлый товарный (50 вагонов)': 'Heavy Freight (50 cars)',
  'Товарный (Цистерны и лес)': 'Freight (Tankers & Timber)',
  'Рудовозный состав (50 вагонов)': 'Ore Train (50 cars)',
  'Одиночный тягач ТЭП70': 'Solo Locomotive TEP70',
  'Маневровый тепловоз ЧМЭ3': 'Shunter Diesel ChME3',
  'Одиночный электровоз ВЛ80': 'Solo Electric VL80',
  'Трамвай (Внеплановый перегон)': 'Tram (Unscheduled Run)',
  'Трамвай №3 (Служебный рейс)': 'Tram #3 (Service Run)',
  'Трамвай «Депо — Заречье»': 'Tram "Depot — Zarechye"',
  'Поезд-призрак': 'Ghost Train',
};

export function localizeTrainCode(code: string, lang: Language): string {
  if (lang !== 'en') return code;
  return code
    .replace(/^№/, '#')
    .replace(/^ЭКС-/, 'EXP-')
    .replace(/^ГР-/, 'FR-')
    .replace(/^РЕЗ-/, 'LOC-')
    .replace(/^Тр-/, 'TR-')
    .replace(/^ПЗ-/, 'GT-');
}

export function localizeTrainRoute(routeName: string, lang: Language): string {
  if (lang !== 'en') return routeName;
  return TRAIN_ROUTE_EN[routeName] ?? routeName;
}

const PASSENGER_ROUTES = [
  { code: '№42', route: 'Москва — Иркутск' },
  { code: '№002', route: '«Россия» Москва — Владивосток' },
  { code: '№108', route: 'Санкт-Петербург — Мурманск' },
  { code: '№16', route: 'Казань — Екатеринбург' },
  { code: '№84', route: 'Новосибирск — Адлер' },
  { code: '№55', route: 'Самара — Нижневартовск' },
  { code: '№78', route: 'Красноярск — Чита' },
  { code: '№124', route: 'Уфа — Тюмень' },
  { code: '№210', route: 'Воронеж — Архангельск' },
];

const EXPRESS_ROUTES = [
  { code: 'ЭКС-701', route: '«Стриж» Москва — Нижний Новгород' },
  { code: 'ЭКС-754', route: '«Сапсан» Санкт-Петербург — Москва' },
  { code: 'ЭКС-812', route: '«Ласточка» Краснодар — Сочи' },
  { code: 'ЭКС-720', route: '«Невский экспресс»' },
];

const ELEKTRICHKA_ROUTES = [
  { code: '№6114', route: 'Электричка Вятка — Сортировочная' },
  { code: '№6402', route: 'Электричка Посёлок Лесной — Вокзал' },
  { code: '№6219', route: 'Пригородный Депо — Луговая' },
  { code: '№6508', route: 'Электричка Берёзовка — Город-2' },
];

const FREIGHT_ROUTES = [
  { code: 'ГР-2408', route: 'Товарный (Уголь Кузбасса)' },
  { code: 'ГР-3115', route: 'Тяжёлый товарный (50 вагонов)' },
  { code: 'ГР-1904', route: 'Товарный (Цистерны и лес)' },
  { code: 'ГР-2770', route: 'Рудовозный состав (50 вагонов)' },
];

const LOCO_ROUTES = [
  { code: 'РЕЗ-09', route: 'Одиночный тягач ТЭП70' },
  { code: 'РЕЗ-14', route: 'Маневровый тепловоз ЧМЭ3' },
  { code: 'РЕЗ-22', route: 'Одиночный электровоз ВЛ80' },
];

const TRAM_ROUTES = [
  { code: 'Тр-7', route: 'Трамвай (Внеплановый перегон)' },
  { code: 'Тр-3', route: 'Трамвай №3 (Служебный рейс)' },
  { code: 'Тр-11', route: 'Трамвай «Депо — Заречье»' },
];

function randRange(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function createTrainDescriptor(
  id: string,
  kind: TrainKind,
  arrivalSec: number,
  forceHeavy50Freight = false,
): ScheduledTrain {
  const direction: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
  switch (kind) {
    case 'express': {
      const info = pick(EXPRESS_ROUTES);
      return {
        id,
        kind,
        code: info.code,
        routeName: info.route,
        arrivalSec,
        direction,
        carCount: 8,
        speed: 30,
        status: 'scheduled',
        warnedHour: false,
        announcedPA: false,
      };
    }
    case 'passenger': {
      const info = pick(PASSENGER_ROUTES);
      return {
        id,
        kind,
        code: info.code,
        routeName: info.route,
        arrivalSec,
        direction,
        carCount: 10 + Math.floor(Math.random() * 5),
        speed: 18.5,
        status: 'scheduled',
        warnedHour: false,
        announcedPA: false,
      };
    }
    case 'freight': {
      const is50 = forceHeavy50Freight || Math.random() < 0.45;
      const info = is50 ? pick([FREIGHT_ROUTES[1], FREIGHT_ROUTES[3]]) : pick([FREIGHT_ROUTES[0], FREIGHT_ROUTES[2]]);
      const carCount = is50 ? 50 : 24 + Math.floor(Math.random() * 14);
      // Noticeably slower heavy freight!
      const speed = is50 ? 9.2 : 11.2;
      return {
        id,
        kind,
        code: info.code,
        routeName: info.route,
        arrivalSec,
        direction,
        carCount,
        speed,
        status: 'scheduled',
        warnedHour: false,
        announcedPA: false,
      };
    }
    case 'elektrichka': {
      const info = pick(ELEKTRICHKA_ROUTES);
      return {
        id,
        kind,
        code: info.code,
        routeName: info.route,
        arrivalSec,
        direction,
        carCount: 6,
        speed: 16.5,
        status: 'scheduled',
        warnedHour: false,
        announcedPA: false,
      };
    }
    case 'locomotive': {
      const info = pick(LOCO_ROUTES);
      return {
        id,
        kind,
        code: info.code,
        routeName: info.route,
        arrivalSec,
        direction,
        carCount: 1,
        speed: 15.5,
        status: 'scheduled',
        warnedHour: false,
        announcedPA: false,
      };
    }
    case 'tram': {
      const info = pick(TRAM_ROUTES);
      return {
        id,
        kind,
        code: info.code,
        routeName: info.route,
        arrivalSec,
        direction,
        carCount: Math.random() < 0.5 ? 1 : 2,
        speed: 12.0,
        status: 'scheduled',
        warnedHour: false,
        announcedPA: false,
        isSurprise: true,
      };
    }
  }
}

/**
 * Generates a day's train schedule.
 * Guarantees every player sees all 6 types (including solo locomotive, tram, and slow 50-car freight)
 * within the very first two days, and rotates fairly afterward.
 */
export function generateDailySchedule(dayCount: number, isFirstDayStart = false): ScheduledTrain[] {
  const weekday = dayCount % 7;
  if (weekday >= 5) {
    return [];
  }

  // Day 1 (Monday): leave the player time to learn the console before the first passenger train.
  if (isFirstDayStart) {
    const t1: ScheduledTrain = {
      id: `d${dayCount}-t1`,
      kind: 'passenger',
      code: '№42',
      routeName: 'Москва — Иркутск',
      arrivalSec: 258, // 70.5s after 07:30; the first warning gives a full 25 seconds to react.
      direction: 1,
      carCount: 11,
      speed: 18.5,
      status: 'scheduled',
      warnedHour: false,
      announcedPA: false,
    };
    const t2 = createTrainDescriptor(`d${dayCount}-t2`, 'locomotive', 375);
    const t3 = createTrainDescriptor(`d${dayCount}-t3`, 'tram', 515);
    return [t1, t2, t3];
  }

  // Day 2 (Tuesday): Slow noisy 50-car Freight + Elektrichka + Express
  if (dayCount % 7 === 1) {
    return [
      createTrainDescriptor(`d${dayCount}-t1`, 'freight', randRange(185, 250), true),
      createTrainDescriptor(`d${dayCount}-t2`, 'elektrichka', randRange(340, 415)),
      createTrainDescriptor(`d${dayCount}-t3`, 'express', randRange(490, 565)),
    ];
  }

  // Remaining weekdays: balanced rotation ensuring locomotive, tram & 50-car freight appear every ~2 days
  const twoDayOneNight = Math.random() < 0.7;
  const cycleTypes: [TrainKind, TrainKind, TrainKind][] = [
    ['passenger', 'tram', 'freight'],
    ['locomotive', 'express', 'elektrichka'],
    ['freight', 'passenger', 'tram'],
    ['elektrichka', 'locomotive', 'express'],
  ];
  const trio = cycleTypes[dayCount % cycleTypes.length];
  const force50 = dayCount % 2 === 1;

  if (twoDayOneNight) {
    return [
      createTrainDescriptor(`d${dayCount}-t1`, trio[0], randRange(185, 265), force50),
      createTrainDescriptor(`d${dayCount}-t2`, trio[1], randRange(335, 420), force50),
      createTrainDescriptor(`d${dayCount}-t3`, trio[2], randRange(485, 570), force50),
    ].sort((a, b) => a.arrivalSec - b.arrivalSec);
  }

  return [
    createTrainDescriptor(`d${dayCount}-t1`, trio[0], randRange(40, 115), force50),
    createTrainDescriptor(`d${dayCount}-t2`, trio[1], randRange(235, 365), force50),
    createTrainDescriptor(`d${dayCount}-t3`, trio[2], randRange(490, 570), force50),
  ].sort((a, b) => a.arrivalSec - b.arrivalSec);
}

/** Give the player a fresh approach window after a saved session or an off-duty location. */
export function deferUnresolvedTrains(schedule: ScheduledTrain[], timeSec: number): ScheduledTrain[] {
  return schedule.map((train): ScheduledTrain => {
    if (train.status === 'passed') return train;
    const spawnLead = 92 / Math.max(1, train.speed);
    const minimumLead = Math.max(35, spawnLead + 20);
    if (
      train.status === 'approaching' ||
      train.status === 'passing' ||
      train.arrivalSec - timeSec < minimumLead
    ) {
      return {
        ...train,
        arrivalSec: Math.max(train.arrivalSec, timeSec + minimumLead),
        status: 'scheduled',
        warnedHour: false,
        announcedPA: false,
      };
    }
    return train;
  });
}

export function formatInGameTime(timeSec: number): string {
  const norm = ((timeSec % DAY_CYCLE_REAL_SECONDS) + DAY_CYCLE_REAL_SECONDS) % DAY_CYCLE_REAL_SECONDS;
  const totalGameMinutes = Math.floor((norm / DAY_CYCLE_REAL_SECONDS) * 24 * 60);
  const hours = Math.floor(totalGameMinutes / 60) % 24;
  const mins = totalGameMinutes % 60;
  return `${hours.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}`;
}

export function getInGameHour(timeSec: number): number {
  const norm = ((timeSec % DAY_CYCLE_REAL_SECONDS) + DAY_CYCLE_REAL_SECONDS) % DAY_CYCLE_REAL_SECONDS;
  return (norm / DAY_CYCLE_REAL_SECONDS) * 24;
}
