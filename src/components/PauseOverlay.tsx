import React from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { STATION_LAYERS, type GamePhase, type StationLayerId } from '../game/types';

interface PauseOverlayProps {
  phase: GamePhase;
  currentLayer: StationLayerId;
  muted: boolean;
  onResume: () => void;
  onRestart: () => void;
  onToggleMute: () => void;
  onGoToLayer: (layer: StationLayerId) => void;
}

export const PauseOverlay: React.FC<PauseOverlayProps> = ({
  phase,
  currentLayer,
  muted,
  onResume,
  onRestart,
  onToggleMute,
  onGoToLayer,
}) => {
  if (phase !== 'paused' && phase !== 'victory' && phase !== 'defeat') return null;

  const isVictory = phase === 'victory';
  const isDefeat = phase === 'defeat';

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#07090e]/90 p-6">
      <div className="w-full max-w-2xl border border-[#d8b878]/25 bg-[#0d1119] p-8 md:p-10 text-[#f2ede4]">
        <p className="text-xs tracking-[0.22em] text-[#d8b878] uppercase">
          ENES ÖZTÜRK — ANATOLIA-ZENITH ATMOSFERİK İSTASYONU
        </p>

        <h2 className="font-display text-4xl md:text-5xl font-bold tracking-[0.04em] mt-2">
          {isVictory
            ? 'THE STORM-RAIDER DÜŞÜRÜLDÜ'
            : isDefeat
              ? 'İRTİFA KAYBI'
              : 'İSTASYON DURAKLATILDI'}
        </h2>

        <p className="mt-3 text-sm md:text-base text-[#bfb9ae] leading-relaxed">
          {isVictory
            ? 'Zirve Mikrodalga Vericisi güvende. Anatolia-Zenith 12.000 metre irtifada fırtına hasadına devam ediyor.'
            : isDefeat
              ? 'Fırtına hasarı istasyon dengesini bozdu. Halatları zamanında onararak ve kapasitörleri dengeleyerek yeniden deneyin.'
              : 'Tüm veriler doğrudan teçhizatınızdan ve pirinç analog göstergelerden okunur.'}
        </p>

        {phase === 'paused' && (
          <>
            {/* 5-Layer Elevator Transfer */}
            <div className="mt-7 pt-6 border-t border-white/10">
              <p className="text-xs tracking-[0.16em] text-[#a59f94] uppercase mb-3">
                Asansör Katman Geçişi
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                {STATION_LAYERS.map((layer) => {
                  const active = layer.id === currentLayer;
                  return (
                    <button
                      key={layer.id}
                      type="button"
                      onClick={() => onGoToLayer(layer.id)}
                      className={`px-3 py-2.5 text-left border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#c97a3a] text-[#090b10] border-[#c97a3a] font-semibold'
                          : 'bg-[#121722] text-[#e2dcd2] border-white/10 hover:border-[#d8b878]/50'
                      }`}
                    >
                      <span className="block font-display text-base leading-none">
                        0{layer.id}
                      </span>
                      <span className="block text-[11px] mt-1 leading-tight">
                        {layer.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Clean Controls Reference */}
            <div className="mt-6 pt-6 border-t border-white/10 grid grid-cols-2 sm:grid-cols-3 gap-y-2.5 gap-x-4 text-xs text-[#c7c1b6]">
              <div><strong className="text-[#f2c879]">WASD</strong> — Hareket</div>
              <div><strong className="text-[#f2c879]">Shift / Space</strong> — Koş / Zıpla</div>
              <div><strong className="text-[#f2c879]">Fare</strong> — Bakış</div>
              <div><strong className="text-[#f2c879]">E</strong> — Şalter / Asansör / Onar</div>
              <div><strong className="text-[#f2c879]">F</strong> — Emniyet Halatı Bağla</div>
              <div><strong className="text-[#f2c879]">Q</strong> — Üst Katmana Çık</div>
              <div><strong className="text-[#f2c879]">1</strong> — Arc-Lance Mızrağı</div>
              <div><strong className="text-[#f2c879]">2</strong> — Pnömatik Kaynak</div>
              <div><strong className="text-[#f2c879]">3</strong> — Manyetik Kanca</div>
              <div><strong className="text-[#f2c879]">Sol Tık</strong> — Ateş / Kaynak / Kanca</div>
              <div><strong className="text-[#f2c879]">Tab</strong> — Bilek Altimetresi</div>
              <div><strong className="text-[#f2c879]">V</strong> — Kamera (1. / 3. Şahıs)</div>
            </div>
          </>
        )}

        <div className="mt-8 flex flex-wrap items-center gap-3">
          {phase === 'paused' && (
            <button
              type="button"
              onClick={onResume}
              className="font-display font-semibold text-base tracking-[0.16em] px-7 py-3 bg-[#c97a3a] hover:bg-[#dc8b48] text-[#090b10] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              DEVAM ET
            </button>
          )}
          <button
            type="button"
            onClick={onRestart}
            className={`font-display font-semibold text-base tracking-[0.16em] px-7 py-3 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              phase === 'paused'
                ? 'border border-white/20 hover:border-[#d8b878]/60 text-[#f2ede4]'
                : 'bg-[#c97a3a] hover:bg-[#dc8b48] text-[#090b10]'
            }`}
          >
            YENİDEN BAŞLAT
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            className="ml-auto flex items-center gap-2 px-4 py-3 border border-white/15 hover:border-white/40 text-xs tracking-[0.1em] text-[#e2dcd2] cursor-pointer whitespace-nowrap shrink-0"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            <span>{muted ? 'SES KAPALI' : 'SES AÇIK'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
