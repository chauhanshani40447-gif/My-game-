import { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  Coins,
  Gem,
  Heart,
  Pause,
  RotateCcw,
  Swords,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { HudSnapshot, TouchMode } from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  muted: boolean;
  touchMode: TouchMode;
  onToggleMute: () => void;
  onPause: () => void;
  onJoystick: (x: number, y: number) => void;
  onJump: () => void;
  onAttack: () => void;
  onRotateCam: (delta: number) => void;
}

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function GameHud({
  hud,
  muted,
  touchMode,
  onToggleMute,
  onPause,
  onJoystick,
  onJump,
  onAttack,
  onRotateCam,
}: GameHudProps) {
  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const joyRef = useRef<HTMLDivElement | null>(null);
  const joyPointerId = useRef<number | null>(null);

  useEffect(() => {
    const coarse =
      window.matchMedia?.('(pointer: coarse)').matches ||
      navigator.maxTouchPoints > 0 ||
      'ontouchstart' in window;
    setIsTouchDevice(Boolean(coarse));
  }, []);

  const showTouchControls =
    touchMode === 'always' || (touchMode === 'auto' && isTouchDevice);

  const updateJoyFromPoint = (clientX: number, clientY: number) => {
    const el = joyRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.36;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnob({ x: dx, y: dy });
    onJoystick(dx / maxR, -dy / maxR);
  };

  const resetJoy = () => {
    joyPointerId.current = null;
    setKnob({ x: 0, y: 0 });
    onJoystick(0, 0);
  };

  if (hud.phase !== 'playing') return null;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-4 select-none">
      {/* Top Perimeter Status Strip */}
      <div className="flex items-start justify-between gap-2">
        {/* Top-Left: Hearts + Score + Coins */}
        <div
          className="flex flex-col gap-1.5 rounded-xl border border-white/15 px-3 py-2"
          style={{ backgroundColor: 'rgba(11, 18, 32, 0.78)' }}
        >
          <div className="flex items-center gap-1" aria-label={`Health ${hud.hp} of ${hud.maxHp}`}>
            {Array.from({ length: hud.maxHp }).map((_, i) => (
              <Heart
                key={i}
                className={`h-4 w-4 sm:h-5 sm:w-5 transition-transform duration-150 ${
                  i < hud.hp
                    ? 'fill-rose-500 text-rose-400 scale-100'
                    : 'fill-slate-800/80 text-slate-600 scale-90'
                }`}
              />
            ))}
          </div>
          <div className="flex items-center gap-3 text-xs sm:text-sm font-semibold text-slate-100">
            <span className="font-mono-num tracking-tight">{hud.score.toLocaleString()}</span>
            <span className="text-slate-500" aria-hidden="true">·</span>
            <span className="flex items-center gap-1 text-amber-300 font-mono-num">
              <Coins className="h-3.5 w-3.5" />
              {hud.runCoins}
            </span>
            {hud.combo > 1 && (
              <>
                <span className="text-slate-500" aria-hidden="true">·</span>
                <span className="text-emerald-300 font-mono-num">{hud.combo}x</span>
              </>
            )}
          </div>
        </div>

        {/* Top-Center: Objective & Boss Bar */}
        <div className="flex flex-col items-center gap-1.5 max-w-[46vw]">
          <div
            className="flex flex-col items-center rounded-xl border border-amber-400/25 px-3.5 py-1.5 text-center"
            style={{ backgroundColor: 'rgba(11, 18, 32, 0.78)' }}
          >
            <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-amber-200 whitespace-nowrap">
              <Gem className={`h-3.5 w-3.5 ${hud.portalActive ? 'text-sky-300' : 'text-amber-400'}`} />
              <span>{hud.objectiveLabel}</span>
            </div>
            <div className="text-[11px] text-slate-300 whitespace-nowrap font-mono-num">
              {hud.levelName} · {formatTime(hud.elapsedSec)}
            </div>
          </div>

          {hud.bossName && (
            <div
              className="w-48 sm:w-72 rounded-lg border border-rose-500/40 px-3 py-1.5"
              style={{ backgroundColor: 'rgba(15, 23, 42, 0.86)' }}
            >
              <div className="flex items-center justify-between text-[11px] font-semibold text-rose-200 mb-1">
                <span>{hud.bossName}</span>
                <span className="font-mono-num">
                  {hud.bossHp}/{hud.bossMaxHp}
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-rose-600 to-amber-500 transition-transform duration-150 origin-left"
                  style={{ transform: `scaleX(${Math.max(0, hud.bossHp / Math.max(1, hud.bossMaxHp))})` }}
                />
              </div>
            </div>
          )}

          {hud.checkpointNotice && (
            <div
              className="rounded-lg border border-emerald-400/40 px-3 py-1 text-xs font-semibold text-emerald-200"
              style={{ backgroundColor: 'rgba(6, 78, 59, 0.88)' }}
            >
              {hud.checkpointNotice}
            </div>
          )}
        </div>

        {/* Top-Right: Mute & Pause */}
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-xl border border-white/15 text-slate-100 hover:border-amber-400/60 hover:text-amber-200 active:scale-95 transition-transform cursor-pointer"
            style={{ backgroundColor: 'rgba(11, 18, 32, 0.78)' }}
          >
            {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
          </button>
          <button
            type="button"
            onClick={onPause}
            aria-label="Pause game"
            className="flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-xl border border-white/15 text-slate-100 hover:border-amber-400/60 hover:text-amber-200 active:scale-95 transition-transform cursor-pointer"
            style={{ backgroundColor: 'rgba(11, 18, 32, 0.78)' }}
          >
            <Pause className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Bottom Controls Row */}
      {showTouchControls ? (
        <div className="flex items-end justify-between pb-1 px-1">
          {/* Left Analog Virtual Joystick */}
          <div
            ref={joyRef}
            onPointerDown={(e) => {
              e.stopPropagation();
              joyPointerId.current = e.pointerId;
              e.currentTarget.setPointerCapture(e.pointerId);
              updateJoyFromPoint(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (joyPointerId.current !== e.pointerId) return;
              updateJoyFromPoint(e.clientX, e.clientY);
            }}
            onPointerUp={(e) => {
              if (joyPointerId.current === e.pointerId) resetJoy();
            }}
            onPointerCancel={resetJoy}
            className="pointer-events-auto relative flex h-28 w-28 sm:h-32 sm:w-32 items-center justify-center rounded-full border-2 border-white/25 touch-none-canvas"
            style={{ backgroundColor: 'rgba(11, 18, 32, 0.56)' }}
            aria-label="Movement joystick"
          >
            <div className="h-12 w-12 rounded-full border border-amber-300/30 bg-white/5" />
            <div
              className="absolute h-12 w-12 sm:h-14 sm:w-14 rounded-full border-2 border-amber-200 bg-amber-500/80 shadow-lg"
              style={{
                transform: `translate(${knob.x}px, ${knob.y}px)`,
              }}
            />
          </div>

          {/* Right Action Buttons (Camera nudge + Strike + Jump) */}
          <div className="pointer-events-auto flex flex-col items-end gap-2.5">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onRotateCam(-0.45)}
                aria-label="Rotate camera left"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-white/20 text-slate-200 active:scale-95"
                style={{ backgroundColor: 'rgba(11, 18, 32, 0.65)' }}
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onRotateCam(0.45)}
                aria-label="Rotate camera right"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-white/20 text-slate-200 active:scale-95"
                style={{ backgroundColor: 'rgba(11, 18, 32, 0.65)' }}
              >
                <RotateCcw className="h-4 w-4 -scale-x-100" />
              </button>
            </div>
            <div className="flex items-end gap-3">
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onAttack();
                }}
                aria-label="Dash Strike"
                className={`relative flex h-16 w-16 flex-col items-center justify-center rounded-full border-2 text-xs font-bold text-slate-950 active:scale-92 transition-transform touch-none-canvas ${
                  hud.dashCooldownRatio > 0.05
                    ? 'border-amber-200/40 bg-amber-500/45 text-amber-100'
                    : 'border-amber-100 bg-amber-400 shadow-lg'
                }`}
              >
                <Swords className="h-6 w-6" />
                <span className="text-[10px] leading-none mt-0.5">Strike</span>
              </button>
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onJump();
                }}
                aria-label="Jump"
                className="flex h-[72px] w-[72px] flex-col items-center justify-center rounded-full border-2 border-sky-100 bg-sky-500 text-slate-950 font-bold active:scale-92 transition-transform shadow-lg touch-none-canvas"
              >
                <ArrowUp className="h-7 w-7 stroke-[2.5]" />
                <span className="text-[10px] leading-none">Jump</span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* Flat minimal desktop control hint line */
        <div className="flex items-center justify-center pb-1">
          <div
            className="rounded-lg border border-white/10 px-3 py-1 text-[11px] font-medium text-slate-200"
            style={{ backgroundColor: 'rgba(11, 18, 32, 0.68)' }}
          >
            WASD Move · Space Jump (x2) · Shift / F Dash-Strike · Drag or Q/E Camera · Esc Pause
          </div>
        </div>
      )}
    </div>
  );
}
