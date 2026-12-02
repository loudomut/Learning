/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState } from 'react';
import type { Language } from './i18n';
import { CatGameEngine } from './main';
import type { HudSnapshot, RetroResolution } from './types';
import { GameUI } from './ui';

const INITIAL_HUD: HudSnapshot = {
  screen: 'start',
  level: 1,
  satiety: 46,
  energy: 88,
  bladder: 38,
  ownerIrritation: 10,
  ownerState: 'sleeping',
  tunnelCellsCount: 1,
  isUnderground: false,
  isOutside: false,
  isDigging: false,
  digBlockedByOwner: false,
  isInCage: false,
  cageStink: 0,
  cageDoorOpen: false,
  cageDoorTimer: 0,
  captureFlash: false,
  bloodSplatter: 0,
  isCrouching: false,
  isSleeping: false,
  isMeowingLoud: false,
  hungryWarning: false,
  starvingCritical: false,
  escapeTimeSec: 0,
  cageCount: 0,
  miceCaught: 0,
  miceTotal: 5,
  returningToBarn: false,
  dogDanger: false,
  kittensRescued: 0,
  kittensTotal: 3,
  bloodFound: false,
  level3Chasing: false,
  level4Mode: 'morning',
  kittensFollowing: 0,
  meadowKittensReturned: 0,
  meadowKittensTotal: 3,
  allKittensAtPicnic: false,
  meadowBadMode: false,
  endingType: null,
  gameOverReason: null,
  prompt: null,
  toast: null,
  pointerLocked: false,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<CatGameEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [lang, setLang] = useState<Language>('en');
  const [muted, setMuted] = useState(false);
  const [sensitivity, setSensitivity] = useState(0.0022);
  const [resolution, setResolution] = useState<RetroResolution>('640x480');
  const [brightness, setBrightness] = useState(1.0);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const engine = new CatGameEngine(el, (snapshot) => {
      setHud(snapshot);
    });
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleLanguageChange = (nextLang: Language) => {
    setLang(nextLang);
    engineRef.current?.setLanguage(nextLang);
  };

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    engineRef.current?.setMuted(next);
  };

  const handleSensitivityChange = (val: number) => {
    setSensitivity(val);
    engineRef.current?.setSensitivity(val);
  };

  const handleResolutionChange = (res: RetroResolution) => {
    setResolution(res);
    engineRef.current?.setResolution(res);
  };

  const handleBrightnessChange = (val: number) => {
    setBrightness(val);
    engineRef.current?.setBrightness(val);
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-black">
      <div ref={mountRef} className="w-full h-full" />
      <GameUI
        hud={hud}
        lang={lang}
        muted={muted}
        sensitivity={sensitivity}
        resolution={resolution}
        brightness={brightness}
        onLanguageChange={handleLanguageChange}
        onStart={() => engineRef.current?.startGame()}
        onResume={() => engineRef.current?.resumeGame()}
        onRestart={() => engineRef.current?.restartGame()}
        onRetryLevel={() => engineRef.current?.retryLevel()}
        onBarnChoice={(choice) => engineRef.current?.chooseBarnAction(choice)}
        onReplayFromBarnChoice={() => engineRef.current?.replayFromBarnChoice()}
        onToggleMute={handleToggleMute}
        onSensitivityChange={handleSensitivityChange}
        onResolutionChange={handleResolutionChange}
        onBrightnessChange={handleBrightnessChange}
      />
    </div>
  );
}
