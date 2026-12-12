import { Language, SHORT_DAY_NAMES, SHORT_DAY_NAMES_EN, WEEKDAY_NAMES, WEEKDAY_NAMES_EN } from './types';

export function getAugustDay(dayCount: number): number {
  return Math.max(1, Math.floor(dayCount) + 1);
}

export function formatAugustDate(dayCount: number, lang: Language = 'ru'): string {
  const augDay = getAugustDay(dayCount);
  return lang === 'en' ? `August ${augDay}` : `${augDay} августа`;
}

export function formatShortAugustDate(dayCount: number, lang: Language = 'ru'): string {
  const augDay = getAugustDay(dayCount);
  return lang === 'en' ? `AUG ${augDay}` : `${augDay} АВГ`;
}

export function getWeekdayName(dayCount: number, lang: Language = 'ru', short = false): string {
  const idx = ((Math.floor(dayCount) % 7) + 7) % 7;
  if (short) {
    return (lang === 'en' ? SHORT_DAY_NAMES_EN : SHORT_DAY_NAMES)[idx];
  }
  return (lang === 'en' ? WEEKDAY_NAMES_EN : WEEKDAY_NAMES)[idx];
}

export function getAugustCalendarNote(augustDay: number, lang: Language = 'ru'): string {
  if (lang === 'en') {
    switch (augustDay) {
      case 1:
        return 'Today is my first day at work, I will need to check the calendar tomorrow';
      case 2:
        return 'VDV Day (Airborne Forces Day)';
      case 3:
        return 'Nothing unusual';
      case 4:
        return 'Mosquito invasion forecast today, they recommend staying indoors';
      case 5:
        return 'Spiders usually follow the mosquitoes';
      case 6:
        return 'Village Day! Fireworks at 21:00';
      case 7:
        return 'Gypsy Migration!!!';
      case 8:
        return 'Our dog is back! Watch out though — a flock of runaway geese invaded the crossing!';
      case 9:
        return 'Village Fair across the tracks! Creaky grannies are selling sunflower seeds and veggies.';
      case 10:
        return 'Great Christian Holiday';
      case 11:
        return 'Day of NOT Winning Against the Wolves in Khatsapetovka';
      case 12:
        return 'Ghost Train Day — they say a phantom locomotive glides between real trains...';
      case 13:
        return 'August 13 anomaly: emerald sky and floating cows overhead!';
      default:
        return `Endless August, day ${augustDay}. Keep watch over the crossing.`;
    }
  }

  switch (augustDay) {
    case 1:
      return 'Сегодня мой первый день на работе, нужно будет посмотреть календарь завтра';
    case 2:
      return 'День ВДВ';
    case 3:
      return 'Ничего необычного';
    case 4:
      return 'Сегодня по прогнозу нашествие комаров, рекомендуют сидеть дома';
    case 5:
      return 'За комарами обычно следуют пауки';
    case 6:
      return 'День деревни! Салют в 21:00';
    case 7:
      return 'Миграция цыган!!!';
    case 8:
      return 'Пёс вернулся во двор! Правда, с фермы сбежала стая громких гусей — берегите ноги!';
    case 9:
      return 'Ярмарка за переездом! Страшные бабки продают семечки и овощи.';
    case 10:
      return 'Большой христианский праздник';
    case 11:
      return 'День НЕ победы над волками в Хацапетовке';
    case 12:
      return 'Поезд-призрак: между обычными составами по путям скользит призрачный эшелон...';
    case 13:
      return 'Аномалия 13 августа: изумрудное небо и летающие коровы над Хацапетовкой!';
    default:
      return `Бесконечный август, день ${augustDay}. Следите за переездом.`;
  }
}
