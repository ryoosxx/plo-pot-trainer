import { Link, Outlet, useRouteError } from 'react-router-dom';
import { strings } from './lib/strings';
import { usePersistNoticeStore } from './store/notice';

function PersistBanner() {
  const message = usePersistNoticeStore((s) => s.message);
  const dismiss = usePersistNoticeStore((s) => s.dismiss);
  if (!message) return null;
  return (
    <div
      role="alert"
      className="flex shrink-0 items-center gap-2 bg-acting pl-4 text-xs"
    >
      <p className="flex-1">{message}</p>
      <button
        type="button"
        className="min-h-11 px-4 font-bold"
        onClick={dismiss}
      >
        {strings.persist.dismiss}
      </button>
    </div>
  );
}

export function AppShell() {
  return (
    <div className="flex h-dvh justify-center overflow-hidden bg-background text-ink">
      <div className="flex h-full w-full max-w-[480px] flex-col overflow-hidden">
        <PersistBanner />
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <Outlet />
        </div>
      </div>
    </div>
  );
}

export function ErrorScreen() {
  const error = useRouteError();
  return (
    <div className="mx-auto flex h-dvh max-w-[480px] flex-col justify-center gap-4 px-6">
      <h1 className="text-xl font-bold">{strings.error.title}</h1>
      <p className="text-sm leading-6">{strings.error.body}</p>
      <p className="break-words text-xs text-muted">
        {error instanceof Error ? error.message : String(error)}
      </p>
      <Link
        to="/"
        className="flex min-h-14 items-center justify-center rounded-md bg-ink font-bold text-background"
      >
        {strings.common.home}
      </Link>
    </div>
  );
}
