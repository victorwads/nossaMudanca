import { useEffect, useRef, useState } from 'react';
import { SceneEngine } from './engine';
import type { Scene3DProps } from './types';

const EMPTY: readonly never[] = [];

/** Parte pesada (three.js), carregada sob demanda pelo <Scene3D>. */
export default function SceneCanvas({
  label,
  boxes = EMPTY,
  rooms = EMPTY,
  containers = EMPTY,
  selectedId = null,
  onSelect,
  grid = true,
  background = '#f5f7f6',
  fitKey,
  unavailableLabel,
}: Scene3DProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<SceneEngine | null>(null);
  const onSelectRef = useRef(onSelect);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    onSelectRef.current = onSelect;
  }, [onSelect]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let engine: SceneEngine;
    try {
      engine = new SceneEngine(host, {
        background,
        onPick: (id) => onSelectRef.current?.(id),
      });
    } catch {
      queueMicrotask(() => setFailed(true));
      return;
    }
    engineRef.current = engine;
    return () => {
      engineRef.current = null;
      engine.dispose();
    };
  }, [background]);

  useEffect(() => {
    engineRef.current?.setContent({ boxes, rooms, containers }, selectedId);
  }, [boxes, rooms, containers, selectedId, background]);

  useEffect(() => {
    engineRef.current?.setGrid(grid);
  }, [grid, background]);

  useEffect(() => {
    if (fitKey !== undefined) engineRef.current?.fit();
  }, [fitKey]);

  if (failed) return <span className="ds-scene3d__status">{unavailableLabel}</span>;
  return <div ref={hostRef} className="ds-scene3d__host" role="img" aria-label={label} />;
}
