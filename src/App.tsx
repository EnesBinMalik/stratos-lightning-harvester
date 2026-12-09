/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState } from 'react';
import { DiegeticVisor } from './components/DiegeticVisor';
import { PauseOverlay } from './components/PauseOverlay';
import { TitleOverlay } from './components/TitleOverlay';
import { StratosEngine } from './game/StratosEngine';
import type { DiegeticSnapshot, StationLayerId } from './game/types';

const INITIAL_SNAPSHOT: DiegeticSnapshot = {
  phase: 'title',
  altitudeMeters: 12000,
  stationPitchRad: 0,
  stationRollRad: 0,
  capacitorCharge: 0.46,
  capacitorHeat: 0.16,
  suitOxygen: 1,
  staticCharge: 0.12,
  windIntensity: 0.52,
  windAngleRad: 0.65,
  rainIntensity: 0.12,
  tethered: false,
  nearRailing: false,
  activeTool: 'arc_lance',
  cameraMode: 'third_person',
  currentLayer: 1,
  canInteract: false,
  interactGlyph: '',
  canGrapple: false,
  wristRaised: false,
  lightningFlash: 0,
  damageFlash: 0,
  beamActive: false,
  beamsCompleted: 0,
  bossActive: false,
  bossIntegrity: 1,
  muted: false,
  pointerLocked: false,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<StratosEngine | null>(null);
  const [snapshot, setSnapshot] = useState<DiegeticSnapshot>(INITIAL_SNAPSHOT);
  const [webglError, setWebglError] = useState(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    try {
      const engine = new StratosEngine(container, (next) => {
        setSnapshot(next);
      });
      engineRef.current = engine;
    } catch {
      setWebglError(true);
    }

    return () => {
      engineRef.current?.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleStart = () => engineRef.current?.startGame();
  const handleResume = () => engineRef.current?.resumeGame();
  const handleRestart = () => engineRef.current?.restartGame();
  const handleToggleMute = () => engineRef.current?.toggleMute();
  const handleGoToLayer = (layer: StationLayerId) => engineRef.current?.goToLayer(layer);

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#07090e]">
      {/* Isolated empty WebGL container — never overwritten by React children */}
      <div ref={mountRef} className="w-full h-full" />

      {webglError && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#07090e] p-8 text-center">
          <div className="max-w-md border border-[#d8b878]/30 bg-[#0d1119] p-8">
            <h1 className="font-display text-3xl font-bold text-[#f6f1e7]">
              STRATOS: THE LIGHTNING HARVESTER
            </h1>
            <p className="mt-3 text-sm text-[#c7c1b6]">
              Tarayıcınızda WebGL2 donanım hızlandırması kullanılamıyor. Lütfen WebGL desteğini
              etkinleştirip sayfayı yenileyin.
            </p>
          </div>
        </div>
      )}

      <TitleOverlay
        visible={snapshot.phase === 'title'}
        muted={snapshot.muted}
        onStart={handleStart}
        onToggleMute={handleToggleMute}
      />

      <DiegeticVisor snapshot={snapshot} />

      <PauseOverlay
        phase={snapshot.phase}
        currentLayer={snapshot.currentLayer}
        muted={snapshot.muted}
        onResume={handleResume}
        onRestart={handleRestart}
        onToggleMute={handleToggleMute}
        onGoToLayer={handleGoToLayer}
      />
    </main>
  );
}
