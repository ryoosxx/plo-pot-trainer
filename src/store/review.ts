import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { MAX_REVIEW_ITEMS, REVIEW_KEY, type ReviewItem } from './schema';
import { decodeReviewItems, writeReviewToLocalStorage } from './persist';
import { usePersistNoticeStore } from './notice';

interface ReviewState {
  /** 新しく間違えた順。 */
  items: ReviewItem[];
  add: (item: ReviewItem) => void;
  remove: (id: string) => void;
  clear: () => void;
}

export const useReviewStore = create<ReviewState>()(
  persist(
    (set, get) => ({
      items: [],
      add: (item) => {
        const others = get().items.filter((entry) => entry.id !== item.id);
        set({ items: [item, ...others].slice(0, MAX_REVIEW_ITEMS) });
      },
      remove: (id) =>
        set({ items: get().items.filter((entry) => entry.id !== id) }),
      clear: () => set({ items: [] }),
    }),
    {
      name: REVIEW_KEY,
      version: 1,
      storage: {
        getItem: () => {
          const decoded = decodeReviewItems(localStorage.getItem(REVIEW_KEY));
          if (decoded.notice) {
            usePersistNoticeStore
              .getState()
              .notify(decoded.notice, decoded.error);
          }
          return { state: { items: decoded.value }, version: 1 };
        },
        setItem: (_name, value) => writeReviewToLocalStorage(value.state.items),
        removeItem: () => localStorage.removeItem(REVIEW_KEY),
      },
      partialize: (state) => ({ items: state.items }),
    },
  ),
);
