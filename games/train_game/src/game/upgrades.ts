import { Language, UpgradeCategory, UpgradeLevels } from './types';

export interface UpgradeTier {
  level: number;
  name: string;
  description: string;
  nameEn: string;
  descriptionEn: string;
  price: number;
}

export interface UpgradeDefinition {
  category: UpgradeCategory;
  title: string;
  titleEn: string;
  tiers: UpgradeTier[];
}

export const DEFAULT_UPGRADES: UpgradeLevels = {
  barrier_auto: 0,
  bed: 0,
  fridge: 0,
  toilet: 0,
  dog_house: 0,
  dog_bowl: 0,
  walls: 0,
  windows: 0,
  window_tint: 0,
  floor: 0,
  ceiling: 0,
  comfort: 0,
  pool: 0,
  coffee: 0,
  yard_decor: 0,
  privatization: 0,
  remove_railway: 0,
  banya: 0,
  toll_road: 0,
  bird_rifle: 0,
  sochi_trip: 0,
};

export const BASE_MAXABLE_CATEGORIES: UpgradeCategory[] = [
  'barrier_auto',
  'dog_house',
  'dog_bowl',
  'bed',
  'fridge',
  'toilet',
  'walls',
  'windows',
  'floor',
  'ceiling',
  'comfort',
  'coffee',
  'yard_decor',
  'pool',
];

export const PRIVATIZATION_CATEGORIES: UpgradeCategory[] = [
  'privatization',
  'remove_railway',
  'banya',
  'toll_road',
];

export const SPECIAL_TRAVEL_CATEGORIES: UpgradeCategory[] = ['sochi_trip'];

export const UPGRADE_CATALOG: UpgradeDefinition[] = [
  {
    category: 'barrier_auto',
    title: 'Автоматика шлагбаума',
    titleEn: 'Barrier Automation',
    tiers: [
      {
        level: 0,
        name: 'Ручной привод',
        nameEn: 'Manual Lever',
        description: 'Шлагбаум поднимается и опускается только вручную с пульта.',
        descriptionEn: 'Barrier must be raised and lowered manually from the desk lever.',
        price: 0,
      },
      {
        level: 1,
        name: 'Автоматическое поднятие',
        nameEn: 'Auto-Raise System',
        description: 'Шлагбаум автоматически открывается после прохода каждого поезда.',
        descriptionEn: 'Automatically raises the barrier once a train clears the crossing.',
        price: 3000,
      },
      {
        level: 2,
        name: 'Автоподнятие + Автоопускание',
        nameEn: 'Full Automation (Raise + Lower)',
        description: 'Полная автоматика: сама опускает шлагбаум перед поездом и поднимает после.',
        descriptionEn: 'Full automation: lowers before any approaching train and raises afterward.',
        price: 5000,
      },
    ],
  },
  {
    category: 'dog_house',
    title: 'Место для собаки',
    titleEn: 'Dog Bed & Shelter',
    tiers: [
      {
        level: 0,
        name: 'Сырая земля',
        nameEn: 'Bare Ground',
        description: 'Пёс спит прямо на земле рядом с крыльцом.',
        descriptionEn: 'The stray dog sleeps directly on the bare dirt by the porch.',
        price: 0,
      },
      {
        level: 1,
        name: 'Тряпка',
        nameEn: 'Old Rag Mat',
        description: 'Старая тёплая тряпка, чтобы собака не лежала на голой земле.',
        descriptionEn: 'A worn cloth rag keeping the dog off the cold ground.',
        price: 200,
      },
      {
        level: 2,
        name: 'Мягкая лежанка',
        nameEn: 'Cozy Cushion Bed',
        description: 'Уютная круглая лежанка с мягкими бортиками.',
        descriptionEn: 'A soft padded pet bed with raised bolsters.',
        price: 650,
      },
      {
        level: 3,
        name: 'Тесный домик',
        nameEn: 'Cramped Little Shack',
        description: 'Небольшой сколоченный домик из фанеры — тесновато, но укрывает от дождя.',
        descriptionEn: 'A small makeshift wooden shelter — snug, yet keeps the rain out.',
        price: 1500,
      },
      {
        level: 4,
        name: 'Настоящая будка',
        nameEn: 'Proper Wooden Doghouse',
        description: 'Просторная утеплённая будка с двускатной крышей и табличкой.',
        descriptionEn: 'A sturdy insulated doghouse with a pitched roof and nameplate.',
        price: 3200,
      },
    ],
  },
  {
    category: 'dog_bowl',
    title: 'Миска для собаки',
    titleEn: 'Dog Food Bowl',
    tiers: [
      {
        level: 0,
        name: 'Газета',
        nameEn: 'Old Newspaper',
        description: 'Корм приходится сыпать прямо на расстеленную газету.',
        descriptionEn: 'Kibble is poured onto a folded sheet of old newspaper.',
        price: 0,
      },
      {
        level: 1,
        name: 'Жёлтая тарелка',
        nameEn: 'Yellow Plate',
        description: 'Простая жёлтая пластиковая тарелка — уже аккуратнее.',
        descriptionEn: 'A simple yellow plastic plate — much cleaner than paper.',
        price: 150,
      },
      {
        level: 2,
        name: 'Красивая красная миска',
        nameEn: 'Nice Red Bowl',
        description: 'Глубокая эмалированная красная миска с хромированным ободком.',
        descriptionEn: 'A deep glossy red enamel bowl with a stainless rim.',
        price: 550,
      },
      {
        level: 3,
        name: 'Золотая блестящая миска',
        nameEn: 'Shiny Gold Bowl',
        description: 'Роскошная полированная золотая миска для самого верного пса.',
        descriptionEn: 'A gleaming polished gold bowl fit for the luckiest station dog.',
        price: 1800,
      },
    ],
  },
  {
    category: 'bed',
    title: 'Спальное место',
    titleEn: 'Sleeping Spot',
    tiers: [
      {
        level: 0,
        name: 'Пакет на полу',
        nameEn: 'Plastic Bag on Floor',
        description: 'Шуршащий полиэтиленовый пакет в углу на холодных досках.',
        descriptionEn: 'A crinkly plastic sheet in the corner on cold planks.',
        price: 0,
      },
      {
        level: 1,
        name: 'Картонка',
        nameEn: 'Cardboard Sheets',
        description: 'Плотный гофрокартон от старых коробок — уже не так тянет от пола.',
        descriptionEn: 'Thick cardboard flattening out the drafty floorboards.',
        price: 350,
      },
      {
        level: 2,
        name: 'Матрас на полу',
        nameEn: 'Floor Mattress',
        description: 'Потрёпанный полосатый матрас. Скромно, но спина скажет спасибо.',
        descriptionEn: 'A worn striped mattress. Humble, yet kind to your back.',
        price: 850,
      },
      {
        level: 3,
        name: 'Кровать с торчащими пружинами',
        nameEn: 'Squeaky Spring Bed',
        description: 'Старая железная сетка и продавленный матрас с вылезшими пружинами.',
        descriptionEn: 'An iron frame with a saggy mattress and poking coils.',
        price: 1650,
      },
      {
        level: 4,
        name: 'Нормальная кровать',
        nameEn: 'Proper Wooden Bed',
        description: 'Крепкая деревянная кровать со свежим бельём и мягкой подушкой.',
        descriptionEn: 'A solid wooden bed with crisp sheets and a plush pillow.',
        price: 3200,
      },
      {
        level: 5,
        name: 'Большая кровать с золотым изголовьем',
        nameEn: 'Royal Gold-Headboard Bed',
        description: 'Роскошное широкое ложе с резным золотым изголовьем и бархатным пледом.',
        descriptionEn: 'A grand double bed with a carved gold headboard and velvet throw.',
        price: 7500,
      },
    ],
  },
  {
    category: 'fridge',
    title: 'Холодильник',
    titleEn: 'Refrigerator',
    tiers: [
      {
        level: 0,
        name: 'Ржавый холодильник с какашкой внутри',
        nameEn: 'Rusty Fridge with Mystery Mess',
        description: 'Дверца едва держится, внутри протухшая загадка прошлых жильцов.',
        descriptionEn: 'Barely closes, holding a foul souvenir from the previous tenant.',
        price: 0,
      },
      {
        level: 1,
        name: 'Маленький плохой холодильник',
        nameEn: 'Small Rattling Mini-Fridge',
        description: 'Пожелтевший мини-холодильник: тарахтит как дизель, но хоть чистый.',
        descriptionEn: 'Yellowed mini-fridge that hums like a diesel, yet clean inside.',
        price: 550,
      },
      {
        level: 2,
        name: 'Холодильник побольше',
        nameEn: 'Standard Family Fridge',
        description: 'Надёжный бытовой холодильник с морозилкой для бутербродов и колы.',
        descriptionEn: 'Reliable white refrigerator stocked with cold cola and snacks.',
        price: 1900,
      },
      {
        level: 3,
        name: 'Большой двухдверный холодильник',
        nameEn: 'Large Steel Double Fridge',
        description: 'Широкий стальной красавец с подсветкой и ледогенератором.',
        descriptionEn: 'Brushed steel unit with bright interior lighting and ice maker.',
        price: 4800,
      },
    ],
  },
  {
    category: 'toilet',
    title: 'Санузел / туалет',
    titleEn: 'Bathroom / Toilet',
    tiers: [
      {
        level: 0,
        name: 'Дыра в полу',
        nameEn: 'Hole in the Floor',
        description: 'Тёмный проём прямо в деревянном настиле в отдельном санузле.',
        descriptionEn: 'A dark hole cut straight into the bathroom floorboards.',
        price: 0,
      },
      {
        level: 1,
        name: 'Доска-перекладина возле дыры',
        nameEn: 'Plank Footrest',
        description: 'Две крепкие доски по краям — уже устойчивее и надёжнее.',
        descriptionEn: 'Two sturdy wooden planks flanking the opening.',
        price: 250,
      },
      {
        level: 2,
        name: 'Обычный, но очень плохой унитаз',
        nameEn: 'Cracked Old Toilet',
        description: 'Покосившийся старый фаянс со сколами и гудящим бачком.',
        descriptionEn: 'Chipped stained porcelain with a noisy groaning cistern.',
        price: 950,
      },
      {
        level: 3,
        name: 'Хороший унитаз',
        nameEn: 'Clean Modern Toilet',
        description: 'Чистый современный унитаз с удобным сиденьем и тихим смывом.',
        descriptionEn: 'Clean white ceramic toilet with quiet flush.',
        price: 2400,
      },
      {
        level: 4,
        name: 'Технологичный японский унитаз',
        nameEn: 'High-Tech Japanese Bidet',
        description: 'Подогрев, автоподъём крышки, подсветка и пульт управления на стене.',
        descriptionEn: 'Heated seat, auto-open lid, LED glow, and wall control panel.',
        price: 6500,
      },
    ],
  },
  {
    category: 'walls',
    title: 'Стены и отделка',
    titleEn: 'Walls & Finish',
    tiers: [
      {
        level: 0,
        name: 'Разруха и голый бетон',
        nameEn: 'Peeling Concrete',
        description: 'Облупленная краска, подтёки сырости и трещины в штукатурке.',
        descriptionEn: 'Cracked concrete with damp stains and peeling paint.',
        price: 0,
      },
      {
        level: 1,
        name: 'Свежая побелка',
        nameEn: 'Fresh Whitewash',
        description: 'Аккуратные белёные стены — в будке сразу становится светлее.',
        descriptionEn: 'Bright clean whitewash freshening up the entire cabin.',
        price: 600,
      },
      {
        level: 2,
        name: 'Простые обои',
        nameEn: 'Warm Wallpaper',
        description: 'Тёплые светлые обои с ненавязчивым рисунком и плинтусом.',
        descriptionEn: 'Light patterned wallpaper with neat trim.',
        price: 1500,
      },
      {
        level: 3,
        name: 'Уютная отделка деревом и обоями',
        nameEn: 'Wood Paneling & Art',
        description: 'Деревянная вагонка снизу, приятные обои и картина с паровозом.',
        descriptionEn: 'Timber wainscoting, cozy wallpaper, and a framed locomotive print.',
        price: 3600,
      },
    ],
  },
  {
    category: 'windows',
    title: 'Остекление окон',
    titleEn: 'Window Glazing',
    tiers: [
      {
        level: 0,
        name: 'Выбитые стёкла',
        nameEn: 'Broken Shards',
        description: 'Осколки в рамах, в щели задувает холодный ветер с перегона.',
        descriptionEn: 'Jagged glass shards letting in cold wind and loud crossing noise.',
        price: 0,
      },
      {
        level: 1,
        name: 'Целые стеклопакеты',
        nameEn: 'Double-Pane Windows',
        description: 'Чистые двойные стёкла — тепло, тихо и отличный обзор на пути.',
        descriptionEn: 'Clean insulated glass panes for quietness and warmth.',
        price: 900,
      },
    ],
  },
  {
    category: 'window_tint',
    title: 'Тонировка окон',
    titleEn: 'Window Tint',
    tiers: [
      {
        level: 0,
        name: 'Прозрачные стёкла',
        nameEn: 'Clear Glass',
        description: 'Обычный прозрачный обзор из окон домика (можно бесплатно затонировать).',
        descriptionEn: 'Standard clear cabin windows (can be tinted for free).',
        price: 0,
      },
      {
        level: 1,
        name: 'Тёмная тонировка',
        nameEn: 'Dark Window Tint',
        description: 'Стильные затемнённые стёкла. Можно бесплатно откатить в любой момент.',
        descriptionEn: 'Sleek dark tinted windows. Can be reverted for free anytime.',
        price: 0,
      },
    ],
  },
  {
    category: 'floor',
    title: 'Пол и порядок',
    titleEn: 'Floor & Cleanliness',
    tiers: [
      {
        level: 0,
        name: 'Разбросанный мусор',
        nameEn: 'Scattered Trash',
        description: 'Бутылки, газеты и щепки хрустят под ногами при ходьбе.',
        descriptionEn: 'Bottles and crumpled papers crunching underfoot.',
        price: 0,
      },
      {
        level: 1,
        name: 'Уборка и тёплый коврик',
        nameEn: 'Clean Floor & Rug',
        description: 'Выметенный деревянный пол и мягкий тканый половик у кровати.',
        descriptionEn: 'Swept floorboards with a cozy woven rug.',
        price: 450,
      },
    ],
  },
  {
    category: 'ceiling',
    title: 'Потолок и подсветка',
    titleEn: 'Ceiling & Lighting',
    tiers: [
      {
        level: 0,
        name: 'Старый серый потолок',
        nameEn: 'Old Gray Ceiling',
        description: 'Мрачный обветшалый потолок из тёмных плит.',
        descriptionEn: 'Drab worn ceiling slabs overhead.',
        price: 0,
      },
      {
        level: 1,
        name: 'Потолок в цвет стен',
        nameEn: 'Wall-Matched Ceiling',
        description: 'Аккуратный потолок, окрашенный в тон текущей отделки стен.',
        descriptionEn: 'Fresh ceiling painted to match your current wall finish.',
        price: 450,
      },
      {
        level: 2,
        name: 'Неоновая синяя подсветка',
        nameEn: 'Blue Neon Cove Ceiling',
        description: 'Стильный светлый потолок с яркой синей неоновой подсветкой по периметру.',
        descriptionEn: 'Sleek ceiling framed with glowing blue neon cove strips.',
        price: 2800,
      },
    ],
  },
  {
    category: 'comfort',
    title: 'Свет и обогрев',
    titleEn: 'Lamp & Heater',
    tiers: [
      {
        level: 0,
        name: 'Тусклая лампочка',
        nameEn: 'Dim Ceiling Bulb',
        description: 'Голая лампочка под потолком — ночью на столе почти ничего не видно.',
        descriptionEn: 'Single bare ceiling bulb leaving the desk dim at night.',
        price: 0,
      },
      {
        level: 1,
        name: 'Настольная лампа и обогреватель',
        nameEn: 'Desk Lamp & Wall Heater',
        description: 'Яркая тёплая лампа на столе и настенный обогреватель между кроватью и холодильником.',
        descriptionEn: 'Warm glowing desk lamp and an electric wall heater between the bed and fridge.',
        price: 1200,
      },
    ],
  },
  {
    category: 'coffee',
    title: 'Кофеварка на стол',
    titleEn: 'Desk Coffee Maker',
    tiers: [
      {
        level: 0,
        name: 'Нет кофеварки',
        nameEn: 'No Coffee Maker',
        description: 'Приходится обходиться без горячего кофе на ночных дежурствах.',
        descriptionEn: 'No hot coffee on the desk during long night shifts.',
        price: 0,
      },
      {
        level: 1,
        name: 'Капельная кофеварка',
        nameEn: 'Drip Coffee Maker',
        description: 'Скромная кофеварка со стеклянным кофейником — бодрит в ночную смену.',
        descriptionEn: 'Compact glass-carafe brewer to keep you awake on night shifts.',
        price: 1400,
      },
      {
        level: 2,
        name: 'Рожковая эспрессо-машина',
        nameEn: 'Chrome Espresso Machine',
        description: 'Хромированная кофемашина с капучинатором и подогревом чашек.',
        descriptionEn: 'Stainless espresso machine with steam wand and cup warmer.',
        price: 3900,
      },
    ],
  },
  {
    category: 'yard_decor',
    title: 'Двор и крыльцо',
    titleEn: 'Yard & Porch Decor',
    tiers: [
      {
        level: 0,
        name: 'Пустой двор',
        nameEn: 'Plain Yard',
        description: 'Голое крыльцо и обычная трава вокруг будки.',
        descriptionEn: 'Bare concrete porch and plain grass outside the booth.',
        price: 0,
      },
      {
        level: 1,
        name: 'Лавочка и фонарь у входа',
        nameEn: 'Bench & Porch Lantern',
        description: 'Уютная деревянная скамейка вдоль стены и тёплый уличный бра-фонарь.',
        descriptionEn: 'Wooden garden bench by the south wall with a warm porch lantern.',
        price: 1800,
      },
      {
        level: 2,
        name: 'Клумбы и заборчик',
        nameEn: 'Flowerbeds & Picket Fence',
        description: 'Яркие ящики с цветами и аккуратный декоративный заборчик у участка.',
        descriptionEn: 'Bright blooming flower boxes and neat wooden yard fencing.',
        price: 4500,
      },
    ],
  },
  {
    category: 'pool',
    title: 'Бассейн возле дома',
    titleEn: 'Roadside Swimming Pool',
    tiers: [
      {
        level: 0,
        name: 'Нет бассейна',
        nameEn: 'No Pool',
        description: 'Обычная полянка вдоль трассы рядом с домиком.',
        descriptionEn: 'Empty grassy lawn beside the highway next to your cabin.',
        price: 0,
      },
      {
        level: 1,
        name: 'Бассейн вдоль трассы',
        nameEn: 'Pool Along the Highway',
        description: 'Настоящий наливной бассейн с лесенкой и кругом прямо у дороги — можно зайти и поплавать!',
        descriptionEn: 'Full tiled swimming pool with ladder and float right by the road — hop in and swim!',
        price: 10000,
      },
    ],
  },
  {
    category: 'privatization',
    title: 'Приватизация будки',
    titleEn: 'Privatize Booth & Plot',
    tiers: [
      {
        level: 0,
        name: 'Служебная территория',
        nameEn: 'Railway Property',
        description: 'Будка и земля принадлежат железной дороге.',
        descriptionEn: 'Booth and grounds still belong to the railway authority.',
        price: 0,
      },
      {
        level: 1,
        name: 'Собственный участок и забор',
        nameEn: 'Private Estate & Fence',
        description: 'Вы приватизируете будку, получаете большой участок земли и забор вокруг него!',
        descriptionEn: 'Claim full ownership of the booth with an expanded homestead fence!',
        price: 10000,
      },
    ],
  },
  {
    category: 'remove_railway',
    title: 'Снос ЖД-путей',
    titleEn: 'Demolish Railway Tracks',
    tiers: [
      {
        level: 0,
        name: 'Действующий переезд',
        nameEn: 'Active Railway Crossing',
        description: 'Поезда ходят по расписанию, нужно следить за шлагбаумом и репутацией.',
        descriptionEn: 'Trains run daily and require barrier operation and reputation upkeep.',
        price: 0,
      },
      {
        level: 1,
        name: 'Пути разобраны навсегда',
        nameEn: 'Tracks Demolished',
        description: 'Профинансировать снос ЖД-путей: поезда, пути, расписание и счётчик репутации исчезают навсегда!',
        descriptionEn: 'Dismantle the tracks: trains, schedule, and reputation counter vanish forever for peaceful living!',
        price: 15000,
      },
    ],
  },
  {
    category: 'banya',
    title: 'Баня на участке',
    titleEn: 'Backyard Sauna (Banya)',
    tiers: [
      {
        level: 0,
        name: 'Нет бани',
        nameEn: 'No Sauna',
        description: 'На участке пока нет собственной парной.',
        descriptionEn: 'No private wooden sauna on the property yet.',
        price: 0,
      },
      {
        level: 1,
        name: 'Бревенчатая баня с печкой',
        nameEn: 'Timber Log Banya',
        description: 'Уютная русская баня с дымящей трубой во дворе — можно зайти и попариться!',
        descriptionEn: 'Cozy log sauna with steaming chimney in your yard — step inside to relax!',
        price: 8000,
      },
    ],
  },
  {
    category: 'toll_road',
    title: 'Платный проезд',
    titleEn: 'Highway Toll Gate',
    tiers: [
      {
        level: 0,
        name: 'Бесплатная дорога',
        nameEn: 'Free Highway',
        description: 'Автомобили и мотоциклы проезжают мимо вашего участка бесплатно.',
        descriptionEn: 'Cars and motorcycles pass along the highway free of charge.',
        price: 0,
      },
      {
        level: 1,
        name: 'Сбор по 600 ₽ с машины',
        nameEn: 'Toll Booth (600 ₽/car)',
        description: 'Установить пункт оплаты на трассе: каждый проезжающий автомобиль платит 600 ₽!',
        descriptionEn: 'Install a highway toll gantry: every passing vehicle pays 600 ₽ directly to you!',
        price: 12000,
      },
    ],
  },
  {
    category: 'bird_rifle',
    title: 'Инструмент для спугивания птиц на проводах',
    titleEn: 'Wire-Bird Deterrent Tool',
    tiers: [
      {
        level: 0,
        name: 'Не куплен',
        nameEn: 'Not Purchased',
        description: 'На проводах вдоль путей сидят птицы. Можно приобрести специальный оптический инструмент возле холодильника.',
        descriptionEn: 'Birds perch along the overhead wires. Buy a scoped deterrent tool to keep by your fridge.',
        price: 0,
      },
      {
        level: 1,
        name: 'Винтовка с оптикой (возле холодильника)',
        nameEn: 'Scoped Rifle (By Fridge)',
        description: 'Точный оптический инструмент стоит возле холодильника: ПКМ — прицел, ЛКМ — выстрел. Стрельба по птицам снижает репутацию!',
        descriptionEn: 'Precision scoped rifle leaning by the fridge: Right-Click to scope, Left-Click to fire. Shooting birds lowers reputation!',
        price: 5000,
      },
    ],
  },
  {
    category: 'sochi_trip',
    title: 'Путёвка на море (Сочи)',
    titleEn: 'Sochi Sea Resort Trip',
    tiers: [
      {
        level: 0,
        name: 'Не куплена',
        nameEn: 'Not Purchased',
        description: 'Купите путёвку в Сочи за 100 000 ₽: солнечный пляж, шезлонги, бар, яхта у пирса и отель.',
        descriptionEn: 'Buy a 100,000 ₽ vacation to Sochi: sunny beach loungers, bar, pier yacht, and seaside hotel.',
        price: 0,
      },
      {
        level: 1,
        name: 'Курорт в Сочи (открыт)',
        nameEn: 'Sochi Resort Unlocked',
        description: 'Отдых у Чёрного моря открыт! Можно в любой момент улететь в Сочи или вернуться к переезду.',
        descriptionEn: 'Black Sea resort unlocked! Travel freely between Sochi and your station anytime.',
        price: 100000,
      },
    ],
  },
];

export function getUpgradeDefinition(category: UpgradeCategory): UpgradeDefinition {
  return UPGRADE_CATALOG.find((u) => u.category === category)!;
}

export function getLocalizedUpgradeText(def: UpgradeDefinition, tierLevel: number, lang: Language) {
  const tier = def.tiers[tierLevel] ?? def.tiers[0];
  return {
    title: lang === 'en' ? def.titleEn : def.title,
    name: lang === 'en' ? tier.nameEn : tier.name,
    description: lang === 'en' ? tier.descriptionEn : tier.description,
    price: tier.price,
  };
}
