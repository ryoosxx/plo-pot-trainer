import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { AnteType, Level } from '../domain/types';
import {
  DEFAULT_SETTINGS,
  JP_DENOMS,
  RATE_PRESETS,
  SETTINGS_KEY,
  US_DENOMS,
  defaultAnte,
  levelsFromTo,
  normalizeStake,
  rateProblem,
  type ChipPreset,
  type QuestionCount,
  type RatePreset,
  type RevealSpeed,
  type Settings,
  type StraddleMode,
  type TimeLimitSec,
} from './schema';
import {
  decodeSettings,
  writeSettingsToLocalStorage,
  type PersistNoticeKind,
} from './persist';
import { usePersistNoticeStore } from './notice';

interface SettingsState extends Settings {
  setRatePreset: (preset: Exclude<RatePreset, 'custom'>) => void;
  /** SB・BB を保存する。BB が SB 未満など、使えない組み合わせは保存しない。 */
  setCustomRate: (sb: number, bb: number) => void;
  setAnteType: (anteType: AnteType) => void;
  setAnte: (ante: number) => void;
  setStraddle: (straddle: StraddleMode) => void;
  setLevelRange: (min: Level, max: Level) => void;
  setQuestionCount: (questionCount: QuestionCount) => void;
  setTimeLimitSec: (timeLimitSec: TimeLimitSec) => void;
  setChipPreset: (chipPreset: Exclude<ChipPreset, 'custom'>) => void;
  setSound: (sound: boolean) => void;
  setVibe: (vibe: boolean) => void;
  setRevealSpeed: (revealSpeed: RevealSpeed) => void;
  setAutoNext: (autoNext: boolean) => void;
}

function applyDecodeNotice(
  notice: PersistNoticeKind | null,
  error: unknown,
): void {
  if (notice) usePersistNoticeStore.getState().notify(notice, error);
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set, get) => ({
      ...DEFAULT_SETTINGS,
      setRatePreset: (preset) => {
        const found = RATE_PRESETS.find((item) => item.id === preset);
        if (!found) return;
        set({
          ratePreset: preset,
          // アンティはレートに合わせて既定額へ戻す（桁が変わると出題できない）
          ...normalizeStake(found.sb, found.bb, get().anteType, 0),
        });
      },
      setCustomRate: (sb, bb) => {
        if (rateProblem(sb, bb) !== null) return;
        set({
          ratePreset: 'custom',
          ...normalizeStake(sb, bb, get().anteType, 0),
        });
      },
      setAnteType: (anteType) => {
        set({ anteType, ante: defaultAnte(anteType, get().bb, get().unit) });
      },
      setAnte: (ante) => {
        const { sb, bb, anteType } = get();
        set(normalizeStake(sb, bb, anteType, ante));
      },
      setStraddle: (straddle) => set({ straddle }),
      setLevelRange: (min, max) => {
        const next = levelsFromTo(min, max);
        const current = get().levels;
        if (
          current.length === next.length &&
          current.every((level, index) => level === next[index])
        ) {
          return;
        }
        set({ levels: next });
      },
      setQuestionCount: (questionCount) => set({ questionCount }),
      setTimeLimitSec: (timeLimitSec) => set({ timeLimitSec }),
      setChipPreset: (chipPreset) => {
        if (chipPreset === 'us') {
          set({ chipPreset, chipDenoms: [...US_DENOMS] });
          return;
        }
        set({ chipPreset: 'jp', chipDenoms: [...JP_DENOMS] });
      },
      setSound: (sound) => set({ sound }),
      setVibe: (vibe) => set({ vibe }),
      setRevealSpeed: (revealSpeed) => set({ revealSpeed }),
      setAutoNext: (autoNext) => set({ autoNext }),
    }),
    {
      name: SETTINGS_KEY,
      version: 1,
      storage: {
        getItem: () => {
          const decoded = decodeSettings(localStorage.getItem(SETTINGS_KEY));
          applyDecodeNotice(decoded.notice, decoded.error);
          if (decoded.notice) {
            writeSettingsToLocalStorage(decoded.value);
          }
          return { state: decoded.value, version: 1 };
        },
        setItem: (_name, value) => {
          writeSettingsToLocalStorage(value.state);
        },
        removeItem: () => {
          localStorage.removeItem(SETTINGS_KEY);
        },
      },
      partialize: (state) => ({
        schemaVersion: state.schemaVersion,
        ratePreset: state.ratePreset,
        sb: state.sb,
        bb: state.bb,
        unit: state.unit,
        anteType: state.anteType,
        ante: state.ante,
        straddle: state.straddle,
        levels: state.levels,
        questionCount: state.questionCount,
        answerType: 'raiseTo' as const,
        timeLimitSec: state.timeLimitSec,
        chipPreset:
          state.chipPreset === 'us' ? ('us' as const) : ('jp' as const),
        chipDenoms: state.chipDenoms,
        sound: state.sound,
        vibe: state.vibe,
        revealSpeed: state.revealSpeed,
        autoNext: state.autoNext,
      }),
    },
  ),
);
