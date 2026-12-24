import { useEffect, useRef, useState } from "react";
import { isCanvasMessage, type CanvasMessage, type CanvasState, type EditorMessage } from "../protocol.js";

export const DEVICE_PRESETS = [
  { id: "desktop", label: "Desktop", width: undefined, icon: "monitor" },
  { id: "tablet", label: "Tablet", width: 768, icon: "tablet" },
  { id: "mobile", label: "Mobile", width: 390, icon: "smartphone" },
  { id: "compact", label: "Small mobile", width: 320, icon: "smartphone" },
] as const;
export type DeviceId = (typeof DEVICE_PRESETS)[number]["id"];

export interface CanvasChannel {
  post(message: EditorMessage): void;
}

/**
 * Hosts the canvas document in a same-origin iframe sized to the chosen device, so the system's
 * breakpoints, container queries and RTL behave exactly as on a real page.
 */
export function CanvasFrame({ state, device, onMessage, channel, onWidth }: { state: CanvasState; device: DeviceId; onMessage(message: CanvasMessage): void; channel: { current: CanvasChannel | null }; onWidth(width: number, scale: number): void }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [ready, setReady] = useState(false);
  const handler = useRef(onMessage);
  handler.current = onMessage;
  const latest = useRef(state);
  latest.current = state;
  const preset = DEVICE_PRESETS.find((candidate) => candidate.id === device) ?? DEVICE_PRESETS[0];

  useEffect(() => {
    const post = (message: EditorMessage) => frame.current?.contentWindow?.postMessage(message, window.location.origin);
    channel.current = { post };
    const listener = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== frame.current?.contentWindow || !isCanvasMessage(event.data)) return;
      // A (re)loaded canvas announces itself and gets the current state right away.
      if (event.data.type === "uxms-canvas:ready") {
        setReady(true);
        post({ type: "uxms-editor:state", state: latest.current });
      }
      handler.current(event.data);
    };
    window.addEventListener("message", listener);
    return () => {
      window.removeEventListener("message", listener);
      channel.current = null;
    };
  }, [channel]);

  useEffect(() => {
    if (ready) frame.current?.contentWindow?.postMessage({ type: "uxms-editor:state", state } satisfies EditorMessage, window.location.origin);
  }, [ready, state]);

  // The page renders at the device width; when the stage is narrower it is zoomed to fit, so
  // "Desktop" is always a real desktop layout (system breakpoints apply to the device width).
  const stage = useRef<HTMLDivElement>(null);
  const [stageSize, setStageSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const element = stage.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      const box = entry?.contentRect;
      if (box) setStageSize({ width: Math.floor(box.width), height: Math.floor(box.height) });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const deviceWidth = preset.width ?? Math.max(DESKTOP_WIDTH, stageSize.width);
  const scale = stageSize.width ? Math.min(1, stageSize.width / deviceWidth) : 1;
  useEffect(() => {
    if (stageSize.width) onWidth(deviceWidth, scale);
  }, [deviceWidth, scale, stageSize.width, onWidth]);

  const framed = preset.width !== undefined;
  const height = Math.max(200, stageSize.height - (framed ? 16 : 0));
  return (
    <div ref={stage} className="ed-stage" data-device={device}>
      <div className="ed-device" style={{ inlineSize: deviceWidth * scale, blockSize: height }}>
        <iframe
          ref={frame}
          className="ed-canvas"
          src="./canvas.html"
          title="Page canvas"
          style={{ inlineSize: deviceWidth, blockSize: height / scale, transform: scale < 1 ? `scale(${scale})` : undefined, transformOrigin: "0 0" }}
        />
      </div>
    </div>
  );
}

/** Desktop previews render at the system's xl breakpoint at least. */
export const DESKTOP_WIDTH = 1280;
