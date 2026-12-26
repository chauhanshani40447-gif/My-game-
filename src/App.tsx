import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import {
  DailyRewardsModal,
  GameOverModal,
  LevelsModal,
  MissionsModal,
  PauseModal,
  ProfileModal,
  SettingsModal,
  ShopModal,
  TitleOverlay,
  VictoryModal,
} from './components/Modals';
import { AureliaAudio } from './game/audio';
import { ARMORS, DAILY_REWARDS, MISSIONS, UPGRADES } from './game/data';
import { AureliaEngine } from './game/engine';
import { getLevelById, LEVELS } from './game/levels';
import {
  createDefaultSave,
  getDailyRewardStatus,
  getLocalDateKey,
  loadSave,
  persistSave,
  recordTopRun,
} from './game/storage';
import type {
  ArmorId,
  GameSettings,
  HudSnapshot,
  ModalId,
  SaveData,
  ToastMessage,
  UpgradeId,
} from './game/types';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  levelId: 1,
  levelName: 'Suncrest Valley',
  hp: 4,
  maxHp: 4,
  score: 0,
  runCoins: 0,
  sunstones: 0,
  totalSunstones: 3,
  enemiesDefeated: 0,
  totalEnemies: 4,
  combo: 0,
  comboTimer: 0,
  elapsedSec: 0,
  dashCooldownRatio: 0,
  portalActive: false,
  bossName: null,
  bossHp: 0,
  bossMaxHp: 0,
  objectiveLabel: 'Find Sunstones (0/3)',
  checkpointNotice: null,
  damageTaken: 0,
  flawless: true,
  starsEarned: 0,
  bonusCoins: 0,
  isNewBest: false,
};

export default function App() {
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<AureliaEngine | null>(null);
  const audioRef = useRef<AureliaAudio | null>(null);
  const saveRef = useRef<SaveData>(loadSave());
  const toastCounter = useRef(0);

  const [save, setSave] = useState<SaveData>(() => saveRef.current);
  const [hud, setHud] = useState<HudSnapshot>(() => ({
    ...INITIAL_HUD,
    levelId: saveRef.current.lastLevelId,
    levelName: getLevelById(saveRef.current.lastLevelId).name,
    maxHp: 4 + (saveRef.current.upgrades.vitality || 0),
    hp: 4 + (saveRef.current.upgrades.vitality || 0),
  }));
  const [activeModal, setActiveModal] = useState<ModalId>('none');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [webglLost, setWebglLost] = useState(false);

  const pushToast = useCallback((text: string, tone: ToastMessage['tone'] = 'gold') => {
    const id = ++toastCounter.current;
    setToasts((prev) => [...prev.slice(-2), { id, text, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 2600);
  }, []);

  const commitSave = useCallback((updater: (prev: SaveData) => SaveData) => {
    const next = updater(saveRef.current);
    saveRef.current = next;
    persistSave(next);
    setSave(next);
    engineRef.current?.syncSave(next);
    return next;
  }, []);

  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;

    const audio = new AureliaAudio();
    audioRef.current = audio;

    const engine = new AureliaEngine(host, saveRef.current, audio, {
      onHudUpdate: (snapshot) => {
        setHud(snapshot);
      },
      onVictory: (summary) => {
        const lvl = getLevelById(summary.levelId);
        commitSave((prev) => {
          const prevProg = prev.levels[summary.levelId] ?? {
            unlocked: true,
            cleared: false,
            bestStars: 0,
            bestScore: 0,
            bestTimeSec: null,
          };
          const nextLevels = { ...prev.levels };
          nextLevels[summary.levelId] = {
            unlocked: true,
            cleared: true,
            bestStars: Math.max(prevProg.bestStars, summary.stars),
            bestScore: Math.max(prevProg.bestScore, summary.score),
            bestTimeSec:
              prevProg.bestTimeSec === null
                ? summary.timeSec
                : Math.min(prevProg.bestTimeSec, summary.timeSec),
          };
          const nextId = summary.levelId + 1;
          if (LEVELS.some((l) => l.id === nextId) && nextLevels[nextId]) {
            nextLevels[nextId] = { ...nextLevels[nextId], unlocked: true };
          }
          const runEntry = {
            id: `${Date.now()}_${summary.levelId}`,
            levelId: summary.levelId,
            levelName: lvl.name,
            score: summary.score,
            stars: summary.stars,
            coins: summary.coins + summary.bonusCoins,
            timeSec: summary.timeSec,
            enemiesDefeated: summary.enemiesDefeated,
            flawless: summary.flawless,
            dateIso: new Date().toISOString(),
            playerName: prev.playerName,
          };
          return {
            ...prev,
            coins: prev.coins + summary.coins + summary.bonusCoins,
            lastLevelId: LEVELS.some((l) => l.id === nextId) ? nextId : summary.levelId,
            levels: nextLevels,
            stats: {
              ...prev.stats,
              totalCoinsCollected: prev.stats.totalCoinsCollected + summary.coins + summary.bonusCoins,
              totalEnemiesDefeated: prev.stats.totalEnemiesDefeated + summary.enemiesDefeated,
              totalSunstonesFound: prev.stats.totalSunstonesFound + summary.sunstones,
              levelsCleared: Object.values(nextLevels).filter((l) => l.cleared).length,
              totalPlayTimeSec: prev.stats.totalPlayTimeSec + summary.timeSec,
              maxCombo: Math.max(prev.stats.maxCombo, summary.maxCombo),
              flawlessClears: prev.stats.flawlessClears + (summary.flawless ? 1 : 0),
              bestScore: Math.max(prev.stats.bestScore, summary.score),
            },
            runs: recordTopRun(prev.runs, runEntry),
          };
        });
      },
      onGameOver: (summary) => {
        commitSave((prev) => ({
          ...prev,
          coins: prev.coins + summary.coins,
          stats: {
            ...prev.stats,
            totalCoinsCollected: prev.stats.totalCoinsCollected + summary.coins,
            totalEnemiesDefeated: prev.stats.totalEnemiesDefeated + summary.enemiesDefeated,
            totalSunstonesFound: prev.stats.totalSunstonesFound + summary.sunstones,
            totalPlayTimeSec: prev.stats.totalPlayTimeSec + summary.timeSec,
            maxCombo: Math.max(prev.stats.maxCombo, summary.maxCombo),
            bestScore: Math.max(prev.stats.bestScore, summary.score),
          },
        }));
      },
      onToast: (text, tone) => pushToast(text, tone),
      onWebglLost: (lost) => setWebglLost(lost),
    });

    engineRef.current = engine;

    return () => {
      engine.dispose();
      audio.dispose();
      engineRef.current = null;
      audioRef.current = null;
    };
  }, [commitSave, pushToast]);

  // Keyboard quick start on title screen (Enter / Space)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (hud.phase === 'title' && activeModal === 'none') {
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          audioRef.current?.playUiClick();
          engineRef.current?.startLevel(saveRef.current.lastLevelId || 1);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [hud.phase, activeModal]);

  const handleToggleMute = () => {
    audioRef.current?.playUiClick();
    commitSave((prev) => ({
      ...prev,
      settings: { ...prev.settings, muted: !prev.settings.muted },
    }));
  };

  const handleOpenModal = (id: ModalId) => {
    audioRef.current?.playUiClick();
    setActiveModal(id);
  };

  const handleStartContinue = () => {
    audioRef.current?.playUiClick();
    setActiveModal('none');
    engineRef.current?.startLevel(save.lastLevelId || 1);
  };

  const handleSelectLevel = (id: number) => {
    audioRef.current?.playUiClick();
    commitSave((prev) => ({ ...prev, lastLevelId: id }));
    setActiveModal('none');
    engineRef.current?.startLevel(id);
  };

  const handleBuyUpgrade = (id: UpgradeId) => {
    const def = UPGRADES.find((u) => u.id === id);
    if (!def) return;
    const lvl = save.upgrades[id] || 0;
    if (lvl >= def.maxLevel) return;
    const cost = def.costs[lvl];
    if (save.coins < cost) return;
    audioRef.current?.playSunstone();
    commitSave((prev) => ({
      ...prev,
      coins: prev.coins - cost,
      upgrades: { ...prev.upgrades, [id]: lvl + 1 },
      stats: { ...prev.stats, upgradesBought: prev.stats.upgradesBought + 1 },
    }));
    pushToast(`${def.name} upgraded to Lv. ${lvl + 1}`, 'emerald');
  };

  const handleBuyArmor = (id: ArmorId) => {
    const armor = ARMORS.find((a) => a.id === id);
    if (!armor || save.unlockedArmors.includes(id) || save.coins < armor.cost) return;
    audioRef.current?.playSunstone();
    commitSave((prev) => ({
      ...prev,
      coins: prev.coins - armor.cost,
      unlockedArmors: [...prev.unlockedArmors, id],
      equippedArmor: id,
    }));
    engineRef.current?.setArmorPreview(id);
    pushToast(`${armor.name} unlocked and equipped`, 'gold');
  };

  const handleEquipArmor = (id: ArmorId) => {
    if (!save.unlockedArmors.includes(id)) return;
    audioRef.current?.playUiClick();
    commitSave((prev) => ({ ...prev, equippedArmor: id }));
    engineRef.current?.setArmorPreview(id);
    pushToast(`${ARMORS.find((a) => a.id === id)?.name ?? 'Armor'} equipped`, 'sky');
  };

  const handleClaimDaily = () => {
    const status = getDailyRewardStatus(save);
    if (!status.canClaim) return;
    const reward = DAILY_REWARDS[status.nextDayIndex];
    audioRef.current?.playSunstone();
    commitSave((prev) => ({
      ...prev,
      coins: prev.coins + reward.coins,
      dailyStreak: status.nextStreak,
      lastDailyClaimDate: getLocalDateKey(),
      stats: {
        ...prev.stats,
        totalCoinsCollected: prev.stats.totalCoinsCollected + reward.coins,
        dailyClaimedCount: prev.stats.dailyClaimedCount + 1,
      },
    }));
    pushToast(`Day ${reward.day} reward claimed (+${reward.coins} coins)`, 'gold');
  };

  const handleClaimMission = (id: string) => {
    const m = MISSIONS.find((x) => x.id === id);
    if (!m || save.claimedMissions.includes(id) || save.stats[m.statKey] < m.goal) return;
    audioRef.current?.playCoin(6);
    commitSave((prev) => ({
      ...prev,
      coins: prev.coins + m.rewardCoins,
      claimedMissions: [...prev.claimedMissions, id],
      stats: {
        ...prev.stats,
        totalCoinsCollected: prev.stats.totalCoinsCollected + m.rewardCoins,
      },
    }));
    pushToast(`${m.title} complete (+${m.rewardCoins} coins)`, 'emerald');
  };

  const handleUpdateProfile = (playerName: string, avatarIndex: number) => {
    audioRef.current?.playUiClick();
    commitSave((prev) => ({ ...prev, playerName, avatarIndex }));
    pushToast('Profile saved', 'sky');
  };

  const handleUpdateSettings = (patch: Partial<GameSettings>) => {
    commitSave((prev) => ({ ...prev, settings: { ...prev.settings, ...patch } }));
  };

  const handleImportSave = (data: SaveData) => {
    saveRef.current = data;
    persistSave(data);
    setSave(data);
    engineRef.current?.syncSave(data);
    engineRef.current?.previewLevel(data.lastLevelId || 1);
    pushToast('Save backup restored', 'emerald');
  };

  const handleResetSave = () => {
    const fresh = createDefaultSave();
    saveRef.current = fresh;
    persistSave(fresh);
    setSave(fresh);
    engineRef.current?.syncSave(fresh);
    engineRef.current?.previewLevel(1);
    pushToast('Progress reset', 'rose');
  };

  const hasNextLevel = LEVELS.some((l) => l.id === hud.levelId + 1);

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-slate-950">
      {/* Isolated WebGL Viewport Container */}
      <div ref={canvasHostRef} className="absolute inset-0 z-0 touch-none-canvas" />

      {/* WebGL Context Lost Graceful Fallback */}
      {webglLost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/95 p-6 text-center">
          <div className="max-w-sm rounded-2xl border border-amber-400/30 bg-slate-900 p-6">
            <h2 className="font-display text-xl font-bold text-amber-100">Display Context Lost</h2>
            <p className="mt-2 text-xs text-slate-300">
              Graphics rendering was interrupted. Your progress is safely stored offline.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950 cursor-pointer"
            >
              Reload Game
            </button>
          </div>
        </div>
      )}

      {/* Title Screen Overlay */}
      {hud.phase === 'title' && activeModal === 'none' && (
        <TitleOverlay
          save={save}
          onStartContinue={handleStartContinue}
          onOpenModal={handleOpenModal}
          onToggleMute={handleToggleMute}
        />
      )}

      {/* Active Gameplay HUD & Touch Controls */}
      <GameHud
        hud={hud}
        muted={save.settings.muted}
        touchMode={save.settings.touchMode}
        onToggleMute={handleToggleMute}
        onPause={() => {
          audioRef.current?.playUiClick();
          engineRef.current?.pauseGame();
        }}
        onJoystick={(x, y) => engineRef.current?.setTouchJoystick(x, y)}
        onJump={() => engineRef.current?.triggerJump()}
        onAttack={() => engineRef.current?.triggerDashAttack()}
        onRotateCam={(d) => engineRef.current?.rotateCameraBy(d)}
      />

      {/* Pause Overlay */}
      {hud.phase === 'paused' && activeModal === 'none' && (
        <PauseModal
          levelName={hud.levelName}
          onResume={() => {
            audioRef.current?.playUiClick();
            engineRef.current?.resumeGame();
          }}
          onRestart={() => {
            audioRef.current?.playUiClick();
            engineRef.current?.restartLevel();
          }}
          onOpenSettings={() => handleOpenModal('settings')}
          onHome={() => {
            audioRef.current?.playUiClick();
            engineRef.current?.returnToTitle();
          }}
        />
      )}

      {/* Victory Overlay */}
      {hud.phase === 'victory' && (
        <VictoryModal
          hud={hud}
          hasNextLevel={hasNextLevel}
          onNextLevel={() => handleSelectLevel(hud.levelId + 1)}
          onReplay={() => {
            audioRef.current?.playUiClick();
            engineRef.current?.restartLevel();
          }}
          onHome={() => {
            audioRef.current?.playUiClick();
            engineRef.current?.returnToTitle();
          }}
        />
      )}

      {/* Game Over Overlay */}
      {hud.phase === 'gameover' && (
        <GameOverModal
          hud={hud}
          onRetry={() => {
            audioRef.current?.playUiClick();
            engineRef.current?.restartLevel();
          }}
          onHome={() => {
            audioRef.current?.playUiClick();
            engineRef.current?.returnToTitle();
          }}
        />
      )}

      {/* Secondary Menus */}
      {activeModal === 'levels' && (
        <LevelsModal
          save={save}
          onSelectLevel={handleSelectLevel}
          onPreviewLevel={(id) => engineRef.current?.previewLevel(id)}
          onClose={() => setActiveModal('none')}
        />
      )}
      {activeModal === 'shop' && (
        <ShopModal
          save={save}
          onBuyUpgrade={handleBuyUpgrade}
          onBuyArmor={handleBuyArmor}
          onEquipArmor={handleEquipArmor}
          onClose={() => setActiveModal('none')}
        />
      )}
      {activeModal === 'daily' && (
        <DailyRewardsModal
          save={save}
          onClaim={handleClaimDaily}
          onClose={() => setActiveModal('none')}
        />
      )}
      {activeModal === 'missions' && (
        <MissionsModal
          save={save}
          onClaimMission={handleClaimMission}
          onClose={() => setActiveModal('none')}
        />
      )}
      {activeModal === 'profile' && (
        <ProfileModal
          save={save}
          onUpdateProfile={handleUpdateProfile}
          onClose={() => setActiveModal('none')}
        />
      )}
      {activeModal === 'settings' && (
        <SettingsModal
          save={save}
          onUpdateSettings={handleUpdateSettings}
          onImportSave={handleImportSave}
          onResetSave={handleResetSave}
          onClose={() => setActiveModal('none')}
        />
      )}

      {/* Toast Feedback Banner */}
      <div className="pointer-events-none fixed top-16 left-1/2 z-40 flex flex-col items-center gap-1.5 -translate-x-1/2">
        {toasts.map((t) => {
          const border =
            t.tone === 'emerald'
              ? 'border-emerald-400/50 text-emerald-100'
              : t.tone === 'sky'
                ? 'border-sky-400/50 text-sky-100'
                : t.tone === 'rose'
                  ? 'border-rose-400/50 text-rose-100'
                  : 'border-amber-400/50 text-amber-100';
          return (
            <div
              key={t.id}
              className={`animate-toast-in rounded-xl border px-4 py-1.5 text-xs font-bold shadow-xl whitespace-nowrap ${border}`}
              style={{ backgroundColor: 'rgba(11, 18, 32, 0.9)' }}
            >
              {t.text}
            </div>
          );
        })}
      </div>
    </div>
  );
}
