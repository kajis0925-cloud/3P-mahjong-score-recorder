import { useCallback, useEffect, useRef, useState } from 'react';
import { StickCounts, StickValue, ZoneId } from '../types/game';
import { emptySticks, isBundleEmpty } from '../lib/tenbou';

export interface SelectedStickMap {
  zone: ZoneId | null;
  // Keys are `${value}:${index}`
  keys: Record<string, true>;
}

export interface DragState {
  active: boolean;
  sourceZone: ZoneId;
  bundle: StickCounts;
  x: number;
  y: number;
  hoverZone: ZoneId | null;
}

interface PendingPointer {
  pointerId: number;
  startX: number;
  startY: number;
  sourceZone: ZoneId;
  stickValue?: StickValue;
  stickIndex?: number;
  poolAllBundle?: StickCounts;
}

interface UseTenbouDragOptions {
  disabled: boolean;
  onDrop: (from: ZoneId, to: ZoneId, bundle: StickCounts) => void;
}

const DRAG_THRESHOLD_PX = 8;

export function makeStickKey(value: StickValue, index: number): string {
  return `${value}:${index}`;
}

export function selectionToBundle(selection: SelectedStickMap): StickCounts {
  const bundle = emptySticks();
  for (const key of Object.keys(selection.keys)) {
    const [valStr] = key.split(':');
    const val = Number(valStr) as StickValue;
    if (val === 10000 || val === 5000 || val === 1000) {
      bundle[val] += 1;
    }
  }
  return bundle;
}

function findDropZoneAt(x: number, y: number, sourceZone: ZoneId): ZoneId | null {
  const elements = document.elementsFromPoint(x, y);
  for (const el of elements) {
    const zoneAttr = (el as HTMLElement).dataset?.dropZone as ZoneId | undefined;
    if (zoneAttr && zoneAttr !== sourceZone) {
      return zoneAttr;
    }
  }
  return null;
}

export function useTenbouDrag({ disabled, onDrop }: UseTenbouDragOptions) {
  const [selection, setSelection] = useState<SelectedStickMap>({
    zone: null,
    keys: {},
  });
  const [dragState, setDragState] = useState<DragState | null>(null);

  const pendingRef = useRef<PendingPointer | null>(null);
  const draggingRef = useRef<DragState | null>(null);
  const selectionRef = useRef(selection);
  selectionRef.current = selection;

  const clearSelection = useCallback(() => {
    setSelection({ zone: null, keys: {} });
  }, []);

  const toggleStickSelection = useCallback(
    (zone: ZoneId, value: StickValue, index: number) => {
      const key = makeStickKey(value, index);
      setSelection((prev) => {
        if (prev.zone !== zone) {
          return { zone, keys: { [key]: true } };
        }
        const nextKeys = { ...prev.keys };
        if (nextKeys[key]) {
          delete nextKeys[key];
        } else {
          nextKeys[key] = true;
        }
        const hasAny = Object.keys(nextKeys).length > 0;
        return { zone: hasAny ? zone : null, keys: nextKeys };
      });
    },
    []
  );

  useEffect(() => {
    if (disabled) {
      clearSelection();
      pendingRef.current = null;
      draggingRef.current = null;
      setDragState(null);
    }
  }, [disabled, clearSelection]);

  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      const pending = pendingRef.current;
      const activeDrag = draggingRef.current;

      if (activeDrag) {
        e.preventDefault();
        const hoverZone = findDropZoneAt(e.clientX, e.clientY, activeDrag.sourceZone);
        const nextDrag: DragState = {
          ...activeDrag,
          x: e.clientX,
          y: e.clientY,
          hoverZone,
        };
        draggingRef.current = nextDrag;
        setDragState(nextDrag);
        return;
      }

      if (!pending || e.pointerId !== pending.pointerId) return;

      const dx = e.clientX - pending.startX;
      const dy = e.clientY - pending.startY;
      if (Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return;

      let bundle: StickCounts;
      if (pending.poolAllBundle) {
        bundle = pending.poolAllBundle;
      } else if (pending.stickValue !== undefined && pending.stickIndex !== undefined) {
        const key = makeStickKey(pending.stickValue, pending.stickIndex);
        const curSel = selectionRef.current;
        if (curSel.zone === pending.sourceZone && curSel.keys[key]) {
          bundle = selectionToBundle(curSel);
        } else {
          bundle = emptySticks();
          bundle[pending.stickValue] = 1;
        }
      } else {
        return;
      }

      if (isBundleEmpty(bundle)) return;

      const hoverZone = findDropZoneAt(e.clientX, e.clientY, pending.sourceZone);
      const started: DragState = {
        active: true,
        sourceZone: pending.sourceZone,
        bundle,
        x: e.clientX,
        y: e.clientY,
        hoverZone,
      };
      pendingRef.current = null;
      draggingRef.current = started;
      setDragState(started);
    };

    const handlePointerUp = (e: PointerEvent) => {
      const activeDrag = draggingRef.current;
      if (activeDrag) {
        const targetZone = findDropZoneAt(e.clientX, e.clientY, activeDrag.sourceZone);
        if (targetZone && targetZone !== activeDrag.sourceZone) {
          onDrop(activeDrag.sourceZone, targetZone, activeDrag.bundle);
          clearSelection();
        }
        draggingRef.current = null;
        pendingRef.current = null;
        setDragState(null);
        return;
      }

      const pending = pendingRef.current;
      if (pending && e.pointerId === pending.pointerId) {
        // Released before drag threshold -> treat as tap to select/unselect
        if (!pending.poolAllBundle && pending.stickValue !== undefined && pending.stickIndex !== undefined) {
          toggleStickSelection(pending.sourceZone, pending.stickValue, pending.stickIndex);
        }
        pendingRef.current = null;
      }
    };

    const handlePointerCancel = () => {
      pendingRef.current = null;
      draggingRef.current = null;
      setDragState(null);
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: false });
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerCancel);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerCancel);
    };
  }, [clearSelection, onDrop, toggleStickSelection]);

  const startStickPointerDown = useCallback(
    (
      e: React.PointerEvent,
      sourceZone: ZoneId,
      stickValue: StickValue,
      stickIndex: number
    ) => {
      if (disabled || e.button > 0) return;
      e.stopPropagation();
      pendingRef.current = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        sourceZone,
        stickValue,
        stickIndex,
      };
    },
    [disabled]
  );

  const startPoolAllPointerDown = useCallback(
    (e: React.PointerEvent, sourceZone: 'riichi' | 'shugi', poolSticks: StickCounts) => {
      if (disabled || e.button > 0 || isBundleEmpty(poolSticks)) return;
      e.stopPropagation();
      pendingRef.current = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        sourceZone,
        poolAllBundle: poolSticks,
      };
    },
    [disabled]
  );

  return {
    selection,
    dragState,
    clearSelection,
    startStickPointerDown,
    startPoolAllPointerDown,
  };
}
