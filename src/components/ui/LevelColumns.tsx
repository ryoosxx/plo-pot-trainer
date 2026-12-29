import type { Level } from '../../domain/types';
import { formatPercent, percentOf } from '../../lib/format';
import { strings } from '../../lib/strings';

export interface LevelColumn {
  level: Level;
  /** まだ解いていなければ null。 */
  accuracy: number | null;
}

/** レベル別の正答率。一番低いレベルだけ色を変える。高さは親に合わせる。 */
export function LevelColumns({
  levels,
  weakest,
}: {
  levels: readonly LevelColumn[];
  weakest: Level | null;
}) {
  const empty = levels.every((row) => row.accuracy === null);
  return (
    <figure
      className="flex h-full min-h-0 flex-col"
      data-testid="level-columns"
    >
      <figcaption className="text-xs leading-5 text-muted">
        {strings.charts.levels}
      </figcaption>
      {empty ? (
        <p className="flex flex-1 items-center rounded-md bg-surface px-3 text-xs leading-5 text-muted">
          {strings.charts.levelsEmpty}
        </p>
      ) : (
        <ol className="grid min-h-0 flex-1 grid-cols-6">
          {levels.map((row) => {
            const weak = row.level === weakest;
            const percent =
              row.accuracy === null ? null : percentOf(row.accuracy);
            const text = `${strings.common.level}${row.level} ${strings.levels[row.level]} ${
              row.accuracy === null ? '—' : formatPercent(row.accuracy)
            }`;
            return (
              <li
                key={row.level}
                aria-label={text}
                title={text}
                className="flex min-h-0 flex-col items-center text-[10px] leading-4 tabular-nums"
              >
                <div className="flex min-h-0 w-full flex-1 flex-col items-center justify-end border-b border-stroke">
                  {percent === null ? null : (
                    <>
                      <span className={weak ? 'font-bold' : 'text-muted'}>
                        {percent}
                      </span>
                      <span
                        className={`w-3.5 rounded-t ${weak ? 'bg-incorrect' : 'bg-felt'}`}
                        style={{
                          height: `calc((100% - 1rem) * ${percent / 100})`,
                          minHeight: 2,
                        }}
                      />
                    </>
                  )}
                </div>
                <span className={weak ? 'font-bold' : 'text-muted'}>
                  {row.level}
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </figure>
  );
}
