import { useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";

type Card = {
  id: string;
  color: string;
  height: number;
};

type ColumnId = "left" | "right";

type DragState =
  | {
      isDragging: true;
      cardId: string;
      fromColumn: ColumnId;
      pointerX: number;
      pointerY: number;
      offsetX: number;
      offsetY: number;
      originRect: DOMRect;
    }
  | { isDragging: false };

function randomPastel(): string {
  const hue = Math.floor(Math.random() * 360);
  return `hsl(${hue} 80% 85%)`;
}

function createInitialCards(): { left: Card[]; right: Card[] } {
  const makeCard = (i: number): Card => ({
    id: `card-${i}-${Math.random().toString(36).slice(2, 8)}`,
    color: randomPastel(),
    height: 60 + Math.floor(Math.random() * 50),
  });
  return {
    left: Array.from({ length: 4 }, (_, i) => makeCard(i + 1)),
    right: Array.from({ length: 4 }, (_, i) => makeCard(i + 5)),
  };
}

export default function App() {
  const [columns, setColumns] = useState(createInitialCards);
  const [drag, setDrag] = useState<DragState>({ isDragging: false });
  const [dropTarget, setDropTarget] = useState<{
    column: ColumnId;
    index: number;
    height: number;
    x: number;
    y: number;
  } | null>(null);
  const [renderedDropHeight, setRenderedDropHeight] = useState<number>(0);

  const leftRef = useRef<HTMLDivElement | null>(null);
  const rightRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const dragRef = useRef(drag);
  const dropRef = useRef(dropTarget);
  useEffect(() => {
    dragRef.current = drag;
  }, [drag]);
  useEffect(() => {
    dropRef.current = dropTarget;
  }, [dropTarget]);

  const CARD_GAP = 20;

  useEffect(() => {
    if (!drag.isDragging) return;
    const handleMove = (e: PointerEvent) => {
      document.documentElement.style.setProperty("--spot-x", `${e.clientX}px`);
      document.documentElement.style.setProperty("--spot-y", `${e.clientY}px`);

      setDrag((prev) =>
        prev.isDragging
          ? { ...prev, pointerX: e.clientX, pointerY: e.clientY }
          : prev
      );
    };
    const handleUp = () => {
      const currentDrag = dragRef.current;
      const active = dropRef.current;
      if (!currentDrag.isDragging) return;
      if (active) {
        flushSync(() => {
          setRenderedDropHeight(0);
          setColumns((cols) => {
            const from = currentDrag.fromColumn;
            const to: ColumnId = active.column;
            if (from === to) return cols;
            const movingCard = cols[from].find(
              (c: Card) => c.id === currentDrag.cardId
            );
            if (!movingCard) return cols;
            const next = { left: [...cols.left], right: [...cols.right] };
            next[from] = next[from].filter((c) => c.id !== currentDrag.cardId);
            const clampedIndex = Math.max(
              0,
              Math.min(active.index, next[to].length)
            );
            next[to].splice(clampedIndex, 0, movingCard);
            return next;
          });
          setDropTarget(null);
        });
      } else {
        flushSync(() => setDropTarget(null));
      }
      document.documentElement.style.removeProperty("--spot-x");
      document.documentElement.style.removeProperty("--spot-y");
      setDrag({ isDragging: false });
    };
    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", handleUp);
    return () => {
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", handleUp);
    };
  }, [drag.isDragging]);

  useEffect(() => {
    if (!drag.isDragging) return;
    const otherColumn: ColumnId = drag.fromColumn === "left" ? "right" : "left";
    const columnRef = otherColumn === "left" ? leftRef : rightRef;
    const container = columnRef.current;
    if (!container) return;

    const rect = container.getBoundingClientRect();
    const computed = window.getComputedStyle(container);
    const padLeft = parseFloat(computed.paddingLeft || "0");
    const padTop = parseFloat(computed.paddingTop || "0");

    const withinX = drag.pointerX >= rect.left && drag.pointerX <= rect.right;
    const withinY = drag.pointerY >= rect.top && drag.pointerY <= rect.bottom;
    if (!withinX || !withinY) {
      setDropTarget(null);
      return;
    }

    const cardsInOther = columns[otherColumn];
    const cardHeightOfDragging = drag.originRect.height;
    const pointerCenterY =
      drag.pointerY -
      drag.offsetY +
      cardHeightOfDragging / 2 -
      rect.top -
      padTop;

    let running = 0;
    let index = 0;
    for (let i = 0; i < cardsInOther.length; i++) {
      const h = cardsInOther[i].height;
      if (pointerCenterY < running + h / 2) {
        index = i;
        break;
      }
      running += h + CARD_GAP;
      index = i + 1;
    }

    setDropTarget({
      column: otherColumn,
      index,
      height: cardHeightOfDragging,
      x: rect.left + padLeft,
      y: rect.top + padTop + running,
    });
  }, [drag, columns]);

  useEffect(() => {
    if (!drag.isDragging) {
      setRenderedDropHeight(0);
      return;
    }
    const target = dropTarget?.height ?? 0;
    const next = renderedDropHeight + (target - renderedDropHeight) * 0.35;
    const id = requestAnimationFrame(() => setRenderedDropHeight(next));
    return () => cancelAnimationFrame(id);
  }, [drag.isDragging, dropTarget?.height, renderedDropHeight]);

  const onPointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    cardId: string,
    fromColumn: ColumnId
  ) => {
    const target = cardRefs.current.get(cardId);
    if (!target) return;
    const rect = target.getBoundingClientRect();
    const offsetX = e.clientX - rect.left;
    const offsetY = e.clientY - rect.top;
    target.setPointerCapture(e.pointerId);
    setDrag({
      isDragging: true,
      cardId,
      fromColumn,
      pointerX: e.clientX,
      pointerY: e.clientY,
      offsetX,
      offsetY,
      originRect: rect,
    });
  };

  const registerCardRef = (id: string) => (el: HTMLDivElement | null) => {
    if (el) cardRefs.current.set(id, el);
    else cardRefs.current.delete(id);
  };

  const draggingCard = useMemo(() => {
    if (!drag.isDragging) return null;
    const source = drag.fromColumn;
    return columns[source].find((c) => c.id === drag.cardId) ?? null;
  }, [drag, columns]);

  return (
    <div className="h-screen bg-slate-50 text-slate-900">
      <div className="mx-auto max-w-2xl p-6 h-full flex flex-col">
        <h1 className="mb-6 font-mono text-xl font-bold text-slate-600">
          Shuffle Board
        </h1>

        <div className="grid grid-cols-2 gap-6 flex-1 min-h-0">
          <div
            ref={leftRef}
            className="h-full overflow-auto rounded-xl p-5 border border-dashed border-slate-400"
          >
            <Column
              cards={columns.left}
              columnId="left"
              onPointerDown={onPointerDown}
              registerCardRef={registerCardRef}
              gap={CARD_GAP}
              draggingCardId={drag.isDragging ? drag.cardId : null}
              disableDrop
              insertionIndex={
                drag.isDragging && dropTarget?.column === "left"
                  ? dropTarget.index
                  : null
              }
              insertionHeight={
                drag.isDragging && dropTarget?.column === "left"
                  ? renderedDropHeight
                  : null
              }
            />
          </div>

          <div
            ref={rightRef}
            className="h-full overflow-auto rounded-xl p-5 border border-dashed border-slate-400"
          >
            <Column
              cards={columns.right}
              columnId="right"
              onPointerDown={onPointerDown}
              registerCardRef={registerCardRef}
              gap={CARD_GAP}
              draggingCardId={drag.isDragging ? drag.cardId : null}
              disableDrop
              insertionIndex={
                drag.isDragging && dropTarget?.column === "right"
                  ? dropTarget.index
                  : null
              }
              insertionHeight={
                drag.isDragging && dropTarget?.column === "right"
                  ? renderedDropHeight
                  : null
              }
            />
          </div>
        </div>
      </div>

      {drag.isDragging && <div className="spotlight-overlay" aria-hidden />}

      {drag.isDragging && dropTarget && (
        <div
          className="pointer-events-none fixed z-50"
          style={{
            left: 0,
            top: 0,
            transform: `translate(${dropTarget.x}px, ${dropTarget.y}px)`,
            width: drag.originRect.width,
          }}
        >
          <div
            className="animate-height rounded-md bg-sky-400/80"
            style={{ height: renderedDropHeight, opacity: 0.9 }}
          />
        </div>
      )}

      {drag.isDragging && draggingCard && (
        <div
          className="pointer-events-none fixed z-50 will-change-transform"
          style={{
            left: drag.pointerX - drag.offsetX,
            top: drag.pointerY - drag.offsetY,
            width: drag.originRect.width,
            opacity: 0.9,
          }}
        >
          <div
            className="rounded-md border-2 shadow-lg flex items-center justify-center"
            style={{
              height: draggingCard.height,
              background: draggingCard.color,
              borderColor: `color-mix(in oklch, ${draggingCard.color} 85%, black)`,
            }}
          >
          <span>{draggingCard.id.split('-')[1]}</span>
          </div>
        </div>
      )}
    </div>
  );
}

type ColumnProps = {
  cards: Card[];
  columnId: ColumnId;
  onPointerDown: (
    e: React.PointerEvent<HTMLDivElement>,
    cardId: string,
    fromColumn: ColumnId
  ) => void;
  registerCardRef: (id: string) => (el: HTMLDivElement | null) => void;
  gap: number;
  draggingCardId: string | null;
  disableDrop?: boolean;
  insertionIndex?: number | null;
  insertionHeight?: number | null;
};

function Column(props: ColumnProps) {
  const {
    cards,
    columnId,
    onPointerDown,
    registerCardRef,
    gap,
    draggingCardId,
  } = props;

  return (
    <div className="relative">
      {cards.map((card, idx) => {
        const isBeingDragged = draggingCardId === card.id;
        const shouldInsertHere =
          props.insertionIndex === idx && (props.insertionHeight ?? 0) > 0;
        return (
          <div key={`row-${card.id}`}>
            {shouldInsertHere && (
              <div
                key={`insert-${columnId}-${idx}`}
                className="rounded-md"
                style={{
                  height: props.insertionHeight ?? 0,
                  marginBottom: gap,
                }}
              />
            )}
            <div
              key={card.id}
              ref={registerCardRef(card.id)}
              className="select-none rounded-md shadow-sm border-2 flex items-center justify-center cursor-grab active:cursor-grabbing"
              style={{
                height: card.height,
                background: card.color,
                marginBottom: idx === cards.length - 1 ? 0 : gap,
                opacity: isBeingDragged ? 0 : 1,
                borderColor: `color-mix(in oklch, ${card.color} 85%, black)`,
              }}
              onPointerDown={(e) => onPointerDown(e, card.id, columnId)}
            >
              <span>{card.id.split('-')[1]}</span>
            </div>
            {idx === cards.length - 1 &&
              props.insertionIndex === cards.length &&
              (props.insertionHeight ?? 0) > 0 && (
                <div
                  key={`insert-${columnId}-end`}
                  className="rounded-md"
                  style={{ height: props.insertionHeight ?? 0 }}
                />
              )}
          </div>
        );
      })}
    </div>
  );
}
