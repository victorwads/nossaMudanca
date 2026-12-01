import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react';
import { SceneEngine } from './engine';
import { Joystick } from './Joystick';
import type { NavigationMode, CameraPreset } from './types';
import type { ViewerCopy as T } from './i18n/base';
import { TRACE_SAMPLES, type TraceState } from './quality';
import { isRaytracing } from './types';
import type { Viewer3DLighting, Viewer3DProps, Viewer3DQuality, Viewer3DVisibility } from './types';

const EMPTY: readonly never[] = [];

export interface CanvasActions {
  snapshot: () => Promise<Blob | null>;
}
interface CanvasProps extends Viewer3DProps {
  actions: Ref<CanvasActions>;
  mode: NavigationMode;
  eyeHeight: number;
  scale: number;
  t: T;
  view: { preset: CameraPreset } | null;
  quality: Viewer3DQuality;
  lighting: Viewer3DLighting;
  interiorLights: boolean;
  visibility: Viewer3DVisibility;
  preparingRaytracingLabel: string;
  raytracingUnavailableLabel: string;
}

export default function SceneCanvas({
  actions,
  mode,
  eyeHeight,
  scale,
  t,
  view,
  label,
  boxes = EMPTY,
  models = EMPTY,
  rooms = EMPTY,
  containers = EMPTY,
  selectedId = null,
  onSelect,
  onHover,
  grid = true,
  environment,
  wallMode = 'half',
  ceiling = false,
  background = '#f5f7f6',
  fitKey,
  unavailableLabel,
  quality,
  lighting,
  interiorLights,
  visibility: { names, dimensions, areaNames },
  preparingRaytracingLabel,
  raytracingUnavailableLabel,
}: CanvasProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<SceneEngine | null>(null);
  const callbacks = useRef({ onSelect, onHover });
  const [failedBackground, setFailedBackground] = useState<string | null>(null);
  const [trace, setTrace] = useState<{ state: TraceState; samples: number }>({
    state: 'idle',
    samples: 0,
  });

  useImperativeHandle(
    actions,
    () => ({ snapshot: async () => engineRef.current?.snapshot() ?? null }),
    [],
  );
  useEffect(() => {
    callbacks.current = { onSelect, onHover };
  }, [onSelect, onHover]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let engine: SceneEngine;
    try {
      engine = new SceneEngine(host, {
        background,
        onPick: (id) => callbacks.current.onSelect?.(id),
        onHover: (id) => callbacks.current.onHover?.(id),
        onTrace: (state, samples = 0) => setTrace({ state, samples }),
      });
    } catch {
      let active = true;
      queueMicrotask(() => {
        if (active) setFailedBackground(background);
      });
      return () => {
        active = false;
      };
    }
    engineRef.current = engine;
    return () => {
      engineRef.current = null;
      engine.dispose();
    };
  }, [background]);
  useEffect(() => {
    engineRef.current?.setAccessibleLabel(label);
  }, [label, background]);

  useEffect(() => {
    engineRef.current?.setQuality(quality);
  }, [quality, background]);
  useEffect(() => {
    engineRef.current?.setLighting(lighting);
  }, [lighting, background]);
  useEffect(() => {
    engineRef.current?.setInteriorLights(interiorLights);
  }, [interiorLights, background]);
  useEffect(() => {
    engineRef.current?.setContent({ boxes, models, rooms, containers });
  }, [boxes, models, rooms, containers, background]);
  useEffect(() => {
    engineRef.current?.setLabels({ names, dimensions, areaNames }, selectedId);
  }, [names, dimensions, areaNames, selectedId, boxes, models, rooms, containers, background]);
  useEffect(() => {
    engineRef.current?.setArchitecture(wallMode, ceiling);
  }, [wallMode, ceiling, background]);
  useEffect(() => {
    engineRef.current?.setEnvironment(environment);
  }, [environment, background]);
  useEffect(() => {
    engineRef.current?.setGrid(grid);
  }, [grid, background]);
  useEffect(() => {
    if (fitKey !== undefined) engineRef.current?.fit();
  }, [fitKey, background]);

  useEffect(() => {
    engineRef.current?.setResolution(scale);
  }, [scale, background]);
  useEffect(() => {
    engineRef.current?.setNavigation(mode, eyeHeight);
  }, [mode, eyeHeight, background]);
  useEffect(() => {
    if (view) engineRef.current?.fit(view.preset);
  }, [view, background]);
  const tracing = isRaytracing(quality);
  return (
    <>
      <div
        ref={hostRef}
        className="ds-scene3d__host"
        role="group"
        aria-label={label}
        data-navigation={mode}
        data-quality={quality}
        data-lighting={lighting}
        data-interior-lights={interiorLights}
        data-trace={trace.state}
        data-samples={trace.samples}
      />
      {mode !== 'orbit' && failedBackground !== background && (
        <Joystick
          t={t}
          fly={mode === 'fly'}
          onMove={(x, y) => engineRef.current?.firstPerson.setStick(x, y)}
          onLift={(n) => engineRef.current?.firstPerson.setLift(n)}
        />
      )}
      {failedBackground === background && (
        <span role="status" className="ds-scene3d__status">
          {unavailableLabel}
        </span>
      )}
      {tracing && trace.state === 'preparing' && (
        <p role="status" className="ds-scene3d__progress">
          {preparingRaytracingLabel}
        </p>
      )}
      {tracing && trace.state === 'unavailable' && (
        <p role="status" className="ds-scene3d__progress">
          {raytracingUnavailableLabel}
        </p>
      )}
      {tracing && trace.state === 'active' && trace.samples < TRACE_SAMPLES && (
        <progress
          className="ds-scene3d__progress"
          value={trace.samples}
          max={TRACE_SAMPLES}
          aria-label={preparingRaytracingLabel}
        />
      )}
    </>
  );
}
