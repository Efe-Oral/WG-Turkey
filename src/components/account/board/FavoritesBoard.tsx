"use client";

import {
  closestCorners,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useDroppable,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import clsx from "clsx";
import { Check, GripVertical, Pencil, Plus, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent, type KeyboardEventHandler } from "react";
import { Button } from "@/components/ui/Button";
import {
  createColumn,
  deleteColumn,
  moveCards,
  removeFavorite,
  renameColumn,
} from "@/lib/board/actions";
import type { BoardCard as Card, BoardColumn } from "@/lib/board/queries";
import { BoardCard } from "./BoardCard";

/** The fixed first column: new favorites land here. */
const INBOX = "inbox";
const MAX_COLUMNS = 10;

type Lanes = Record<string, Card[]>;

function toLanes(columns: BoardColumn[], cards: Card[]): Lanes {
  const lanes: Lanes = { [INBOX]: [] };
  for (const column of columns) lanes[column.id] = [];
  for (const card of cards) {
    const key = card.columnId && lanes[card.columnId] ? card.columnId : INBOX;
    lanes[key]!.push(card);
  }
  for (const key of Object.keys(lanes)) {
    lanes[key]!.sort((a, b) => a.position - b.position);
  }
  return lanes;
}

type FavoritesBoardProps = {
  columns: BoardColumn[];
  cards: Card[];
};

export function FavoritesBoard({ columns: initialColumns, cards }: FavoritesBoardProps) {
  const t = useTranslations("board");
  const router = useRouter();
  const [columns, setColumns] = useState(initialColumns);
  const [lanes, setLanes] = useState(() => toLanes(initialColumns, cards));
  const [activeId, setActiveId] = useState<UniqueIdentifier | null>(null);
  const [error, setError] = useState<string>();
  const [, startTransition] = useTransition();

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const laneOf = (id: UniqueIdentifier): string | undefined =>
    id in lanes ? String(id) : Object.keys(lanes).find((key) => lanes[key]!.some((card) => card.listingId === id));

  const nameOf = (lane: string) =>
    lane === INBOX ? t("inbox") : (columns.find((column) => column.id === lane)?.name ?? "");

  const titleOf = (id: UniqueIdentifier) =>
    Object.values(lanes).flat().find((card) => card.listingId === id)?.title ?? "";

  const save = (lane: string, order: Card[]) => {
    if (order.length === 0) return;
    startTransition(async () => {
      const result = await moveCards({
        columnId: lane === INBOX ? null : lane,
        order: order.map((card) => card.listingId),
      });
      if (!result.ok) setError(t("moveFailed"));
    });
  };

  const onDragStart = ({ active }: DragStartEvent) => {
    setActiveId(active.id);
    setError(undefined);
  };

  // Moving across columns happens while dragging, so the card follows the pointer.
  const onDragOver = ({ active, over }: DragOverEvent) => {
    if (!over) return;
    const from = laneOf(active.id);
    const to = laneOf(over.id);
    if (!from || !to || from === to) return;

    setLanes((current) => {
      const moving = current[from]!.find((card) => card.listingId === active.id);
      if (!moving) return current;
      const target = current[to]!;
      const overIndex = target.findIndex((card) => card.listingId === over.id);
      const index = overIndex >= 0 ? overIndex : target.length;
      return {
        ...current,
        [from]: current[from]!.filter((card) => card.listingId !== active.id),
        [to]: [...target.slice(0, index), moving, ...target.slice(index)],
      };
    });
  };

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    setActiveId(null);
    const lane = laneOf(active.id);
    if (!over || !lane) return;

    const list = lanes[lane]!;
    const oldIndex = list.findIndex((card) => card.listingId === active.id);
    const newIndex = list.findIndex((card) => card.listingId === over.id);
    const order = newIndex >= 0 && newIndex !== oldIndex ? arrayMove(list, oldIndex, newIndex) : list;

    setLanes((current) => ({ ...current, [lane]: order }));
    save(lane, order);
  };

  const announcements: Announcements = {
    onDragStart: ({ active }) => t("announceStart", { title: titleOf(active.id) }),
    onDragOver: ({ active, over }) =>
      over ? t("announceOver", { title: titleOf(active.id), column: nameOf(laneOf(over.id) ?? INBOX) }) : undefined,
    onDragEnd: ({ active, over }) =>
      over ? t("announceEnd", { title: titleOf(active.id), column: nameOf(laneOf(over.id) ?? INBOX) }) : t("announceCancel"),
    onDragCancel: () => t("announceCancel"),
  };

  const addColumn = (name: string) =>
    startTransition(async () => {
      const result = await createColumn(name);
      if (result.ok) {
        setColumns((current) => [...current, { id: result.id, name: name.trim() }]);
        setLanes((current) => ({ ...current, [result.id]: [] }));
        setError(undefined);
      } else {
        setError(result.error === "limit" ? t("columnLimit", { max: MAX_COLUMNS }) : t("columnFailed"));
      }
    });

  const dropColumn = (id: string) =>
    startTransition(async () => {
      const result = await deleteColumn(id);
      if (!result.ok) return setError(t("columnFailed"));
      setColumns((current) => current.filter((column) => column.id !== id));
      setLanes((current) => {
        const { [id]: moved = [], ...rest } = current;
        return { ...rest, [INBOX]: [...rest[INBOX]!, ...moved] };
      });
    });

  const unfavorite = (listingId: string) =>
    startTransition(async () => {
      const result = await removeFavorite(listingId);
      if (!result.ok) return setError(t("removeFailed"));
      setLanes((current) =>
        Object.fromEntries(
          Object.entries(current).map(([key, list]) => [key, list.filter((card) => card.listingId !== listingId)]),
        ),
      );
      router.refresh();
    });

  const active = activeId ? Object.values(lanes).flat().find((card) => card.listingId === activeId) : undefined;
  const lanesInOrder = [INBOX, ...columns.map((column) => column.id)];

  return (
    <div className="flex flex-col gap-3">
      <p className="text-meta text-black/60">{t("hint")}</p>
      {error ? (
        <p role="alert" className="text-meta text-error">
          {error}
        </p>
      ) : null}

      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={onDragStart}
        onDragOver={onDragOver}
        onDragEnd={onDragEnd}
        onDragCancel={() => setActiveId(null)}
        accessibility={{
          announcements,
          screenReaderInstructions: { draggable: t("dragInstructions") },
        }}
      >
        <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-3 md:mx-0 md:px-0">
          {lanesInOrder.map((lane) => (
            <Lane
              key={lane}
              id={lane}
              name={nameOf(lane)}
              cards={lanes[lane] ?? []}
              fixed={lane === INBOX}
              onRename={(name) =>
                startTransition(async () => {
                  const result = await renameColumn(lane, name);
                  if (!result.ok) return setError(t("columnFailed"));
                  setColumns((current) =>
                    current.map((column) => (column.id === lane ? { ...column, name: name.trim() } : column)),
                  );
                })
              }
              onDelete={() => dropColumn(lane)}
              onRemove={unfavorite}
            />
          ))}
          {columns.length < MAX_COLUMNS ? (
            <NewColumn existing={columns.map((column) => column.name)} onAdd={addColumn} />
          ) : null}
        </div>

        <DragOverlay>
          {active ? <BoardCard card={active} dragging /> : null}
        </DragOverlay>
      </DndContext>
    </div>
  );
}

type LaneProps = {
  id: string;
  name: string;
  cards: Card[];
  fixed: boolean;
  onRename: (name: string) => void;
  onDelete: () => void;
  onRemove: (listingId: string) => void;
};

function Lane({ id, name, cards, fixed, onRename, onDelete, onRemove }: LaneProps) {
  const t = useTranslations("board");
  const { setNodeRef, isOver } = useDroppable({ id });
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(name);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (draft.trim() && draft.trim() !== name) onRename(draft);
    setEditing(false);
  };

  return (
    <section
      aria-label={name}
      className={clsx(
        "flex w-72 shrink-0 snap-start flex-col gap-2 rounded-card bg-black/4 p-2",
        isOver && "ring-2 ring-cyan",
      )}
    >
      <header className="flex min-h-9 items-center gap-1 px-1">
        {editing ? (
          <form onSubmit={submit} className="flex flex-1 items-center gap-1">
            <input
              autoFocus
              aria-label={t("columnName")}
              value={draft}
              maxLength={40}
              onChange={(event) => setDraft(event.target.value)}
              onBlur={submit}
              className="h-8 min-w-0 flex-1 rounded-input border border-black/20 bg-white px-2 text-body"
            />
            <button type="submit" aria-label={t("saveName")} className="rounded-pill p-1 hover:bg-black/8">
              <Check aria-hidden="true" size={16} />
            </button>
          </form>
        ) : (
          <>
            <h2 className="min-w-0 flex-1 truncate font-semibold">
              {name} <span className="font-normal text-black/60 tabular-nums">({cards.length})</span>
            </h2>
            {fixed ? null : (
              <>
                <button
                  type="button"
                  aria-label={t("rename", { column: name })}
                  onClick={() => {
                    setDraft(name);
                    setEditing(true);
                  }}
                  className="rounded-pill p-1.5 hover:bg-black/8"
                >
                  <Pencil aria-hidden="true" size={15} />
                </button>
                <button
                  type="button"
                  aria-label={t("deleteColumn", { column: name })}
                  onClick={onDelete}
                  className="rounded-pill p-1.5 hover:bg-black/8"
                >
                  <Trash2 aria-hidden="true" size={15} />
                </button>
              </>
            )}
          </>
        )}
      </header>

      <SortableContext id={id} items={cards.map((card) => card.listingId)} strategy={verticalListSortingStrategy}>
        <ul ref={setNodeRef} className="flex min-h-24 flex-col gap-2">
          {cards.map((card) => (
            <SortableCard key={card.listingId} card={card} onRemove={() => onRemove(card.listingId)} />
          ))}
          {cards.length === 0 ? (
            <li className="rounded-card border border-dashed border-black/20 px-3 py-6 text-center text-meta text-black/60">
              {fixed ? t("inboxEmpty") : t("dropHere")}
            </li>
          ) : null}
        </ul>
      </SortableContext>
    </section>
  );
}

function SortableCard({ card, onRemove }: { card: Card; onRemove: () => void }) {
  const t = useTranslations("board");
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: card.listingId });
  // The whole card drags with a pointer or finger; the keyboard uses the handle,
  // so the card itself stays a plain list item holding normal links.
  const { onKeyDown, ...pointerListeners } = listeners ?? {};

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={clsx("relative touch-manipulation", isDragging && "opacity-40")}
      {...pointerListeners}
    >
      <BoardCard card={card} onRemove={onRemove} />
      <button
        ref={setActivatorNodeRef}
        type="button"
        {...attributes}
        onKeyDown={onKeyDown as KeyboardEventHandler<HTMLButtonElement> | undefined}
        aria-label={t("move", { title: card.title })}
        className="absolute top-2 right-10 cursor-grab rounded-pill bg-white/90 p-1 shadow-card hover:bg-white"
      >
        <GripVertical aria-hidden="true" size={15} />
      </button>
    </li>
  );
}

function NewColumn({ existing, onAdd }: { existing: string[]; onAdd: (name: string) => void }) {
  const t = useTranslations("board");
  const [name, setName] = useState("");
  const suggestions = [t("suggestLiked"), t("suggestMessaged"), t("suggestViewing"), t("suggestNo")].filter(
    (suggestion) => !existing.some((column) => column.toLocaleLowerCase("tr") === suggestion.toLocaleLowerCase("tr")),
  );

  return (
    <section
      aria-label={t("newColumn")}
      className="flex w-72 shrink-0 snap-start flex-col gap-3 rounded-card border border-dashed border-black/20 p-3"
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!name.trim()) return;
          onAdd(name);
          setName("");
        }}
        className="flex items-center gap-2"
      >
        <input
          aria-label={t("columnName")}
          placeholder={t("newColumnPlaceholder")}
          value={name}
          maxLength={40}
          onChange={(event) => setName(event.target.value)}
          className="h-10 min-w-0 flex-1 rounded-pill border border-black/20 bg-white px-4 text-body"
        />
        <Button type="submit" compact aria-label={t("addColumn")} className="w-10 px-0!">
          <Plus aria-hidden="true" size={18} />
        </Button>
      </form>
      {suggestions.length > 0 ? (
        <div className="flex flex-col gap-2">
          <p className="text-meta text-black/60">{t("suggestions")}</p>
          <ul className="flex flex-wrap gap-2">
            {suggestions.map((suggestion) => (
              <li key={suggestion}>
                <button
                  type="button"
                  onClick={() => onAdd(suggestion)}
                  className="inline-flex min-h-8 items-center gap-1 rounded-pill bg-white px-3 text-meta shadow-card hover:bg-black/4"
                >
                  <Plus aria-hidden="true" size={14} />
                  {suggestion}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
