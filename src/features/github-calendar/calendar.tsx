"use client";

import { type CSSProperties, memo, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { buildCalendar, type Cell, moveFocus, rangeTotal } from "./model";
import { CalendarTooltip, TipText } from "./tooltip";
import type { CalendarSelection, CalendarUnit, ContributionCalendarProps } from "./types";
import { bayer4, cx, DEFAULT_UNIT, formatDate, formatDay, unitFor } from "./utils";

const LEVELS = [0, 1, 2, 3, 4];
const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6];
/** How much of `color` each level mixes in. Level 0 uses a faint neutral instead. */
const LEVEL_STRENGTH = [0, 28, 50, 74, 100];
const EMPTY_FILL = "color-mix(in srgb, var(--foreground) 6%, transparent)";
const DISABLED_FILL = "color-mix(in srgb, var(--foreground) 2%, transparent)";
const DISABLED_EDGE = "inset 0 0 0 1px color-mix(in srgb, var(--foreground) 7%, transparent)";
const GAP_PX = 2;
/** Below this square size the grid scrolls sideways instead of shrinking further. */
const MIN_SQUARE_PX = 12;
function fill(level: number, color: string) {
  return level === 0 ? EMPTY_FILL : `color-mix(in srgb, ${color} ${LEVEL_STRENGTH[level]}%, transparent)`;
}

/** When a square prints in or takes its color, in ms: a left-to-right sweep broken up by Bayer order. */
const waveDelay = (week: number, weekday: number) => Math.round(week * 8 + bayer4(week, weekday) * 180);

type DaySquareProps = {
  cell: Cell;
  color: string;
  unit: CalendarUnit;
  tabStop: boolean;
  selected: boolean;
  dimmed: boolean;
  tooltipId?: string;
};

// Moving the tooltip normally changes only two squares. Keep the other days' labels and styles.
const DaySquare = memo(function DaySquare({ cell, color, unit, tabStop, selected, dimmed, tooltipId }: DaySquareProps) {
  const place: CSSProperties = { gridColumn: cell.week + 1, gridRow: cell.weekday + 2 };
  const timing = { "data-week": cell.week, "data-weekday": cell.weekday, "data-square": "" };

  if (cell.state === "disabled") {
    // No data yet: drawn so the year reads whole, but inert and hidden from assistive tech.
    return (
      <span
        aria-hidden="true"
        data-disabled={cell.iso}
        {...timing}
        className="aspect-square w-full cursor-not-allowed rounded-[3px]"
        style={{ ...place, background: DISABLED_FILL, boxShadow: DISABLED_EDGE }}
      />
    );
  }

  return (
    <span role="gridcell" aria-colindex={cell.week + 1} className="relative" style={place}>
      <button
        type="button"
        data-index={cell.index}
        data-date={cell.iso}
        {...timing}
        tabIndex={tabStop ? 0 : -1}
        aria-label={`${cell.count} ${unitFor(unit, cell.count)} on ${formatDay.format(cell.date)}`}
        aria-pressed={selected}
        aria-describedby={tooltipId}
        className={cx(
          // Data that lands after the pop-in washes the colors in along the same diagonal wave.
          // Same feel as the site's other controls: up on the expo-out curve, a quick dip on press,
          // and a springy release.
          "block aspect-square w-full rounded-[3px] transition-[scale,opacity] duration-220 ease-[cubic-bezier(0.34,1.56,0.64,1)] outline-none",
          "motion-safe:pointer-fine:hover:duration-180 motion-safe:pointer-fine:hover:ease-[cubic-bezier(0.16,1,0.3,1)] motion-safe:active:duration-70!",
          "motion-safe:in-data-wash:[transition:scale_150ms_ease-out,opacity_150ms_ease-out,background-color_520ms_cubic-bezier(0.16,1,0.3,1)_var(--wave)]",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
          "hover:relative hover:z-10 motion-safe:pointer-fine:hover:scale-125 motion-safe:active:scale-110!",
          selected && "ring-2 ring-foreground ring-offset-1 ring-offset-background",
          dimmed && "opacity-25",
        )}
        style={{ backgroundColor: fill(cell.level, color), "--wave": `${waveDelay(cell.week, cell.weekday)}ms` } as CSSProperties}
      />
    </span>
  );
});

/** Selected cell indexes. `end` is the second day picked, which may come before `start`. */
type Selection = { start: number; end?: number } | null;

/**
 * A year-style activity grid for any per-day metric: weeks as columns, Monday to Sunday as
 * rows. Hover or focus a day for its count; pick two days for the total between them; hover
 * a legend shade to see only days at that level.
 */
export function ContributionCalendar({
  days,
  start,
  end,
  activeUntil,
  unit = DEFAULT_UNIT,
  color = "var(--primary)",
  showLegend = true,
  onSelectionChange,
  className,
}: ContributionCalendarProps) {
  const startTime = start.getTime();
  const endTime = end.getTime();
  const activeTime = activeUntil?.getTime();
  const model = useMemo(
    () =>
      buildCalendar({
        start: new Date(startTime),
        end: new Date(endTime),
        activeUntil: activeTime === undefined ? undefined : new Date(activeTime),
        days,
      }),
    [startTime, endTime, activeTime, days],
  );

  const [focusIndex, setFocusIndex] = useState<number | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [selection, setSelection] = useState<Selection>(null);
  const [legendPreview, setLegendPreview] = useState<number | null>(null);
  const [legendLock, setLegendLock] = useState<number | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const tooltipId = useId();
  const helpId = useId();

  const isActive = (index: number | null | undefined): index is number =>
    index != null && model.cells[index]?.state === "active";
  const tabStop = isActive(focusIndex) ? focusIndex : model.entry;
  const filterLevel = legendPreview ?? legendLock;

  // A picked day previews the range to the hovered day; a second pick locks the range.
  const spanEnd = selection?.end ?? (selection && hover !== selection.start ? hover : null);
  const span = selection && spanEnd !== null ? [Math.min(selection.start, spanEnd), Math.max(selection.start, spanEnd)] : null;
  // A locked range keeps the tooltip on its end; otherwise it follows the pointer or focus.
  const tip = selection?.end ?? hover ?? selection?.start ?? null;
  const tipCell = isActive(tip) ? model.cells[tip] : null;
  const range = span ? rangeTotal(model, span[0], span[1]) : null;

  const choose = (next: Selection) => {
    setSelection(next);
    if (!onSelectionChange) return;
    if (!next) return onSelectionChange(null);
    const result: CalendarSelection =
      next.end === undefined
        ? { start: model.cells[next.start].iso }
        : {
            start: model.cells[Math.min(next.start, next.end)].iso,
            end: model.cells[Math.max(next.start, next.end)].iso,
          };
    onSelectionChange(result);
  };

  const pick = (index: number) => {
    if (!selection || selection.end !== undefined) choose({ start: index });
    else if (selection.start === index) choose(null);
    else choose({ start: selection.start, end: index });
  };

  const cellIndex = (target: EventTarget | null) => {
    const element = target instanceof Element ? target.closest<HTMLElement>("[data-index]") : null;
    return element ? Number(element.dataset.index) : null;
  };

  const getAnchor = useCallback(
    () => (tip === null ? null : (gridRef.current?.querySelector<HTMLElement>(`[data-index="${tip}"]`) ?? null)),
    [tip],
  );

  // A press anywhere outside the calendar drops the selection and a locked legend filter.
  useEffect(() => {
    if (!selection && legendLock === null) return;
    const onPointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && rootRef.current?.contains(event.target)) return;
      setSelection(null);
      onSelectionChange?.(null);
      setLegendLock(null);
    };
    window.addEventListener("pointerdown", onPointerDown, true);
    return () => window.removeEventListener("pointerdown", onPointerDown, true);
  }, [selection, legendLock, onSelectionChange]);

  // Squares print in when a new range mounts: a sweep from left to right in which each square
  // steps 0 -> 50% -> 100% at its Bayer threshold, so the grid fills in the banner's ordered-dither
  // pattern. Held until the grid is on screen; data arriving later does not replay it.
  const revealedRef = useRef(false);
  useLayoutEffect(() => {
    const grid = gridRef.current;
    const reduceQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    revealedRef.current = false;
    if (!grid || reduceQuery.matches) {
      revealedRef.current = true;
      return;
    }
    // Keep the grid in the layout without allocating a paused animation for every day on load.
    grid.style.opacity = "0";
    const animations = new Set<Animation>();
    let observer: IntersectionObserver | null = null;
    const reveal = () => {
      revealedRef.current = true;
      observer?.disconnect();
      grid.style.opacity = "";
    };
    const play = () => {
      if (revealedRef.current) return;
      reveal();
      grid.querySelectorAll<HTMLElement>("[data-square]").forEach((square) => {
        const animation = square.animate([{ opacity: 0 }, { opacity: 0.5 }, { opacity: 1 }], {
          duration: 140,
          delay: 120 + waveDelay(Number(square.dataset.week), Number(square.dataset.weekday)),
          easing: "steps(3, jump-none)",
          fill: "backwards",
        });
        animations.add(animation);
        animation.onfinish = () => animations.delete(animation);
      });
    };
    // Keyboard focus can reach the grid before it scrolls far enough in: never leave a focused
    // square invisible. Turning on reduced motion mid-way shows everything at once.
    const showImmediately = () => {
      reveal();
      animations.forEach((animation) => animation.cancel());
      animations.clear();
    };
    const onReduce = () => {
      if (reduceQuery.matches) showImmediately();
    };
    grid.addEventListener("focusin", showImmediately);
    reduceQuery.addEventListener("change", onReduce);
    if (typeof IntersectionObserver === "undefined") play();
    else {
      observer = new IntersectionObserver((entries) => entries.some((entry) => entry.isIntersecting) && play(), { threshold: 0.35 });
      // Watch the scroller: on phones the grid is wider than the screen and never shows 35% of itself.
      observer.observe(scrollerRef.current ?? grid);
    }
    return () => {
      grid.removeEventListener("focusin", showImmediately);
      reduceQuery.removeEventListener("change", onReduce);
      showImmediately();
    };
  }, [startTime, endTime]);

  // Marks the grid while fresh data washes in, so only that color change animates, not a theme switch.
  const hadDays = useRef(days.length > 0);
  useLayoutEffect(() => {
    const grid = gridRef.current;
    if (!grid || hadDays.current || days.length === 0) return;
    hadDays.current = true;
    // Data that lands before the grid prints in is simply printed in its colors; no wash needed.
    if (!revealedRef.current) return;
    grid.dataset.wash = "";
    const timer = window.setTimeout(() => delete grid.dataset.wash, 1600);
    return () => window.clearTimeout(timer);
  }, [days]);

  // When the grid is wider than its container, open it scrolled to the entry day (usually today).
  useLayoutEffect(() => {
    const scroller = scrollerRef.current;
    const grid = gridRef.current;
    if (!scroller || !grid) return;
    const reveal = () => {
      if (scroller.scrollWidth <= scroller.clientWidth) return;
      const square = grid.querySelector<HTMLElement>(`[data-index="${model.entry}"]`);
      if (!square) return;
      const right = square.getBoundingClientRect().right - grid.getBoundingClientRect().left;
      scroller.scrollLeft = right - scroller.clientWidth + 16;
    };
    reveal();
    const observer = new ResizeObserver(reveal);
    observer.observe(scroller);
    return () => observer.disconnect();
  }, [model.entry]);

  const hotMonth = tipCell?.date.getUTCMonth() ?? null;

  const renderCell = (cell: Cell) => {
    if (cell.state === "outside") return null;
    const selected = selection !== null && (cell.index === selection.start || cell.index === selection.end);
    const dimmed =
      (filterLevel !== null && cell.level !== filterLevel) ||
      (span !== null && (cell.index < span[0] || cell.index > span[1]));
    return (
      <DaySquare
        key={cell.iso}
        cell={cell}
        color={color}
        unit={unit}
        selected={selected}
        dimmed={dimmed}
        tabStop={cell.index === tabStop}
        tooltipId={tipCell?.index === cell.index ? tooltipId : undefined}
      />
    );
  };

  return (
    <div ref={rootRef} className={cx("w-full", className)}>
      <span id={helpId} className="sr-only">
        Arrow keys move by day and week. Home and End move along the row, or with Control to the first
        and latest day. Enter selects a day; selecting a second day totals the range. Escape clears.
      </span>
      <div
        ref={scrollerRef}
        className="w-full overflow-x-auto overflow-y-hidden [scrollbar-width:none] max-sm:mask-l-from-95% [&::-webkit-scrollbar]:hidden"
      >
        <div
          ref={gridRef}
          role="grid"
          aria-label={`${unitFor(unit, 2)} calendar`}
          aria-rowcount={7}
          aria-colcount={model.weeks}
          aria-describedby={helpId}
          className="grid w-full min-w-(--calendar-min-width) sm:min-w-0"
          style={
            {
              gridTemplateColumns: `repeat(${model.weeks}, minmax(0, 1fr))`,
              gap: GAP_PX,
              "--calendar-min-width": `${model.weeks * (MIN_SQUARE_PX + GAP_PX)}px`,
            } as CSSProperties
          }
          onPointerOver={(event) => {
            const index = cellIndex(event.target);
            if (index !== null) setHover(index);
            else if (event.target instanceof Element && event.target.closest("[data-disabled]")) setHover(null);
          }}
          onPointerLeave={() => setHover(null)}
          onFocus={(event) => {
            const index = cellIndex(event.target);
            if (index === null) return;
            setFocusIndex(index);
            setHover(index);
          }}
          onBlur={(event) => {
            if (!(event.relatedTarget instanceof Node && gridRef.current?.contains(event.relatedTarget))) setHover(null);
          }}
          onClick={(event) => {
            const index = cellIndex(event.target);
            if (index !== null) pick(index);
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              if (selection) choose(null);
              setHover(null);
              return;
            }
            const from = cellIndex(event.target);
            const next = from === null ? null : moveFocus(model, from, event.key, event.ctrlKey || event.metaKey);
            if (next === null) return;
            event.preventDefault();
            gridRef.current?.querySelector<HTMLElement>(`[data-index="${next}"]`)?.focus();
          }}
        >
          {model.months.map(({ week, month, label }) => (
            <span
              key={week}
              aria-hidden="true"
              className={cx(
                "type-label whitespace-nowrap pb-1.5 leading-none transition-colors duration-200",
                hotMonth === month ? "text-foreground" : "text-muted-foreground",
              )}
              style={{ gridColumn: week + 1, gridRow: 1 }}
            >
              {label}
            </span>
          ))}
          {WEEKDAYS.map((weekday) => (
            <div key={weekday} role="row" aria-rowindex={weekday + 1} className="contents">
              {Array.from({ length: model.weeks }, (_, week) => renderCell(model.cells[week * 7 + weekday]))}
            </div>
          ))}
        </div>
      </div>

      {showLegend && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 type-label text-muted-foreground">
          <span>
            {model.firstActive === -1
              ? " "
              : `${formatDate.format(model.cells[model.firstActive].date)} – ${formatDate.format(model.lastActiveDate)}`}
          </span>
          <span className="flex items-center gap-1" onPointerLeave={() => setLegendPreview(null)}>
            <span className="mr-0.5">less</span>
            {LEVELS.map((level) => (
              <button
                key={level}
                type="button"
                aria-label={`Show only level ${level} days`}
                aria-pressed={legendLock === level}
                data-active={filterLevel === level ? "" : undefined}
                onPointerEnter={(event) => {
                  if (event.pointerType === "mouse") setLegendPreview(level);
                }}
                onFocus={() => setLegendPreview(level)}
                onBlur={() => setLegendPreview(null)}
                onClick={() => setLegendLock((current) => (current === level ? null : level))}
                className="size-3 rounded-[3px] outline-none transition-[scale] duration-150 motion-safe:active:scale-90! focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-safe:data-active:scale-125"
                style={{ background: fill(level, color) }}
              />
            ))}
            <span className="ml-0.5">more</span>
          </span>
        </div>
      )}

      <CalendarTooltip id={tooltipId} open={tipCell !== null} anchorKey={tip} getAnchor={getAnchor}>
        {range && range.days > 1 ? (
          <>
            <TipText className="font-mono tabular-nums">{`${range.total} ${unitFor(unit, range.total)}`}</TipText>
            <TipText className="text-muted-foreground">
              {`${formatDate.format(model.cells[span![0]].date)} – ${formatDate.format(model.cells[span![1]].date)}`}
            </TipText>
            <TipText className="text-muted-foreground">{`${range.days} days`}</TipText>
          </>
        ) : tipCell ? (
          <>
            <TipText className="font-mono tabular-nums">{`${tipCell.count} ${unitFor(unit, tipCell.count)}`}</TipText>
            <TipText className="text-muted-foreground">{formatDay.format(tipCell.date)}</TipText>
          </>
        ) : null}
      </CalendarTooltip>
    </div>
  );
}
