import React from 'react';
import { Volume2, VolumeX } from 'lucide-react';

interface TitleOverlayProps {
  visible: boolean;
  muted: boolean;
  onStart: () => void;
  onToggleMute: () => void;
}

export const TitleOverlay: React.FC<TitleOverlayProps> = ({
  visible,
  muted,
  onStart,
  onToggleMute,
}) => {
  if (!visible) return null;

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between pointer-events-none">
      {/* Measured contrast scrim at bottom & left leaving the storm spires bright and unobstructed */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(180deg, rgba(8,10,16,0.48) 0%, rgba(8,10,16,0.08) 38%, rgba(8,10,16,0.22) 64%, rgba(7,9,14,0.88) 100%)',
        }}
      />

      {/* Quiet top bar with creator signature and audio toggle */}
      <div className="relative z-10 flex items-center justify-between px-8 md:px-14 pt-8">
        <p className="font-body text-[12px] md:text-[13px] font-medium tracking-[0.22em] text-[#e8d5b3] uppercase">
          ENES ÖZTÜRK SUNAR — ANATOLIA-ZENITH ATMOSFERİK İSTASYONU
        </p>
        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? 'Sesi aç' : 'Sesi kapat'}
          className="pointer-events-auto p-2.5 text-[#e8d5b3] hover:text-white border border-[#e8d5b3]/30 hover:border-[#e8d5b3]/70 bg-[#0b0e16]/75 transition-colors cursor-pointer"
        >
          {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>
      </div>

      {/* Bottom-left authoritative AAA title lockup & primary CTA */}
      <div className="relative z-10 px-8 md:px-14 pb-12 md:pb-16 max-w-3xl">
        <div className="w-16 h-[2px] bg-[#d98c4a] mb-5" />

        <h1
          className="font-display font-bold text-[#f6f1e7] leading-[0.95] tracking-[0.03em]"
          style={{ fontSize: 'clamp(2.9rem, 6.2vw, 5.4rem)', textWrap: 'balance' }}
        >
          STRATOS: THE LIGHTNING HARVESTER
        </h1>

        <p className="font-body mt-4 text-[15px] md:text-[17px] leading-relaxed text-[#d7d2c8] max-w-2xl">
          &ldquo;Yüksek gerilim kapasitörlerini dengele, fırtınada kopan gergi halatlarını bağla ve
          istasyonu irtifa kaybından kurtar.&rdquo;
        </p>

        <div className="mt-8 flex items-center gap-6">
          <button
            type="button"
            onClick={onStart}
            className="pointer-events-auto font-display font-semibold text-lg md:text-xl tracking-[0.18em] px-10 py-3.5 bg-[#c97a3a] hover:bg-[#dc8b48] active:bg-[#b2692e] text-[#090b10] transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f2c879]"
          >
            KÖPRÜYE ÇIK
          </button>
        </div>
      </div>
    </div>
  );
};
