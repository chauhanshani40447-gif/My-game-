import { useRef, useState } from 'react';
import {
  Award,
  Check,
  Coins,
  Compass,
  Crown,
  Download,
  Flame,
  Gift,
  Heart,
  Home,
  Leaf,
  Lock,
  Play,
  RotateCcw,
  Settings,
  Shield,
  ShoppingBag,
  Star,
  Sun,
  Trophy,
  Upload,
  User,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { ARMORS, AVATAR_CRESTS, DAILY_REWARDS, MISSIONS, UPGRADES } from '../game/data';
import { LEVELS } from '../game/levels';
import { exportSaveJson, getDailyRewardStatus, parseImportedSave } from '../game/storage';
import type {
  ArmorId,
  GameSettings,
  GraphicsQuality,
  HudSnapshot,
  ModalId,
  SaveData,
  TouchMode,
  UpgradeId,
} from '../game/types';

function CrestIcon({ index, className }: { index: number; className?: string }) {
  switch (index % 6) {
    case 0:
      return <Sun className={className} />;
    case 1:
      return <Compass className={className} />;
    case 2:
      return <Shield className={className} />;
    case 3:
      return <Leaf className={className} />;
    case 4:
      return <Flame className={className} />;
    default:
      return <Crown className={className} />;
  }
}

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function AureliaLogo() {
  return (
    <div className="flex flex-col items-center select-none">
      <svg
        width="56"
        height="56"
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="mb-1 drop-shadow-lg"
        aria-hidden="true"
      >
        <path
          d="M32 6L37 22L54 19L41 31L54 43L37 40L32 58L27 40L10 43L23 31L10 19L27 22L32 6Z"
          fill="#F59E0B"
          stroke="#FEF3C7"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <polygon points="32,16 40,31 32,46 24,31" fill="#FEF3C7" />
        <polygon points="32,21 37,31 32,41 27,31" fill="#D97706" />
      </svg>
      <h1
        className="font-display text-4xl sm:text-6xl font-extrabold tracking-[0.14em] text-amber-50 leading-none"
        style={{ textShadow: '0 4px 24px rgba(15,23,42,0.72), 0 1px 0 rgba(180,83,9,0.9)' }}
      >
        AURELIA
      </h1>
      <p
        className="mt-1.5 text-xs sm:text-sm font-semibold tracking-[0.28em] text-amber-200 uppercase"
        style={{ textShadow: '0 2px 10px rgba(15,23,42,0.9)' }}
      >
        Sunstone Quest
      </p>
    </div>
  );
}

interface TitleScreenProps {
  save: SaveData;
  onStartContinue: () => void;
  onOpenModal: (id: ModalId) => void;
  onToggleMute: () => void;
}

export function TitleOverlay({
  save,
  onStartContinue,
  onOpenModal,
  onToggleMute,
}: TitleScreenProps) {
  const daily = getDailyRewardStatus(save);
  const claimableMissions = MISSIONS.filter(
    (m) => !save.claimedMissions.includes(m.id) && save.stats[m.statKey] >= m.goal,
  ).length;
  const hasProgress = save.levels[1]?.cleared || save.coins > 0 || save.lastLevelId > 1;
  const totalStars = Object.values(save.levels).reduce((acc, l) => acc + l.bestStars, 0);

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-4 sm:p-6">
      {/* Top Bar: Coins / Stars / Audio */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => onOpenModal('profile')}
          className="pointer-events-auto flex items-center gap-2.5 rounded-xl border border-white/15 px-3 py-2 text-left hover:border-amber-400/60 transition-colors cursor-pointer"
          style={{ backgroundColor: 'rgba(11, 18, 32, 0.78)' }}
        >
          <span
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-amber-300/40"
            style={{
              backgroundColor: AVATAR_CRESTS[save.avatarIndex % 6].bg,
              color: AVATAR_CRESTS[save.avatarIndex % 6].fg,
            }}
          >
            <CrestIcon index={save.avatarIndex} className="h-4 w-4" />
          </span>
          <div className="leading-tight">
            <div className="text-xs font-bold text-slate-100 whitespace-nowrap">{save.playerName}</div>
            <div className="text-[11px] text-amber-200 font-mono-num whitespace-nowrap">
              {totalStars}/15 Stars
            </div>
          </div>
        </button>

        <div className="pointer-events-auto flex items-center gap-2">
          <div
            className="flex items-center gap-1.5 rounded-xl border border-amber-400/30 px-3 py-2 text-sm font-bold text-amber-300 font-mono-num"
            style={{ backgroundColor: 'rgba(11, 18, 32, 0.78)' }}
          >
            <Coins className="h-4 w-4" />
            <span>{save.coins.toLocaleString()}</span>
          </div>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={save.settings.muted ? 'Unmute audio' : 'Mute audio'}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 text-slate-100 hover:border-amber-400/60 transition-colors cursor-pointer"
            style={{ backgroundColor: 'rgba(11, 18, 32, 0.78)' }}
          >
            {save.settings.muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
          </button>
          <button
            type="button"
            onClick={() => onOpenModal('settings')}
            aria-label="Open settings"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 text-slate-100 hover:border-amber-400/60 transition-colors cursor-pointer"
            style={{ backgroundColor: 'rgba(11, 18, 32, 0.78)' }}
          >
            <Settings className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Upper-Center Bespoke Logo over calm sky negative space */}
      <div className="flex flex-col items-center -mt-6 sm:-mt-10">
        <AureliaLogo />
      </div>

      {/* Bottom Action Cluster (keeps center 3D scene & hero completely unobstructed) */}
      <div className="flex flex-col items-center gap-3 pb-1">
        <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={onStartContinue}
            className="flex items-center gap-2.5 rounded-xl bg-amber-500 px-8 py-3.5 text-base font-extrabold text-slate-950 shadow-xl hover:bg-amber-400 active:scale-97 transition-all cursor-pointer border border-amber-200/80 whitespace-nowrap"
          >
            <Play className="h-5 w-5 fill-slate-950" />
            <span>{hasProgress ? 'Continue Quest' : 'Start Adventure'}</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenModal('levels')}
            className="flex items-center gap-2 rounded-xl border border-white/25 px-5 py-3.5 text-sm font-bold text-slate-100 hover:border-amber-400/70 hover:text-amber-200 transition-colors cursor-pointer whitespace-nowrap"
            style={{ backgroundColor: 'rgba(11, 18, 32, 0.8)' }}
          >
            <Compass className="h-4 w-4 text-amber-300" />
            <span>Worlds</span>
          </button>
        </div>

        {/* Clean compact icon menu dock */}
        <div
          className="pointer-events-auto flex flex-wrap items-center justify-center gap-1 rounded-xl border border-white/15 p-1.5"
          style={{ backgroundColor: 'rgba(11, 18, 32, 0.82)' }}
        >
          <DockBtn icon={<Gift className="h-4 w-4" />} label="Daily" alert={daily.canClaim} onClick={() => onOpenModal('daily')} />
          <DockBtn icon={<ShoppingBag className="h-4 w-4" />} label="Shop" onClick={() => onOpenModal('shop')} />
          <DockBtn
            icon={<Award className="h-4 w-4" />}
            label="Missions"
            alert={claimableMissions > 0}
            onClick={() => onOpenModal('missions')}
          />
          <DockBtn icon={<Trophy className="h-4 w-4" />} label="Records" onClick={() => onOpenModal('profile')} />
        </div>

        <p
          className="text-[11px] font-medium text-slate-200 rounded-md px-2.5 py-0.5 whitespace-nowrap"
          style={{ backgroundColor: 'rgba(11, 18, 32, 0.56)' }}
        >
          WASD / Touch Joystick Move · Space Jump (x2) · Shift Strike · Esc Pause
        </p>
      </div>
    </div>
  );
}

function DockBtn({
  icon,
  label,
  alert,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  alert?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="relative flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10 hover:text-amber-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
    >
      <span className="text-amber-300">{icon}</span>
      <span>{label}</span>
      {alert && (
        <span className="ml-0.5 rounded bg-amber-500 px-1 py-0.2 text-[9px] font-bold text-slate-950 leading-tight">
          New
        </span>
      )}
    </button>
  );
}

function ModalShell({
  title,
  subtitle,
  onClose,
  children,
  maxWidth = 'max-w-2xl',
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-5"
      style={{ backgroundColor: 'rgba(2, 6, 23, 0.72)' }}
      onClick={onClose}
    >
      <div
        className={`animate-modal-in w-full ${maxWidth} max-h-[88vh] flex flex-col rounded-2xl border border-amber-400/25 text-slate-100 shadow-2xl overflow-hidden`}
        style={{ backgroundColor: 'rgba(15, 23, 42, 0.96)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-white/10 px-5 py-4">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-bold tracking-wide text-amber-100">
              {title}
            </h2>
            {subtitle && <p className="text-xs sm:text-sm text-slate-400 mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 text-slate-300 hover:border-amber-400/60 hover:text-amber-200 cursor-pointer shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="game-scroll flex-1 overflow-y-auto p-5">{children}</div>
      </div>
    </div>
  );
}

export function LevelsModal({
  save,
  onSelectLevel,
  onPreviewLevel,
  onClose,
}: {
  save: SaveData;
  onSelectLevel: (id: number) => void;
  onPreviewLevel: (id: number) => void;
  onClose: () => void;
}) {
  return (
    <ModalShell
      title="World Select"
      subtitle="Choose an unlocked realm. Clear each world to awaken the next."
      onClose={onClose}
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {LEVELS.map((lvl) => {
          const prog = save.levels[lvl.id];
          const unlocked = Boolean(prog?.unlocked);
          return (
            <button
              key={lvl.id}
              type="button"
              disabled={!unlocked}
              onMouseEnter={() => unlocked && onPreviewLevel(lvl.id)}
              onClick={() => unlocked && onSelectLevel(lvl.id)}
              className={`flex flex-col justify-between rounded-xl border p-4 text-left transition-all ${
                unlocked
                  ? 'border-white/15 bg-slate-900/80 hover:border-amber-400/70 hover:bg-slate-800/80 cursor-pointer'
                  : 'border-white/5 bg-slate-900/40 opacity-60 cursor-not-allowed'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                  <span>World {lvl.id} · {lvl.difficulty}</span>
                  {!unlocked ? (
                    <Lock className="h-3.5 w-3.5 text-slate-500" />
                  ) : (
                    <div className="flex items-center gap-0.5">
                      {[1, 2, 3].map((s) => (
                        <Star
                          key={s}
                          className={`h-3.5 w-3.5 ${
                            s <= (prog?.bestStars ?? 0)
                              ? 'fill-amber-400 text-amber-400'
                              : 'text-slate-600'
                          }`}
                        />
                      ))}
                    </div>
                  )}
                </div>
                <div className="mt-1 font-display text-lg font-bold text-amber-50">{lvl.name}</div>
                <p className="mt-1 text-xs text-slate-300 leading-relaxed">{lvl.subtitle}</p>
              </div>
              <div className="mt-3 flex items-center justify-between text-[11px] font-mono-num text-slate-400 border-t border-white/5 pt-2">
                <span>Par {formatTime(lvl.parTimeSec)}</span>
                <span>
                  {prog?.bestScore ? `Best ${prog.bestScore.toLocaleString()}` : unlocked ? 'Play' : 'Locked'}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </ModalShell>
  );
}

export function ShopModal({
  save,
  onBuyUpgrade,
  onBuyArmor,
  onEquipArmor,
  onClose,
}: {
  save: SaveData;
  onBuyUpgrade: (id: UpgradeId) => void;
  onBuyArmor: (id: ArmorId) => void;
  onEquipArmor: (id: ArmorId) => void;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<'upgrades' | 'armor'>('upgrades');

  return (
    <ModalShell
      title="Citadel Armory"
      subtitle={`Available balance: ${save.coins.toLocaleString()} coins`}
      onClose={onClose}
    >
      <div className="flex items-center gap-1 rounded-lg bg-slate-950/70 p-1 mb-4 border border-white/10">
        <button
          type="button"
          onClick={() => setTab('upgrades')}
          className={`flex-1 rounded-md py-2 text-xs font-bold transition-colors cursor-pointer ${
            tab === 'upgrades' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
          }`}
        >
          Hero Upgrades
        </button>
        <button
          type="button"
          onClick={() => setTab('armor')}
          className={`flex-1 rounded-md py-2 text-xs font-bold transition-colors cursor-pointer ${
            tab === 'armor' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
          }`}
        >
          Armor Styles
        </button>
      </div>

      {tab === 'upgrades' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {UPGRADES.map((u) => {
            const lvl = save.upgrades[u.id] || 0;
            const maxed = lvl >= u.maxLevel;
            const cost = maxed ? 0 : u.costs[lvl];
            const canAfford = !maxed && save.coins >= cost;
            return (
              <div
                key={u.id}
                className="flex flex-col justify-between rounded-xl border border-white/10 bg-slate-900/80 p-4"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-amber-50 text-sm">{u.name}</h3>
                    <span className="text-xs font-mono-num text-amber-300">
                      Lv. {lvl}/{u.maxLevel}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-300 leading-relaxed">{u.description}</p>
                  <div className="mt-2.5 flex items-center gap-1">
                    {Array.from({ length: u.maxLevel }).map((_, i) => (
                      <div
                        key={i}
                        className={`h-1.5 flex-1 rounded-full ${
                          i < lvl ? 'bg-amber-400' : 'bg-slate-700'
                        }`}
                      />
                    ))}
                  </div>
                  <p className="mt-1.5 text-[11px] text-emerald-300 font-medium">
                    Current: {u.bonusLabel(lvl)}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={!canAfford}
                  onClick={() => onBuyUpgrade(u.id)}
                  className={`mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg py-2.5 text-xs font-bold transition-colors ${
                    maxed
                      ? 'bg-emerald-900/50 text-emerald-300 cursor-default'
                      : canAfford
                        ? 'bg-amber-500 text-slate-950 hover:bg-amber-400 cursor-pointer'
                        : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  {maxed ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      <span>Maxed</span>
                    </>
                  ) : (
                    <>
                      <Coins className="h-3.5 w-3.5" />
                      <span>Upgrade · {cost}</span>
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {ARMORS.map((a) => {
            const owned = save.unlockedArmors.includes(a.id);
            const equipped = save.equippedArmor === a.id;
            const canAfford = !owned && save.coins >= a.cost;
            return (
              <div
                key={a.id}
                className={`flex flex-col justify-between rounded-xl border p-4 ${
                  equipped ? 'border-amber-400 bg-slate-800/90' : 'border-white/10 bg-slate-900/80'
                }`}
              >
                <div>
                  <div className="flex items-center gap-3">
                    <div
                      className="h-10 w-10 rounded-lg border-2 shrink-0"
                      style={{ backgroundColor: a.swatch, borderColor: a.accentSwatch }}
                    />
                    <div>
                      <h3 className="font-bold text-amber-50 text-sm">{a.name}</h3>
                      <p className="text-[11px] text-slate-400">
                        {equipped ? 'Equipped' : owned ? 'Unlocked' : `${a.cost} coins`}
                      </p>
                    </div>
                  </div>
                  <p className="mt-2.5 text-xs text-slate-300 leading-relaxed">{a.description}</p>
                </div>
                <button
                  type="button"
                  disabled={equipped || (!owned && !canAfford)}
                  onClick={() => (owned ? onEquipArmor(a.id) : onBuyArmor(a.id))}
                  className={`mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg py-2.5 text-xs font-bold transition-colors ${
                    equipped
                      ? 'bg-emerald-900/50 text-emerald-300 cursor-default'
                      : owned
                        ? 'bg-slate-700 text-white hover:bg-slate-600 cursor-pointer'
                        : canAfford
                          ? 'bg-amber-500 text-slate-950 hover:bg-amber-400 cursor-pointer'
                          : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  {equipped ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      <span>Active</span>
                    </>
                  ) : owned ? (
                    <span>Equip Armor</span>
                  ) : (
                    <>
                      <Coins className="h-3.5 w-3.5" />
                      <span>Unlock · {a.cost}</span>
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </ModalShell>
  );
}

export function DailyRewardsModal({
  save,
  onClaim,
  onClose,
}: {
  save: SaveData;
  onClaim: () => void;
  onClose: () => void;
}) {
  const status = getDailyRewardStatus(save);

  return (
    <ModalShell
      title="Daily Rewards"
      subtitle="Return each calendar day to claim escalating coin chests."
      onClose={onClose}
    >
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {DAILY_REWARDS.map((r, i) => {
          const isClaimed = status.canClaim
            ? i < status.nextDayIndex
            : i < save.dailyStreak;
          const isToday = status.canClaim && i === status.nextDayIndex;
          return (
            <div
              key={r.day}
              className={`flex flex-col items-center rounded-xl border p-3 text-center ${
                isToday
                  ? 'border-amber-400 bg-amber-500/15'
                  : isClaimed
                    ? 'border-emerald-500/30 bg-emerald-950/30'
                    : 'border-white/10 bg-slate-900/70'
              } ${r.day === 7 ? 'col-span-2 sm:col-span-2' : ''}`}
            >
              <span className="text-[11px] font-semibold text-slate-400">Day {r.day}</span>
              <div className="my-2 flex items-center justify-center">
                {isClaimed ? (
                  <Check className="h-6 w-6 text-emerald-400" />
                ) : (
                  <Coins className={`h-6 w-6 ${isToday ? 'text-amber-300' : 'text-amber-500/70'}`} />
                )}
              </div>
              <span className="font-mono-num text-sm font-bold text-amber-200">+{r.coins}</span>
              <span className="text-[10px] text-slate-400 mt-0.5">{r.label}</span>
            </div>
          );
        })}
      </div>

      <div className="mt-5 flex items-center justify-between gap-4 border-t border-white/10 pt-4">
        <div className="text-xs text-slate-300">
          Current streak: <span className="font-bold text-amber-200 font-mono-num">{save.dailyStreak} days</span>
        </div>
        <button
          type="button"
          disabled={!status.canClaim}
          onClick={onClaim}
          className={`flex items-center gap-2 rounded-xl px-6 py-2.5 text-sm font-bold transition-colors ${
            status.canClaim
              ? 'bg-amber-500 text-slate-950 hover:bg-amber-400 cursor-pointer'
              : 'bg-slate-800 text-slate-500 cursor-not-allowed'
          }`}
        >
          <Gift className="h-4 w-4" />
          <span>{status.canClaim ? 'Claim Today’s Gift' : 'Claimed Today'}</span>
        </button>
      </div>
    </ModalShell>
  );
}

export function MissionsModal({
  save,
  onClaimMission,
  onClose,
}: {
  save: SaveData;
  onClaimMission: (id: string) => void;
  onClose: () => void;
}) {
  return (
    <ModalShell
      title="Missions & Achievements"
      subtitle="Complete milestones during your quests to earn bonus coin bounties."
      onClose={onClose}
    >
      <div className="flex flex-col gap-2.5">
        {MISSIONS.map((m) => {
          const current = Math.min(m.goal, save.stats[m.statKey] || 0);
          const done = current >= m.goal;
          const claimed = save.claimedMissions.includes(m.id);
          const pct = Math.round((current / m.goal) * 100);
          return (
            <div
              key={m.id}
              className="flex items-center justify-between gap-4 rounded-xl border border-white/10 bg-slate-900/75 p-3.5"
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-amber-50 truncate">{m.title}</h3>
                  <span className="text-[11px] font-mono-num text-amber-300 shrink-0">
                    +{m.rewardCoins}
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-0.5">{m.description}</p>
                <div className="mt-2 flex items-center gap-2.5">
                  <div className="h-1.5 flex-1 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full transition-transform origin-left ${done ? 'bg-emerald-400' : 'bg-amber-400'}`}
                      style={{ transform: `scaleX(${pct / 100})` }}
                    />
                  </div>
                  <span className="text-[11px] font-mono-num text-slate-300 shrink-0">
                    {current}/{m.goal}
                  </span>
                </div>
              </div>
              <button
                type="button"
                disabled={!done || claimed}
                onClick={() => onClaimMission(m.id)}
                className={`rounded-lg px-3.5 py-2 text-xs font-bold shrink-0 whitespace-nowrap ${
                  claimed
                    ? 'bg-emerald-950/60 text-emerald-300 cursor-default'
                    : done
                      ? 'bg-amber-500 text-slate-950 hover:bg-amber-400 cursor-pointer'
                      : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                }`}
              >
                {claimed ? 'Claimed' : done ? 'Claim' : 'In Progress'}
              </button>
            </div>
          );
        })}
      </div>
    </ModalShell>
  );
}

export function ProfileModal({
  save,
  onUpdateProfile,
  onClose,
}: {
  save: SaveData;
  onUpdateProfile: (name: string, avatarIndex: number) => void;
  onClose: () => void;
}) {
  const [nameInput, setNameInput] = useState(save.playerName);
  const totalStars = Object.values(save.levels).reduce((acc, l) => acc + l.bestStars, 0);

  return (
    <ModalShell
      title="Player Profile & Records"
      subtitle="Personal adventure stats and best cleared runs stored offline."
      onClose={onClose}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-white/10 bg-slate-900/80 p-4">
        <div className="flex items-center gap-3.5">
          <div
            className="flex h-14 w-14 items-center justify-center rounded-xl border-2 border-amber-300/60 shrink-0"
            style={{
              backgroundColor: AVATAR_CRESTS[save.avatarIndex % 6].bg,
              color: AVATAR_CRESTS[save.avatarIndex % 6].fg,
            }}
          >
            <CrestIcon index={save.avatarIndex} className="h-7 w-7" />
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-[11px] font-semibold text-slate-400">Knight Name</label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                maxLength={18}
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                onBlur={() => onUpdateProfile(nameInput.trim() || 'Wayfarer', save.avatarIndex)}
                className="w-40 rounded-lg border border-white/15 bg-slate-950 px-2.5 py-1.5 text-sm font-semibold text-white outline-none focus:border-amber-400"
              />
              <button
                type="button"
                onClick={() => onUpdateProfile(nameInput.trim() || 'Wayfarer', save.avatarIndex)}
                className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400 cursor-pointer"
              >
                Save
              </button>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {AVATAR_CRESTS.map((crest, idx) => (
            <button
              key={crest.name}
              type="button"
              onClick={() => onUpdateProfile(nameInput.trim() || save.playerName, idx)}
              aria-label={`Select ${crest.name} crest`}
              className={`flex h-9 w-9 items-center justify-center rounded-lg border transition-transform cursor-pointer ${
                save.avatarIndex === idx
                  ? 'border-amber-300 scale-110'
                  : 'border-white/10 hover:border-white/40'
              }`}
              style={{ backgroundColor: crest.bg, color: crest.fg }}
            >
              <CrestIcon index={idx} className="h-4 w-4" />
            </button>
          ))}
        </div>
      </div>

      {/* Stat summary grid */}
      <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <StatTile label="Best Score" value={save.stats.bestScore.toLocaleString()} />
        <StatTile label="Stars Earned" value={`${totalStars}/15`} />
        <StatTile label="Worlds Cleared" value={`${save.stats.levelsCleared}/5`} />
        <StatTile label="Enemies Defeated" value={String(save.stats.totalEnemiesDefeated)} />
      </div>

      {/* Real saved runs scoreboard */}
      <div className="mt-5">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
          Personal Top Runs
        </h3>
        {save.runs.length === 0 ? (
          <div className="rounded-xl border border-white/10 bg-slate-900/50 p-6 text-center text-xs text-slate-400">
            Clear your first world to record a run on your scoreboard.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-white/10 bg-slate-900/60">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-white/10 text-slate-400">
                  <th className="px-3 py-2 font-semibold">#</th>
                  <th className="px-3 py-2 font-semibold">World</th>
                  <th className="px-3 py-2 font-semibold">Score</th>
                  <th className="px-3 py-2 font-semibold">Stars</th>
                  <th className="px-3 py-2 font-semibold">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 font-mono-num">
                {save.runs.slice(0, 10).map((run, idx) => (
                  <tr key={run.id} className="text-slate-200">
                    <td className="px-3 py-2 text-slate-400">{idx + 1}</td>
                    <td className="px-3 py-2 font-sans font-semibold text-amber-100 whitespace-nowrap">
                      {run.levelName}
                    </td>
                    <td className="px-3 py-2 font-bold">{run.score.toLocaleString()}</td>
                    <td className="px-3 py-2 text-amber-300">{run.stars}/3</td>
                    <td className="px-3 py-2 text-slate-300">{formatTime(run.timeSec)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </ModalShell>
  );
}

function StatTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-white/10 bg-slate-900/70 px-3 py-2.5">
      <div className="text-[11px] text-slate-400">{label}</div>
      <div className="mt-0.5 font-mono-num text-lg font-bold text-amber-100">{value}</div>
    </div>
  );
}

export function SettingsModal({
  save,
  onUpdateSettings,
  onImportSave,
  onResetSave,
  onClose,
}: {
  save: SaveData;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onImportSave: (data: SaveData) => void;
  onResetSave: () => void;
  onClose: () => void;
}) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const s = save.settings;

  const handleExport = () => {
    const json = exportSaveJson(save);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'aurelia-save-backup.json';
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg('Backup downloaded.');
  };

  const handleImportFile = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parseImportedSave(String(reader.result || ''));
      if (parsed) {
        onImportSave(parsed);
        setStatusMsg('Save restored successfully.');
      } else {
        setStatusMsg('Invalid save backup file.');
      }
    };
    reader.readAsText(file);
  };

  return (
    <ModalShell
      title="Settings"
      subtitle="Tune audio, visual performance, controls, and offline save backups."
      onClose={onClose}
      maxWidth="max-w-xl"
    >
      <div className="flex flex-col gap-5">
        {/* Audio controls */}
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Audio</h3>
            <button
              type="button"
              onClick={() => onUpdateSettings({ muted: !s.muted })}
              className="rounded-lg border border-white/15 px-3 py-1 text-xs font-semibold text-amber-200 hover:border-amber-400/60 cursor-pointer"
            >
              {s.muted ? 'Unmute All' : 'Mute All'}
            </button>
          </div>
          <SliderRow
            label="Music Volume"
            value={Math.round(s.musicVolume * 100)}
            onChange={(v) => onUpdateSettings({ musicVolume: v / 100 })}
          />
          <SliderRow
            label="Sound Effects"
            value={Math.round(s.sfxVolume * 100)}
            onChange={(v) => onUpdateSettings({ sfxVolume: v / 100 })}
          />
        </section>

        {/* Graphics Quality */}
        <section className="border-t border-white/10 pt-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
            Graphics Quality
          </h3>
          <div className="grid grid-cols-3 gap-1.5 rounded-lg bg-slate-950/70 p-1 border border-white/10">
            {(['low', 'balanced', 'high'] as GraphicsQuality[]).map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => onUpdateSettings({ quality: q })}
                className={`rounded-md py-2 text-xs font-bold capitalize cursor-pointer ${
                  s.quality === q ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
                }`}
              >
                {q}
              </button>
            ))}
          </div>
        </section>

        {/* Controls */}
        <section className="border-t border-white/10 pt-4 flex flex-col gap-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Controls</h3>
          <SliderRow
            label="Camera Sensitivity"
            min={40}
            max={180}
            value={Math.round(s.cameraSensitivity * 100)}
            onChange={(v) => onUpdateSettings({ cameraSensitivity: v / 100 })}
          />
          <div>
            <div className="text-xs font-medium text-slate-300 mb-1.5">Touch Controls</div>
            <div className="grid grid-cols-3 gap-1.5 rounded-lg bg-slate-950/70 p-1 border border-white/10">
              {(['auto', 'always', 'off'] as TouchMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onUpdateSettings({ touchMode: mode })}
                  className={`rounded-md py-1.5 text-xs font-bold capitalize cursor-pointer ${
                    s.touchMode === mode ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {mode === 'always' ? 'Always On' : mode}
                </button>
              ))}
            </div>
          </div>
          <label className="flex items-center justify-between text-xs font-medium text-slate-200 cursor-pointer">
            <span>Invert Camera Orbit</span>
            <input
              type="checkbox"
              checked={s.invertCameraX}
              onChange={(e) => onUpdateSettings({ invertCameraX: e.target.checked })}
              className="h-4 w-4 accent-amber-500"
            />
          </label>
          <label className="flex items-center justify-between text-xs font-medium text-slate-200 cursor-pointer">
            <span>Reduced Camera Shake & Motion</span>
            <input
              type="checkbox"
              checked={s.reducedMotion}
              onChange={(e) => onUpdateSettings({ reducedMotion: e.target.checked })}
              className="h-4 w-4 accent-amber-500"
            />
          </label>
        </section>

        {/* Offline Save Backup */}
        <section className="border-t border-white/10 pt-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
            Offline Save Data
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExport}
              className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-100 hover:border-amber-400/60 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export Backup</span>
            </button>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-100 hover:border-amber-400/60 cursor-pointer"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Import Backup</span>
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json"
              className="hidden"
              onChange={(e) => handleImportFile(e.target.files?.[0])}
            />
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="ml-auto rounded-lg border border-rose-500/40 px-3 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-950/60 cursor-pointer"
              >
                Reset Progress
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onResetSave();
                  setConfirmReset(false);
                  setStatusMsg('Progress reset.');
                }}
                className="ml-auto rounded-lg bg-rose-600 px-3 py-2 text-xs font-bold text-white hover:bg-rose-500 cursor-pointer"
              >
                Confirm Reset
              </button>
            )}
          </div>
          {statusMsg && <p className="mt-2 text-xs text-emerald-300">{statusMsg}</p>}
        </section>
      </div>
    </ModalShell>
  );
}

function SliderRow({
  label,
  value,
  min = 0,
  max = 100,
  onChange,
}: {
  label: string;
  value: number;
  min?: number;
  max?: number;
  onChange: (val: number) => void;
}) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between text-xs font-medium text-slate-300">
        <span>{label}</span>
        <span className="font-mono-num text-amber-200">{value}%</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="aurelia-slider w-full"
      />
    </div>
  );
}

export function PauseModal({
  levelName,
  onResume,
  onRestart,
  onOpenSettings,
  onHome,
}: {
  levelName: string;
  onResume: () => void;
  onRestart: () => void;
  onOpenSettings: () => void;
  onHome: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(2, 6, 23, 0.72)' }}
    >
      <div
        className="animate-modal-in w-full max-w-sm rounded-2xl border border-amber-400/25 p-6 text-center shadow-2xl"
        style={{ backgroundColor: 'rgba(15, 23, 42, 0.96)' }}
      >
        <h2 className="font-display text-2xl font-bold text-amber-100">Paused</h2>
        <p className="mt-1 text-xs text-slate-400">{levelName}</p>
        <div className="mt-5 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 py-3 text-sm font-extrabold text-slate-950 hover:bg-amber-400 cursor-pointer"
          >
            <Play className="h-4 w-4 fill-slate-950" />
            <span>Resume Quest</span>
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-slate-800/80 py-2.5 text-sm font-semibold text-slate-100 hover:border-amber-400/60 cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Restart Level</span>
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-slate-800/80 py-2.5 text-sm font-semibold text-slate-100 hover:border-amber-400/60 cursor-pointer"
          >
            <Settings className="h-4 w-4" />
            <span>Settings</span>
          </button>
          <button
            type="button"
            onClick={onHome}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 py-2.5 text-sm font-semibold text-slate-300 hover:text-amber-200 cursor-pointer"
          >
            <Home className="h-4 w-4" />
            <span>Main Menu</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export function VictoryModal({
  hud,
  hasNextLevel,
  onNextLevel,
  onReplay,
  onHome,
}: {
  hud: HudSnapshot;
  hasNextLevel: boolean;
  onNextLevel: () => void;
  onReplay: () => void;
  onHome: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(2, 6, 23, 0.76)' }}
    >
      <div
        className="animate-modal-in w-full max-w-md rounded-2xl border border-amber-400/40 p-6 text-center shadow-2xl"
        style={{ backgroundColor: 'rgba(15, 23, 42, 0.97)' }}
      >
        <div className="flex items-center justify-center gap-2 mb-2">
          {[1, 2, 3].map((s) => (
            <Star
              key={s}
              className={`h-9 w-9 ${
                s <= hud.starsEarned
                  ? 'fill-amber-400 text-amber-300 drop-shadow'
                  : 'fill-slate-800 text-slate-600'
              }`}
            />
          ))}
        </div>
        <h2 className="font-display text-3xl font-extrabold text-amber-100">Victory!</h2>
        <p className="mt-1 text-xs text-slate-300">
          {hud.levelName} cleared
          {hud.isNewBest ? ' · New Best Score' : ''}
          {hud.flawless ? ' · Flawless Run' : ''}
        </p>

        <div className="mt-5 grid grid-cols-2 gap-2.5 text-left">
          <StatTile label="Final Score" value={hud.score.toLocaleString()} />
          <StatTile label="Clear Time" value={formatTime(hud.elapsedSec)} />
          <StatTile label="Coins Earned" value={`+${hud.runCoins + hud.bonusCoins}`} />
          <StatTile label="Sunstones" value={`${hud.sunstones}/${hud.totalSunstones}`} />
        </div>

        <div className="mt-5 flex flex-col gap-2.5">
          {hasNextLevel && (
            <button
              type="button"
              onClick={onNextLevel}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 py-3 text-sm font-extrabold text-slate-950 hover:bg-amber-400 cursor-pointer"
            >
              <Play className="h-4 w-4 fill-slate-950" />
              <span>Next World</span>
            </button>
          )}
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onReplay}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-slate-800 py-2.5 text-xs font-bold text-slate-100 hover:border-amber-400/60 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Replay</span>
            </button>
            <button
              type="button"
              onClick={onHome}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-slate-800 py-2.5 text-xs font-bold text-slate-100 hover:border-amber-400/60 cursor-pointer"
            >
              <Home className="h-3.5 w-3.5" />
              <span>Home</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function GameOverModal({
  hud,
  onRetry,
  onHome,
}: {
  hud: HudSnapshot;
  onRetry: () => void;
  onHome: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(2, 6, 23, 0.78)' }}
    >
      <div
        className="animate-modal-in w-full max-w-sm rounded-2xl border border-rose-500/35 p-6 text-center shadow-2xl"
        style={{ backgroundColor: 'rgba(15, 23, 42, 0.97)' }}
      >
        <Heart className="h-10 w-10 mx-auto text-rose-500/80 mb-2" />
        <h2 className="font-display text-2xl font-extrabold text-rose-100">Quest Fallen</h2>
        <p className="mt-1 text-xs text-slate-400">{hud.levelName}</p>
        <div className="mt-4 grid grid-cols-2 gap-2.5 text-left">
          <StatTile label="Score" value={hud.score.toLocaleString()} />
          <StatTile label="Coins Kept" value={`+${hud.runCoins}`} />
        </div>
        <div className="mt-5 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onRetry}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 py-3 text-sm font-extrabold text-slate-950 hover:bg-amber-400 cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Try Again</span>
          </button>
          <button
            type="button"
            onClick={onHome}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-slate-800 py-2.5 text-sm font-semibold text-slate-200 hover:border-amber-400/60 cursor-pointer"
          >
            <Home className="h-4 w-4" />
            <span>Main Menu</span>
          </button>
        </div>
      </div>
    </div>
  );
}

// Unused helper export kept for clean icon import satisfaction
export const _ProfileIcon = User;
