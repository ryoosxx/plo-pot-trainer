import { formatChips } from '../../lib/format';
import { seatDisplayName } from '../../lib/seats';
import { strings } from '../../lib/strings';
import type { Chips, Seat, SeatId, Street } from '../../domain/types';

/** SB から時計回り。ディーラーはテーブル下側。 */
const CLOCKWISE_FROM_SB: readonly SeatId[] = [
  'SB',
  'BB',
  'STR',
  'UTG',
  'UTG1',
  'MP',
  'LJ',
  'HJ',
  'CO',
  'BTN',
];

const WIDTH = 360;
const HEIGHT = 226;
const CX = WIDTH / 2;
const CY = 112;
const SEAT_RX = 152;
const SEAT_RY = 96;
/** 席の位置を 1 としたときの、ベットとボタンの置き場所。 */
const BET_AT = 0.6;
const BUTTON_AT = 0.8;
const PILL_W = 48;
const PILL_H = 24;

export interface PokerTableProps {
  street: Street;
  seats: readonly Seat[];
  contributions: Partial<Record<SeatId, Chips>>;
  potBefore: Chips;
  /** 「ポット」と言った席。出題中だけ渡す。 */
  askingSeat: SeatId | null;
  /** 直前に行動した席。 */
  lastActor: SeatId | null;
}

function sortDealerView(seats: readonly Seat[]): Seat[] {
  return [...seats].sort(
    (a, b) => CLOCKWISE_FROM_SB.indexOf(a.id) - CLOCKWISE_FROM_SB.indexOf(b.id),
  );
}

/** 下側にディーラーの隙間を残し、SB を左下から時計回りに置く。 */
function angleDeg(index: number, count: number): number {
  const start = 130;
  const sweep = 280;
  return count <= 1 ? start : start + (sweep * index) / (count - 1);
}

function pointAt(deg: number, scale: number): { x: number; y: number } {
  const rad = (deg * Math.PI) / 180;
  return {
    x: CX + SEAT_RX * scale * Math.cos(rad),
    y: CY + SEAT_RY * scale * Math.sin(rad),
  };
}

function Label({
  x,
  y,
  size,
  children,
  className,
  testId,
}: {
  x: number;
  y: number;
  size: number;
  children: string;
  className: string;
  testId?: string;
}) {
  return (
    <text
      data-testid={testId}
      x={x}
      y={y}
      dy="0.35em"
      textAnchor="middle"
      fontSize={size}
      fontWeight="700"
      className={className}
    >
      {children}
    </text>
  );
}

export function PokerTable({
  street,
  seats,
  contributions,
  potBefore,
  askingSeat,
  lastActor,
}: PokerTableProps) {
  const ordered = sortDealerView(seats);
  const seatIds = ordered.map((seat) => seat.id);
  const potLabel =
    street === 'preflop' ? strings.quiz.ante : strings.quiz.centerPot;
  return (
    <svg
      data-testid="poker-table"
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      className="h-full w-full"
      role="img"
      aria-label={strings.quiz.table}
    >
      <ellipse
        cx={CX}
        cy={CY}
        rx={SEAT_RX}
        ry={SEAT_RY - 4}
        className="fill-felt"
      />
      <ellipse
        cx={CX}
        cy={CY}
        rx={SEAT_RX - 7}
        ry={SEAT_RY - 11}
        className="fill-none stroke-white/20"
      />
      <Label
        x={CX}
        y={potBefore > 0 ? CY - 11 : CY}
        size={10}
        className="fill-white/80"
      >
        {potBefore > 0
          ? `${strings.streets[street]}・${potLabel}`
          : strings.streets[street]}
      </Label>
      {potBefore > 0 ? (
        <Label
          x={CX}
          y={CY + 7}
          size={18}
          className="fill-white"
          testId="table-center-pot"
        >
          {formatChips(potBefore)}
        </Label>
      ) : null}

      {ordered.map((seat, index) => {
        const deg = angleDeg(index, ordered.length);
        const pos = pointAt(deg, 1);
        const bet = pointAt(deg, BET_AT);
        const amount = contributions[seat.id] ?? 0;
        const amountText = formatChips(amount);
        const betWidth = 14 + amountText.length * 8;
        const asking = seat.id === askingSeat;
        const acted = !asking && seat.id === lastActor;
        const button = pointAt(deg + (index === 0 ? -1 : 1) * 17, BUTTON_AT);
        return (
          <g
            key={seat.id}
            data-testid={`table-seat-${seat.id}`}
            data-asking={asking ? 'true' : 'false'}
            data-folded={seat.folded ? 'true' : 'false'}
          >
            <g opacity={seat.folded ? 0.45 : 1}>
              <rect
                x={pos.x - PILL_W / 2}
                y={pos.y - PILL_H / 2}
                width={PILL_W}
                height={PILL_H}
                rx={PILL_H / 2}
                strokeWidth={asking || acted ? 2 : 1}
                className={
                  asking
                    ? 'fill-acting stroke-ink'
                    : acted
                      ? 'fill-ink stroke-ink'
                      : seat.folded
                        ? 'fill-surface stroke-stroke'
                        : 'fill-white stroke-muted'
                }
              />
              <Label
                x={pos.x}
                y={pos.y}
                size={12}
                className={
                  acted ? 'fill-white' : seat.folded ? 'fill-muted' : 'fill-ink'
                }
              >
                {seatDisplayName(seat.id, seatIds)}
              </Label>
            </g>
            {seat.isButton ? (
              <g data-testid="dealer-button">
                <circle
                  cx={button.x}
                  cy={button.y}
                  r="8"
                  className="fill-white stroke-ink"
                />
                <Label x={button.x} y={button.y} size={10} className="fill-ink">
                  {strings.quiz.dealerButton}
                </Label>
              </g>
            ) : null}
            {amount > 0 ? (
              <g>
                <rect
                  x={bet.x - betWidth / 2}
                  y={bet.y - 10}
                  width={betWidth}
                  height={20}
                  rx={10}
                  className="fill-white"
                />
                <Label
                  x={bet.x}
                  y={bet.y}
                  size={14}
                  className="fill-ink"
                  testId={`table-amount-${seat.id}`}
                >
                  {amountText}
                </Label>
              </g>
            ) : null}
          </g>
        );
      })}
    </svg>
  );
}
