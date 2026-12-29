import { act, render } from '@testing-library/react';
import {
  MemoryRouter,
  useNavigate,
  useRoutes,
  type NavigateFunction,
} from 'react-router-dom';
import { appRoutes } from '../appRoutes';

/**
 * 実際のルート定義でアプリを開く。
 * データルーターは画面遷移で Request を作り、jsdom の AbortSignal と衝突するので使わない。
 */
export function renderApp(path: string): { goTo: (to: string) => void } {
  let navigate: NavigateFunction | null = null;
  function Routed() {
    navigate = useNavigate();
    return useRoutes(appRoutes);
  }
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routed />
    </MemoryRouter>,
  );
  return { goTo: (to) => act(() => void navigate?.(to)) };
}
