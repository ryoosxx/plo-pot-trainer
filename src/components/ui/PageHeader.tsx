import { Link } from 'react-router-dom';
import { strings } from '../../lib/strings';
import { Chevron } from './Chevron';

export function PageHeader({ title }: { title: string }) {
  return (
    <header className="grid shrink-0 grid-cols-[1fr_auto_1fr] items-center border-b border-stroke px-2 py-1">
      <Link
        to="/"
        className="inline-flex min-h-11 items-center gap-1.5 justify-self-start px-2 text-sm text-muted active:text-ink"
      >
        <Chevron className="rotate-180" />
        {strings.common.back}
      </Link>
      <h1 className="font-bold">{title}</h1>
    </header>
  );
}
