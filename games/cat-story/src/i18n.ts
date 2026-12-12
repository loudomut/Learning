export type Language = 'en' | 'ru';

export interface Translations {
  gameTitle: string;
  startGameBtn: string;
  settingsBtn: string;
  backBtn: string;
  startSubtitle: string;
  pauseSubtitle: string;
  resumeBtn: string;
  restartBtn: string;
  playAgainBtn: string;
  langLabel: string;
  sensLabel: string;
  resolutionLabel: string;
  brightnessLabel: string;
  soundLabel: string;
  soundOn: string;
  soundOff: string;
  pauseHint: string;
  showPanel: string;
  hidePanel: string;
  // Meters
  satiety: string;
  energy: string;
  bladder: string;
  // Tunnel & Underground (Level 1)
  tunnelTitle: string;
  undergroundHint: string;
  surfaceHint: string;
  reachBrideHint: string;
  digPrompt: string;
  digDangerPrompt: string;
  climbOutPrompt: string;
  climbBackPrompt: string;
  // Prompts
  dropPrompt: string;
  droppedToast: string;
  toiletUsePrompt: string;
  toiletNotReadyPrompt: string;
  toiletNotReadyToast: string;
  toiletDoneToast: string;
  buryPrompt: string;
  buryDoneToast: string;
  eatPrompt: string;
  eatNotReadyPrompt: string;
  eatNotReadyToast: string;
  eatDoneToast: string;
  bowlEmptyPrompt: string;
  bowlEmptyToast: string;
  openDoor: string;
  closeDoor: string;
  scratchPrompt: string;
  wakeOwnerPrompt: string;
  sleepPrompt: string;
  wakeUpPrompt: string;
  // Cage
  cageBanner: string;
  cageStink: string;
  cageDoorOpen: string;
  cageSurprisePrompt: string;
  cageWaitPrompt: string;
  cageEscapeRunPrompt: string;
  cageSurpriseToast: string;
  cageWaitToast: string;
  cageEscapedToast: string;
  cageFailedEscapeToast: string;
  // Hunger warnings & Death
  hungryWarning: string;
  starvingCritical: string;
  gameOverTitle: string;
  gameOverDesc: string;
  gameOverDogDesc: string;
  gameOverBogeymanDesc: string;
  gameOverWitchStreetDesc: string;
  retryLevelBtn: string;
  newGameBtn: string;
  // Victory / Ending
  goodEndingBadge: string;
  badEndingBadge: string;
  victoryTag: string;
  victoryTitle: string;
  victoryDesc: string;
  badEndingTitle: string;
  badEndingDesc: string;
  replayFromBarnBtn: string;
  victoryTime: string;
  victoryCages: string;
  victoryKittens: string;
  // Owner states
  ownerSleeping: string;
  ownerPatrol: string;
  ownerFeeding: string;
  ownerChasing: string;
  ownerCleaning: string;
  ownerCleanCage: string;
  // Level 2
  level2Title: string;
  level2Subtitle: string;
  level2StartToast: string;
  miceStatus: string;
  returnToBarnHint: string;
  returnDangerBanner: string;
  catchMousePrompt: string;
  mouseCaughtToast: string;
  eatStreetFoodPrompt: string;
  eatStreetFoodToast: string;
  feedKittensPrompt: string;
  needMoreMicePrompt: string;
  needMoreMiceToast: string;
  dogWarningBanner: string;
  barnSafeHint: string;
  // Level 3
  level3Title: string;
  level3Subtitle: string;
  level3StartToast: string;
  level3Hint: string;
  level3ChaseBanner: string;
  level3ChaseToast: string;
  level3ChaseHint: string;
  kittensStatus: string;
  streetBlockedToast: string;
  rescueKittenPrompt: string;
  kitten1RescuedToast: string;
  kitten2RescuedToast: string;
  kitten3RescuedToast: string;
  bloodPoolToast: string;
  // Barn Choice
  barnChoiceTitle: string;
  barnChoiceDesc: string;
  barnChoiceStayBtn: string;
  barnChoiceStayDesc: string;
  barnChoiceLeaveBtn: string;
  barnChoiceLeaveDesc: string;
  // Level 4 (Mountain Pass & Cave)
  level4MorningTitle: string;
  level4MorningSubtitle: string;
  level4MorningStartToast: string;
  level4MorningHint: string;
  level4NightTitle: string;
  level4NightSubtitle: string;
  level4NightStartToast: string;
  level4NightHint: string;
  kittenSnatchedToast: string;
  kittensFollowingLabel: string;
  // Level 5 (Meadow Picnic)
  level5Title: string;
  level5Subtitle: string;
  level5StartToast: string;
  level5Hint: string;
  level5ReturnHint: string;
  level5BadTitle: string;
  level5BadSubtitle: string;
  level5BadStartToast: string;
  level5BadHint: string;
  meadowKittensStatus: string;
  catchKittenPrompt: string;
  kittenCaughtMeadowToast: string;
  allKittensPicnicToast: string;
  // Controls list
  ctrlMove: string;
  ctrlMoveKeys: string;
  ctrlRunJump: string;
  ctrlRunJumpKeys: string;
  ctrlCrouch: string;
  ctrlCrouchKeys: string;
  ctrlPause: string;
  ctrlPauseKeys: string;
  ctrlDig: string;
  ctrlDigKeys: string;
  ctrlDrop: string;
  ctrlDropKeys: string;
  ctrlUse: string;
  ctrlUseKeys: string;
  ctrlMeow: string;
  ctrlMeowKeys: string;
  // Misc
  crouching: string;
  sleeping: string;
  loudMeow: string;
  outsideBadge: string;
  undergroundBadge: string;
}

export const TRANSLATIONS: Record<Language, Translations> = {
  en: {
    gameTitle: 'Cat Story',
    startGameBtn: 'Start Game',
    settingsBtn: 'Settings',
    backBtn: 'Back',
    startSubtitle: 'Level 1 · Dig out from the litter box and reach your bride outside!',
    pauseSubtitle: 'Paused',
    resumeBtn: 'Resume',
    restartBtn: 'Restart',
    playAgainBtn: 'Play Again',
    langLabel: 'Language',
    sensLabel: 'Mouse Sensitivity',
    resolutionLabel: 'Resolution',
    brightnessLabel: 'Brightness',
    soundLabel: 'Audio',
    soundOn: 'ON',
    soundOff: 'OFF',
    pauseHint: 'Pause',
    showPanel: '▴ Show HUD',
    hidePanel: '▾ Hide HUD',
    satiety: 'Hunger / Food',
    energy: 'Energy',
    bladder: 'Toilet',
    tunnelTitle: 'Tunnel Escape',
    undergroundHint: 'Underground · Hold [LMB] to dig toward the glowing blue surface exit!',
    surfaceHint: 'Outside in the yard · Run to your bride!',
    reachBrideHint: 'Run to the white cat outside in the yard!',
    digPrompt: 'Dig tunnel (in any direction)',
    digDangerPrompt: 'Danger — owner sees the bathroom!',
    climbOutPrompt: 'Climb out to the surface!',
    climbBackPrompt: 'Climb back up to litter box',
    dropPrompt: 'Drop',
    droppedToast: 'Dropped!',
    toiletUsePrompt: 'Use litter box',
    toiletNotReadyPrompt: 'Toilet (Not yet)',
    toiletNotReadyToast: "I don't need the toilet yet",
    toiletDoneToast: 'Done! Press [E] 4 times to bury it.',
    buryPrompt: 'Bury mess',
    buryDoneToast: 'Buried! Safe to continue digging.',
    eatPrompt: 'Eat kibble',
    eatNotReadyPrompt: 'Eat (Not hungry yet)',
    eatNotReadyToast: "I'm not hungry yet",
    eatDoneToast: 'Crunched some tasty kibble!',
    bowlEmptyPrompt: 'Bowl empty — meow at owner',
    bowlEmptyToast: 'Bowl is empty! Call the owner with [F].',
    openDoor: 'Open door',
    closeDoor: 'Close door',
    scratchPrompt: 'Sharpen claws',
    wakeOwnerPrompt: 'Yowl loudly to wake the owner',
    sleepPrompt: 'Sleep',
    wakeUpPrompt: 'Wake up',
    cageBanner: 'Locked in Cage',
    cageStink: 'Stink',
    cageDoorOpen: 'Door open',
    cageSurprisePrompt: 'Leave a "surprise" in the cage',
    cageWaitPrompt: 'Owner is coming to open the cage...',
    cageEscapeRunPrompt: 'Door is open — RUN!',
    cageSurpriseToast: '"Surprise" left! Wait for the owner to open the door...',
    cageWaitToast: 'Owner is coming! Get ready to bolt out.',
    cageEscapedToast: 'Escaped the cage! Head back to the litter box tunnel!',
    cageFailedEscapeToast: 'Too slow! The door slammed shut. Try again.',
    hungryWarning: "I'm hungry! Time to eat (food ≤ 20%).",
    starvingCritical: 'CRITICAL! Without food, Barsik will die!',
    gameOverTitle: 'Game Over',
    gameOverDesc: 'Barsik starved to death. Remember to eat next time!',
    gameOverDogDesc:
      'A guard dog caught Barsik near the porch! Watch the windows for dog silhouettes and keep away.',
    gameOverBogeymanDesc:
      'The Bogeyman caught and devoured Barsik in the forest! Sprint with [Shift] and jump [Space] over fallen trees to reach the barn.',
    gameOverWitchStreetDesc:
      'The Bogeyman grabbed and devoured Barsik! Never get close to her behind the houses — run back to the barn!',
    retryLevelBtn: 'Retry Level',
    newGameBtn: 'Start from Level 1',
    goodEndingBadge: 'Good Ending',
    badEndingBadge: 'Bad Ending',
    victoryTag: 'Cat Story · Finale',
    victoryTitle: 'Happily Ever After!',
    victoryDesc: 'All the kittens grew up, grew strong, and lived happily ever after.',
    badEndingTitle: 'All Alone on the Meadow...',
    badEndingDesc:
      'You fled through the stormy night, and the Bogeyman dragged every kitten into the dark. Mama Cat sits silently by the empty plates.',
    replayFromBarnBtn: 'Replay from Barn Choice',
    victoryTime: 'Total Time',
    victoryCages: 'Times Caged',
    victoryKittens: 'Kittens Saved',
    ownerSleeping: 'Owner is sleeping',
    ownerPatrol: 'Owner is patrolling',
    ownerFeeding: 'Owner is filling the bowl',
    ownerChasing: 'Owner is chasing you!',
    ownerCleaning: 'Owner is cleaning litter',
    ownerCleanCage: 'Owner is opening the cage',
    level2Title: 'Level 2 · Forest & Dark Street',
    level2Subtitle: 'Hunt for the Kittens',
    level2StartToast:
      'Your kittens are hungry! Follow the forest trail to the street, catch 5 mice, and stay away from houses with a dog silhouette in the window.',
    miceStatus: 'Mice',
    returnToBarnHint: 'All 5 mice caught! Run back along the forest trail to the barn!',
    returnDangerBanner: 'SOMETHING IS WATCHING FROM THE TREES — RUN BACK TO THE BARN!',
    catchMousePrompt: 'Catch mouse',
    mouseCaughtToast: 'Mouse caught!',
    eatStreetFoodPrompt: 'Eat scraps',
    eatStreetFoodToast: 'Barsik ate some food!',
    feedKittensPrompt: 'Check the box',
    needMoreMicePrompt: 'Kittens are waiting for mice',
    needMoreMiceToast: 'Catch all 5 mice out on the street first!',
    dogWarningBanner: 'DANGER! Guard dog silhouette in window — stay back!',
    barnSafeHint: 'Barn · Follow the forest trail to the street and catch 5 mice.',
    level3Title: 'Level 3 · The Dark Forest',
    level3Subtitle: 'Find the Missing Kittens',
    level3StartToast:
      'The kittens are gone! Press [F] to meow — they will squeak back (the closer you are, the louder the squeak)!',
    level3Hint: 'Follow the forest trails and press [F] to meow — closer kittens answer louder.',
    level3ChaseBanner: 'THE BOGEYMAN IS CHASING YOU! JUMP [SPACE] OVER FALLEN TREES BACK TO THE BARN!',
    level3ChaseToast: 'All 3 kittens found — RUN BACK TO THE BARN! Jump over the fallen trees!',
    level3ChaseHint: 'Hold [Shift] to sprint and press [Space] to jump over fallen logs to the barn!',
    kittensStatus: 'Kittens Found',
    streetBlockedToast: 'The path back to the street is blocked. Go deeper into the forest behind the barn.',
    rescueKittenPrompt: 'Rescue kitten',
    kitten1RescuedToast: 'First kitten rescued! (1/3) Keep searching deeper in the forest!',
    kitten2RescuedToast: 'Second kitten rescued! (2/3) Find the third kitten on the deepest trail!',
    kitten3RescuedToast: 'All 3 kittens rescued! Run back to the barn right now!',
    bloodPoolToast: 'Only a pool of blood remains...',
    barnChoiceTitle: 'Safe Inside the Barn',
    barnChoiceDesc:
      'The barn doors slammed shut and the ceiling bulb flickers on. Outside, footsteps circle the walls in the dark. What will you do?',
    barnChoiceStayBtn: 'Wait in the barn until morning',
    barnChoiceStayDesc: 'Rest through the night and set out together at dawn once the monster retreats.',
    barnChoiceLeaveBtn: 'Leave the barn now',
    barnChoiceLeaveDesc: 'Flee through the dark stormy forest right away before it breaks down the door.',
    level4MorningTitle: 'Level 4 · Dawn Mountain Pass',
    level4MorningSubtitle: 'Road to the Meadow',
    level4MorningStartToast:
      'Fallen trees cleared the forest exit! Lead your 3 kittens up the mountain, through the dark cave, and down to the meadow!',
    level4MorningHint: 'Climb the mountain trail at dawn, pass through the cave, and descend to the meadow.',
    level4NightTitle: 'Level 4 · Stormy Night Pass',
    level4NightSubtitle: 'Fleeing in the Rain',
    level4NightStartToast:
      'Fallen trees cleared the exit, but pouring rain hides horrors in the dark! Run up the mountain and through the cave!',
    level4NightHint: 'Run through the dark rainy forest, climb the mountain cave, and reach the meadow!',
    kittenSnatchedToast: 'The Bogeyman lunged from the dark and snatched a kitten!',
    kittensFollowingLabel: 'Kittens With You',
    level5Title: 'Level 5 · Sunny Meadow',
    level5Subtitle: 'Picnic by the Lake',
    level5StartToast:
      'All kittens are safe! Catch all 3 playful kittens so they run to their plates, then return to the picnic blanket!',
    level5Hint: 'Catch each playful kitten on the meadow to send it to the picnic blanket!',
    level5ReturnHint: 'All kittens are at their plates! Return to the picnic blanket to join them!',
    level5BadTitle: 'Level 5 · Silent Meadow',
    level5BadSubtitle: 'Empty Picnic',
    level5BadStartToast: 'You reached the meadow alone... Walk up to Mama Cat on the picnic blanket.',
    level5BadHint: 'Approach Mama Cat on the picnic blanket.',
    meadowKittensStatus: 'At Picnic',
    catchKittenPrompt: 'Catch kitten',
    kittenCaughtMeadowToast: 'Kitten ran to its plate on the picnic blanket!',
    allKittensPicnicToast: 'All kittens are at the picnic! Come back to the blanket!',
    ctrlMove: 'Move & Look',
    ctrlMoveKeys: 'WASD + Mouse',
    ctrlRunJump: 'Sprint / Jump',
    ctrlRunJumpKeys: 'Shift / Space',
    ctrlCrouch: 'Crouch (under bed/sofa)',
    ctrlCrouchKeys: 'C / Ctrl',
    ctrlPause: 'Pause',
    ctrlPauseKeys: 'Esc / P',
    ctrlDig: 'Dig tunnel (any direction)',
    ctrlDigKeys: 'LMB (hold) / R',
    ctrlDrop: 'Drop item / Claws',
    ctrlDropKeys: 'LMB',
    ctrlUse: 'Interact / Door / Eat',
    ctrlUseKeys: 'E',
    ctrlMeow: 'Meow / Hold to yowl',
    ctrlMeowKeys: 'F',
    crouching: 'Crouching',
    sleeping: 'Sleeping',
    loudMeow: 'MEOOOOW!',
    outsideBadge: 'Outside Yard',
    undergroundBadge: 'Underground',
  },
  ru: {
    gameTitle: 'Cat Story',
    startGameBtn: 'Начать игру',
    settingsBtn: 'Настройки',
    backBtn: 'Назад',
    startSubtitle: 'Уровень 1 · Пророй подкоп из лотка во двор и добеги до невесты!',
    pauseSubtitle: 'Пауза',
    resumeBtn: 'Продолжить',
    restartBtn: 'Перезапустить',
    playAgainBtn: 'Сыграть снова',
    langLabel: 'Язык',
    sensLabel: 'Чувствительность мыши',
    resolutionLabel: 'Разрешение',
    brightnessLabel: 'Яркость',
    soundLabel: 'Звук',
    soundOn: 'ВКЛ',
    soundOff: 'ВЫКЛ',
    pauseHint: 'Пауза',
    showPanel: '▴ Показать панель',
    hidePanel: '▾ Скрыть панель',
    satiety: 'Сытость',
    energy: 'Энергия',
    bladder: 'Туалет',
    tunnelTitle: 'Подкоп наружу',
    undergroundHint: 'Под землёй · Копай [ЛКМ] к яркому голубому выходу наружу!',
    surfaceHint: 'Снаружи во дворе · Добеги до невесты!',
    reachBrideHint: 'Беги к белой кошке во дворе!',
    digPrompt: 'Копать подкоп (в любую сторону)',
    digDangerPrompt: 'Опасно — хозяин видит ванную!',
    climbOutPrompt: 'Вылезти наружу из-под земли!',
    climbBackPrompt: 'Подняться обратно в лоток',
    dropPrompt: 'Уронить',
    droppedToast: 'Уронено!',
    toiletUsePrompt: 'Сходить в туалет',
    toiletNotReadyPrompt: 'Туалет (Ещё не хочу)',
    toiletNotReadyToast: 'Ещё не хочу в туалет',
    toiletDoneToast: 'Сходил в лоток! Нажми [E] 4 раза, чтобы закопать.',
    buryPrompt: 'Закопать кучку',
    buryDoneToast: 'Закопано! Можно копать подкоп.',
    eatPrompt: 'Поесть корм',
    eatNotReadyPrompt: 'Поесть (Ещё не хочу)',
    eatNotReadyToast: 'Ещё не хочу есть',
    eatDoneToast: 'Вкусно похрустел кормом!',
    bowlEmptyPrompt: 'Миска пуста — мяукнуть хозяину',
    bowlEmptyToast: 'Миска пуста! Позови хозяина клавишей [F].',
    openDoor: 'Открыть дверь',
    closeDoor: 'Закрыть дверь',
    scratchPrompt: 'Точить когти',
    wakeOwnerPrompt: 'Громко орать, чтобы разбудить хозяина',
    sleepPrompt: 'Поспать',
    wakeUpPrompt: 'Проснуться',
    cageBanner: 'Вы в клетке',
    cageStink: 'Вонь',
    cageDoorOpen: 'Дверца открыта',
    cageSurprisePrompt: 'Оставить «сюрприз» в клетке',
    cageWaitPrompt: 'Хозяин идёт открывать клетку...',
    cageEscapeRunPrompt: 'Дверца открыта — БЕГИ!',
    cageSurpriseToast: '«Сюрприз» оставлен! Сейчас хозяин придёт и откроет дверцу...',
    cageWaitToast: 'Хозяин уже идёт открывать клетку! Приготовься бежать.',
    cageEscapedToast: 'Ты выскочил из клетки! Бегом в ванную к подкопу!',
    cageFailedEscapeToast: 'Не успел выбежать! Дверца закрылась. Повтори трюк.',
    hungryWarning: 'Я голодный! Пора поесть (сытость ≤ 20%).',
    starvingCritical: 'Критично! Без еды Барсик скоро умрёт!',
    gameOverTitle: 'Игра проиграна',
    gameOverDesc: 'Барсик сдох от голода. В следующий раз не забывай искать еду!',
    gameOverDogDesc:
      'Сторожевой пёс схватил Барсика у дома! Смотри на окна: где виден силуэт собаки — не подходи.',
    gameOverBogeymanDesc:
      'Бабайка догнала и съела Барсика в лесу! Беги на [Shift] и перепрыгивай поваленные деревья на [Space] обратно к сараю.',
    gameOverWitchStreetDesc:
      'Бабайка схватила и съела Барсика! Не подходи к ней за домами — скорее беги в амбар!',
    retryLevelBtn: 'Начать уровень заново',
    newGameBtn: 'Начать с 1 уровня',
    goodEndingBadge: 'Хорошая концовка',
    badEndingBadge: 'Плохая концовка',
    victoryTag: 'Cat Story · Финал',
    victoryTitle: 'Счастливая семья!',
    victoryDesc: 'Все котята подросли, окрепли и жили счастливо',
    badEndingTitle: 'Один на полянке...',
    badEndingDesc:
      'Вы побежали в грозовую ночь, и бабайка утащила всех котят. Кошка-мама грустно сидит у пустых тарелок.',
    replayFromBarnBtn: 'Переиграть с выбора в сарае',
    victoryTime: 'Общее время',
    victoryCages: 'Отсидок в клетке',
    victoryKittens: 'Спасено котят',
    ownerSleeping: 'Хозяин спит в спальне',
    ownerPatrol: 'Хозяин ходит по квартире',
    ownerFeeding: 'Хозяин идёт насыпать корм',
    ownerChasing: 'Хозяин гонится за тобой!',
    ownerCleaning: 'Хозяин убирает лоток',
    ownerCleanCage: 'Хозяин идёт открывать клетку',
    level2Title: 'Уровень 2 · Лес и улица',
    level2Subtitle: 'Добыча для котят',
    level2StartToast:
      'Котята в коробке голодны! Иди по тропинке через лес к домам, поймай 5 мышей и опасайся окон с силуэтом собаки.',
    miceStatus: 'Мыши',
    returnToBarnHint: 'Все 5 мышей пойманы! Беги обратно по тропинке в амбар!',
    returnDangerBanner: 'КТО-ТО СМОТРИТ ИЗ ЛЕСА — БЕГИ ОБРАТНО В АМБАР!',
    catchMousePrompt: 'Поймать мышь',
    mouseCaughtToast: 'Мышь поймана!',
    eatStreetFoodPrompt: 'Съесть еду',
    eatStreetFoodToast: 'Барсик подкрепился!',
    feedKittensPrompt: 'Проверить коробку',
    needMoreMicePrompt: 'Котята ждут мышей',
    needMoreMiceToast: 'Сначала поймай всех 5 мышей на улице!',
    dogWarningBanner: 'ОПАСНО! В окне виден силуэт собаки — отойди от этого дома!',
    barnSafeHint: 'Амбар · Иди по тропинке из леса к улице и поймай 5 мышей.',
    level3Title: 'Уровень 3 · Тёмный лес',
    level3Subtitle: 'Поиск пропавших котят',
    level3StartToast:
      'Котята пропали! Жми [F], чтобы мяукнуть — они будут отвечать писком (чем ближе, тем громче)!',
    level3Hint: 'Ищи котят в лесу и мяукай на [F] — чем ты ближе, тем громче их писк.',
    level3ChaseBanner: 'ЗА ТОБОЙ ГОНИТСЯ БАБАЙКА! ПЕРЕПРЫГИВАЙ [SPACE] ПОВАЛЕННЫЕ ДЕРЕВЬЯ И БЕГИ В САРАЙ!',
    level3ChaseToast: 'Все 3 котёнка найдены — БЕГИ ОБРАТНО В САРАЙ и перепрыгивай брёвна!',
    level3ChaseHint: 'Беги в сарай на [Shift] и перепрыгивай поваленные деревья на [Space]!',
    kittensStatus: 'Найдено котят',
    streetBlockedToast: 'Дорога обратно к домам перекрыта. Иди по другой тропинке в лес за амбаром.',
    rescueKittenPrompt: 'Спасти котёнка',
    kitten1RescuedToast: 'Первый котёнок спасён! (1/3) Ищи дальше в лесу!',
    kitten2RescuedToast: 'Второй котёнок спасён! (2/3) Найди третьего на самой дальней тропе!',
    kitten3RescuedToast: 'Все 3 котёнка найдены! Скорее бежим обратно в сарай!',
    bloodPoolToast: 'На земле осталась лишь лужа крови...',
    barnChoiceTitle: 'Внутри сарая',
    barnChoiceDesc:
      'Двери сарая захлопнулись, и на потолке ярко загорелась лампочка. Снаружи в темноте рыщет бабайка. Что делать дальше?',
    barnChoiceStayBtn: 'Переночевать в сарае и дождаться утра',
    barnChoiceStayDesc: 'Переждать ночь в тепле и отправиться в путь на рассвете, когда бабайка уйдёт.',
    barnChoiceLeaveBtn: 'Покинуть сарай сейчас и найти безопасное место',
    barnChoiceLeaveDesc: 'Рискнуть и выбежать сквозь тёмный ливень прямо сейчас — бабайка ведь ищет нас.',
    level4MorningTitle: 'Уровень 4 · Рассвет в горах',
    level4MorningSubtitle: 'Путь через пещеру',
    level4MorningStartToast:
      'Деревья упали и расчистили путь! Веди котят на рассвете через высокую гору и тёмную пещеру к полянке!',
    level4MorningHint: 'Поднимись на высокую гору, пройди тёмную пещеру и спустись к полянке.',
    level4NightTitle: 'Уровень 4 · Ливень в ночи',
    level4NightSubtitle: 'Бегство в темноте',
    level4NightStartToast:
      'Путь расчищен, но в темноте льёт ливень... Беги с котятами на гору и через тёмную пещеру к полянке!',
    level4NightHint: 'Беги через ливень на высокую гору, пройди пещеру и спустись к полянке!',
    kittenSnatchedToast: 'Из темноты выскочила бабайка и утащила котёнка!',
    kittensFollowingLabel: 'Котят с тобой',
    level5Title: 'Уровень 5 · Зелёная полянка',
    level5Subtitle: 'Пикник у озера',
    level5StartToast:
      'Все котята спасены! Догони каждого озорного котёнка, чтобы он побежал к своей тарелочке, а затем вернись на покрывало!',
    level5Hint: 'Догони каждого бегающего котёнка — он побежит к своей тарелочке на покрывале!',
    level5ReturnHint: 'Все котята уже за своими тарелочками! Вернись к покрывалу пикника!',
    level5BadTitle: 'Уровень 5 · Пустая полянка',
    level5BadSubtitle: 'Горькое утро',
    level5BadStartToast: 'Ты добрался до полянки без котят... Подойди к маме-кошке на покрывале.',
    level5BadHint: 'Подойди к грустной маме-кошке на покрывале.',
    meadowKittensStatus: 'На пикнике',
    catchKittenPrompt: 'Догнать котёнка',
    kittenCaughtMeadowToast: 'Котёнок побежал к своей тарелочке!',
    allKittensPicnicToast: 'Все котята уже на пикнике! Возвращайся к покрывалу!',
    ctrlMove: 'Движение и обзор',
    ctrlMoveKeys: 'WASD + Мышь',
    ctrlRunJump: 'Бег / Прыжок',
    ctrlRunJumpKeys: 'Shift / Space',
    ctrlCrouch: 'Пригнуться (под кровать)',
    ctrlCrouchKeys: 'C / Ctrl',
    ctrlPause: 'Пауза',
    ctrlPauseKeys: 'Esc / P',
    ctrlDig: 'Копать тоннель (во все стороны)',
    ctrlDigKeys: 'ЛКМ (зажать) / R',
    ctrlDrop: 'Уронить предмет / Когти',
    ctrlDropKeys: 'ЛКМ',
    ctrlUse: 'Взаимодействие / Дверь / Еда',
    ctrlUseKeys: 'E',
    ctrlMeow: 'Мяукнуть / Зажать — орать',
    ctrlMeowKeys: 'F',
    crouching: 'Пригнулся',
    sleeping: 'Кот спит',
    loudMeow: 'МЯЯЯУУУ!',
    outsideBadge: 'Снаружи дома',
    undergroundBadge: 'Под землёй',
  },
};
