import React from 'react';
import type { DiegeticSnapshot } from '../game/types';

interface DiegeticVisorProps {
  snapshot: DiegeticSnapshot;
}

/**
 * MUTLAK DİEGETİK ARAYÜZ (ZERO-UI)
 * Zero artificial floating stat bars, text boxes, FPS counters, or debug coordinates.
 * Communicates strictly through Enes Öztürk's heated golden helmet visor optics
 * (frost, rain streaks, blue Faraday static rim, thermal glow) and his physical
 * wrist-mounted brass analog Altimeter & Gyroscope Horizon instrument (Tab to raise).
 */
export const DiegeticVisor: React.FC<DiegeticVisorProps> = ({ snapshot }) => {
  if (snapshot.phase !== 'playing') return null;

  const frostAlpha = Math.max(0, Math.min(0.78, (1 - snapshot.suitOxygen) * 0.92 + (snapshot.currentLayer >= 4 ? 0.14 : 0)));
  const staticAlpha = Math.max(0, Math.min(0.65, (snapshot.staticCharge - 0.18) * 0.85));
  const rainAlpha = Math.max(0, Math.min(0.45, snapshot.rainIntensity * 0.48));
  const damageAlpha = Math.max(0, Math.min(0.6, snapshot.damageFlash * 0.65));

  // Analog needle angles for the physical brass wrist rig
  const altNorm = Math.max(0, Math.min(1, (snapshot.altitudeMeters - 10400) / 2200));
  const altDeg = -125 + altNorm * 250;
  const chgDeg = -125 + Math.max(0, Math.min(1, snapshot.capacitorCharge)) * 250;
  const rollDeg = (-snapshot.stationRollRad * 180) / Math.PI * 2.8;
  const pitchPx = Math.max(-14, Math.min(14, snapshot.stationPitchRad * 180));

  return (
    <div className="fixed inset-0 z-10 pointer-events-none overflow-hidden">
      {/* Subtle heated golden visor rim vignette */}
      <div
        className="absolute inset-0"
        style={{
          background:
            snapshot.cameraMode === 'first_person'
              ? 'radial-gradient(ellipse 82% 78% at 50% 50%, rgba(255,204,112,0) 64%, rgba(28,18,8,0.42) 88%, rgba(8,6,4,0.88) 100%)'
              : 'radial-gradient(ellipse 88% 84% at 50% 50%, rgba(0,0,0,0) 74%, rgba(12,10,8,0.36) 100%)',
        }}
      />

      {/* High-altitude visor frost condensation when oxygen drops or on top spires */}
      {frostAlpha > 0.02 && (
        <div
          className="absolute inset-0 transition-opacity duration-200"
          style={{
            opacity: frostAlpha,
            background:
              'radial-gradient(ellipse 72% 68% at 50% 50%, rgba(195,228,255,0) 56%, rgba(185,222,250,0.38) 88%, rgba(220,242,255,0.72) 100%)',
          }}
        />
      )}

      {/* Faraday copper mesh blue static discharge glow on visor edge */}
      {staticAlpha > 0.02 && (
        <div
          className="absolute inset-0"
          style={{
            opacity: staticAlpha,
            boxShadow: 'inset 0 0 95px rgba(72, 198, 255, 0.65), inset 0 0 28px rgba(165, 232, 255, 0.55)',
          }}
        />
      )}

      {/* Electrical shock impact rim pulse */}
      {damageAlpha > 0.02 && (
        <div
          className="absolute inset-0"
          style={{
            opacity: damageAlpha,
            boxShadow: 'inset 0 0 110px rgba(255, 72, 36, 0.72)',
          }}
        />
      )}

      {/* Rain streaks across outer helmet visor when exposed to storm */}
      {rainAlpha > 0.06 && (
        <svg
          className="visor-rain-layer absolute -inset-[15%] w-[130%] h-[130%]"
          style={{ opacity: rainAlpha }}
          viewBox="0 0 400 300"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <g stroke="#cde8ff" strokeWidth="0.6" strokeLinecap="round" opacity="0.55">
            <line x1="28" y1="12" x2="22" y2="38" />
            <line x1="84" y1="45" x2="77" y2="76" />
            <line x1="142" y1="18" x2="136" y2="44" />
            <line x1="210" y1="60" x2="203" y2="90" />
            <line x1="278" y1="22" x2="271" y2="54" />
            <line x1="344" y1="50" x2="337" y2="82" />
            <line x1="56" y1="140" x2="49" y2="174" />
            <line x1="120" y1="185" x2="114" y2="215" />
            <line x1="196" y1="152" x2="189" y2="184" />
            <line x1="262" y1="195" x2="255" y2="228" />
            <line x1="322" y1="148" x2="315" y2="180" />
            <line x1="376" y1="210" x2="369" y2="244" />
            <line x1="18" y1="228" x2="12" y2="260" />
            <line x1="168" y1="242" x2="161" y2="274" />
            <line x1="298" y1="252" x2="291" y2="282" />
          </g>
        </svg>
      )}

      {/* Minimal etched optical reticle pinhole at screen center (no text labels) */}
      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
        <div
          className="rounded-full transition-transform duration-150"
          style={{
            width: snapshot.canGrapple ? 18 : snapshot.canInteract ? 14 : 5,
            height: snapshot.canGrapple ? 18 : snapshot.canInteract ? 14 : 5,
            border: snapshot.canGrapple
              ? '1.5px solid rgba(118, 224, 255, 0.92)'
              : snapshot.canInteract
                ? '1.5px solid rgba(242, 198, 109, 0.92)'
                : '1px solid rgba(245, 232, 206, 0.55)',
            backgroundColor:
              snapshot.canGrapple || snapshot.canInteract
                ? 'transparent'
                : 'rgba(245, 232, 206, 0.5)',
          }}
        />
        {snapshot.canInteract && snapshot.interactGlyph && (
          <span className="mt-2 font-display text-[11px] font-semibold tracking-[0.14em] text-[#f2c879]/90">
            {snapshot.interactGlyph}
          </span>
        )}
      </div>

      {/* Physical Wrist-Mounted Brass Analog Altimeter & Gyroscope Horizon (raise closer with Tab) */}
      <div
        className="absolute left-6 bottom-5 transition-transform duration-300 ease-out"
        style={{
          transform: snapshot.wristRaised
            ? 'translate3d(18px, -18px, 0) scale(1.28)'
            : 'translate3d(0, 12px, 0) scale(0.78)',
          transformOrigin: 'bottom left',
          opacity: snapshot.wristRaised ? 0.98 : 0.76,
        }}
      >
        <div className="flex items-end gap-2.5">
          {/* Brass Altimeter Dial */}
          <svg width="84" height="84" viewBox="0 0 100 100" aria-hidden="true">
            <circle cx="50" cy="50" r="46" fill="#171410" stroke="#b98e42" strokeWidth="6" />
            <circle cx="50" cy="50" r="39" fill="none" stroke="#6f562b" strokeWidth="1.2" />
            {Array.from({ length: 13 }).map((_, i) => {
              const a = ((-125 + (i / 12) * 250 - 90) * Math.PI) / 180;
              const major = i % 3 === 0;
              const r1 = major ? 29 : 33;
              const r2 = 38;
              return (
                <line
                  key={i}
                  x1={50 + Math.cos(a) * r1}
                  y1={50 + Math.sin(a) * r1}
                  x2={50 + Math.cos(a) * r2}
                  y2={50 + Math.sin(a) * r2}
                  stroke={i <= 2 ? '#d9534f' : '#e4cfa3'}
                  strokeWidth={major ? 2.2 : 1.1}
                />
              );
            })}
            <g transform={`rotate(${altDeg} 50 50)`}>
              <line x1="50" y1="54" x2="50" y2="19" stroke="#ff6b4a" strokeWidth="2.6" strokeLinecap="round" />
            </g>
            <circle cx="50" cy="50" r="4.5" fill="#c9a04e" />
          </svg>

          {/* Brass Gyroscope Artificial Horizon */}
          <svg width="72" height="72" viewBox="0 0 100 100" aria-hidden="true">
            <defs>
              <clipPath id="gyroClip">
                <circle cx="50" cy="50" r="40" />
              </clipPath>
            </defs>
            <circle cx="50" cy="50" r="46" fill="#151310" stroke="#b98e42" strokeWidth="6" />
            <g clipPath="url(#gyroClip)">
              <g transform={`rotate(${rollDeg} 50 50) translate(0 ${pitchPx})`}>
                <rect x="-20" y="-30" width="140" height="80" fill="#213854" />
                <rect x="-20" y="50" width="140" height="80" fill="#4f2c1b" />
                <line x1="-10" y1="50" x2="110" y2="50" stroke="#f2c879" strokeWidth="2.5" />
              </g>
            </g>
            {/* Fixed brass aircraft wing reference */}
            <path d="M26 50 H42 M58 50 H74 M50 45 V55" stroke="#e8cfa0" strokeWidth="2.2" />
            <circle cx="50" cy="50" r="40" fill="none" stroke="#6f562b" strokeWidth="1.5" />
          </svg>

          {/* Compact Brass Capacitor Voltage Dial */}
          <svg width="62" height="62" viewBox="0 0 100 100" aria-hidden="true">
            <circle cx="50" cy="50" r="45" fill="#151412" stroke="#b98e42" strokeWidth="6" />
            <g transform={`rotate(${chgDeg} 50 50)`}>
              <line x1="50" y1="54" x2="50" y2="21" stroke={snapshot.capacitorHeat > 0.65 ? '#ff4a2b' : '#63d2ff'} strokeWidth="3.2" strokeLinecap="round" />
            </g>
            <circle cx="50" cy="50" r="5" fill="#c9a04e" />
            {/* Tiny physical brass carabiner lock jewel (lit amber when tethered) */}
            <circle
              cx="50"
              cy="76"
              r="5.5"
              fill={snapshot.tethered ? '#f2c257' : snapshot.nearRailing ? '#5e4b25' : '#26221c'}
            />
          </svg>
        </div>
      </div>
    </div>
  );
};
