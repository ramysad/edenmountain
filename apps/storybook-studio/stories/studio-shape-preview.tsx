import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactElement } from "react";
import { Button, Card } from "@uxms/components-react";
import { cornerGeometryPath, insetCornerGeometry, type CornerGeometry, type Corners, type DesignerArgType, type EdgeSlants } from "@uxms/storybook-addon-studio";
import { FINITE_RADII } from "@uxms/token-registry";
import type { ResolveResult } from "@uxms/token-resolver";
import { resolvedCssValue } from "@uxms/token-resolver";

const CORNERS = [
  { label: "Top left", position: "top-left" },
  { label: "Top right", position: "top-right" },
  { label: "Bottom right", position: "bottom-right" },
  { label: "Bottom left", position: "bottom-left" },
] as const;
const FACTORS = ["radius", "chamfer"] as const;
export type ShapePreviewArgs = Record<`${typeof FACTORS[number]}${0 | 1 | 2 | 3}`, string> & { radiusLinked: boolean; chamferLinked: boolean };
export const shapePreviewArgs: ShapePreviewArgs = {
  radius0: "2xl", radius1: "2xl", radius2: "2xl", radius3: "2xl",
  chamfer0: "none", chamfer1: "none", chamfer2: "none", chamfer3: "none",
  radiusLinked: true, chamferLinked: true,
};
export type SlantPreviewArgs = ShapePreviewArgs & { slantLeft: string; slantRight: string; slantLinked: boolean };
export const slantPreviewArgs: SlantPreviewArgs = { ...shapePreviewArgs, slantLeft: "none", slantRight: "none", slantLinked: true };

export const shapeCornerArgTypes: Record<string, DesignerArgType> = Object.fromEntries(FACTORS.flatMap((factor, group) =>
  [[`${factor}Linked`, { name: `Link ${factor} corners`, control: { type: "boolean" } }], ...([0, 1, 3, 2] as const).map((index, order) => [`${factor}${index}`, {
    name: CORNERS[index].label,
    description: `${CORNERS[index].label} ${factor}. Choose a calculated scale value; Sharp disables this factor at this corner.`,
    options: FINITE_RADII.map(({ primitive }) => primitive.split(".")[1]!),
    control: { type: "select", labels: Object.fromEntries(FINITE_RADII.map(({ primitive, label }) => [primitive.split(".")[1]!, label])) },
    studioFloatingDropdown: true,
    studioStepOrder: FINITE_RADII.map(({ primitive }) => primitive.split(".")[1]!),
    studioOptionTokens: Object.fromEntries(FINITE_RADII.map(({ primitive }) => [primitive.split(".")[1]!, primitive.replace("radius.", `${factor}.`)])),
    studioCorner: CORNERS[index].position,
    studioCornerLink: `${factor}Linked`,
    studioOrder: 10 + group * 10 + order,
    table: { category: factor === "radius" ? "Radius" : "Chamfer" },
  } satisfies DesignerArgType])]));

export const shapeEdgeArgTypes: Record<string, DesignerArgType> = {
  slantLinked: { name: "Link slant edges", control: { type: "boolean" }, table: { category: "Slant" } },
  ...Object.fromEntries((["left", "right"] as const).map((edge, order) => [`slant${edge === "left" ? "Left" : "Right"}`, {
    name: `${edge === "left" ? "Left" : "Right"} edge`,
    description: `${edge === "left" ? "Left" : "Right"} edge slant as a percentage of edge height. Equal values make a parallelogram.`,
    options: FINITE_RADII.map(({ primitive }) => primitive.split(".")[1]!),
    control: { type: "select", labels: Object.fromEntries(FINITE_RADII.map(({ primitive, label }) => [primitive.split(".")[1]!, label])) },
    studioFloatingDropdown: true,
    studioStepOrder: FINITE_RADII.map(({ primitive }) => primitive.split(".")[1]!),
    studioOptionTokens: Object.fromEntries(FINITE_RADII.map(({ primitive }) => [primitive.split(".")[1]!, primitive.replace("radius.", "slant.")])),
    studioEdge: edge,
    studioEdgeLink: "slantLinked",
    studioOrder: 30 + order,
    table: { category: "Slant" },
  } satisfies DesignerArgType])),
};

function pixels(result: ResolveResult, path: string): number {
  const value = resolvedCssValue(result, path);
  if (!value || !/^\d+(?:\.\d+)?px$/.test(value)) throw new Error(`Shape preview requires a pixel dimension for ${path}.`);
  return Number.parseFloat(value);
}

function percent(result: ResolveResult, path: string): number {
  const value = resolvedCssValue(result, path);
  if (!value || !/^\d+(?:\.\d+)?%$/.test(value)) throw new Error(`Shape preview requires a percentage for ${path}.`);
  return Number.parseFloat(value);
}

function Shaped({ geometry, children, testId, onMeasured }: { geometry: CornerGeometry; children: (style: CSSProperties) => ReactElement; testId: string; onMeasured?: (size: { width: number; height: number }) => void }) {
  const root = useRef<HTMLDivElement>(null);
  const id = `corner-${useId().replace(/:/g, "")}`;
  const [size, setSize] = useState<{ width: number; height: number }>();
  useLayoutEffect(() => {
    const element = root.current?.lastElementChild;
    if (!element) return;
    const observer = new ResizeObserver(() => {
      const { width, height } = element.getBoundingClientRect();
      if (width > 0 && height > 0) {
        setSize(previous => previous?.width === width && previous.height === height ? previous : { width, height });
        onMeasured?.({ width, height });
      }
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [onMeasured]);
  return <div ref={root} data-testid={testId} data-radius={geometry.radius.join(",")} data-chamfer={geometry.chamfer.join(",")} data-slant={(geometry.slant ?? [0, 0]).join(",")} style={{ minInlineSize: 0 }}>
    <svg aria-hidden="true" focusable="false" width="0" height="0" style={{ position: "absolute" }}>
      <defs><clipPath id={id} clipPathUnits="userSpaceOnUse">{size && <path d={cornerGeometryPath(size.width, size.height, geometry)} />}</clipPath></defs>
    </svg>
    {children({ borderRadius: 0, clipPath: size ? `url("#${id}")` : undefined, outlineOffset: -4 } as CSSProperties)}
  </div>;
}

export function ShapePreview({ args, result }: { args: SlantPreviewArgs; result: ResolveResult }) {
  const [compact, setCompact] = useState(false);
  const [previewSize, setPreviewSize] = useState<{ width: number; height: number }>();
  useEffect(() => {
    const update = () => setCompact(window.innerWidth < 160);
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);
  const slant: EdgeSlants = [percent(result, `slant.${args.slantLeft}`), percent(result, `slant.${args.slantRight}`)];
  const geometry: CornerGeometry = {
    radius: [0, 1, 2, 3].map(i => pixels(result, `radius.${args[`radius${i}` as keyof ShapePreviewArgs]}`)) as Corners,
    chamfer: [0, 1, 2, 3].map(i => pixels(result, `chamfer.${args[`chamfer${i}` as keyof ShapePreviewArgs]}`)) as Corners,
    slant,
  };
  const scale = FINITE_RADII.map(({ primitive }) => pixels(result, primitive));
  const minimumInset = Math.max(pixels(result, "semantic.padding.inset-sm.block"), Math.max(...geometry.chamfer) / 2, Math.max(...geometry.radius) * (1 - Math.SQRT1_2));
  const inset = [...result.tokens.keys()].filter(path => /^space\.[\d]+$/.test(path)).map(path => pixels(result, path)).sort((a, b) => a - b).find(value => value >= minimumInset);
  if (inset === undefined) throw new Error("The spacing scale cannot provide a safe inset for these corners.");
  const nested = insetCornerGeometry(geometry, inset, scale);
  const inner = insetCornerGeometry(nested, inset, scale);
  const [continued, setContinued] = useState(false);
  return <div style={{ display: "grid", gap: 24, inlineSize: "100%", maxInlineSize: 640, marginInline: "auto" }}>
    <Shaped geometry={geometry} testId="corner-card" onMeasured={setPreviewSize}>{style =>
      <Card title={compact ? "Shape" : "Shape follows structure"} titleLevel="h2" eyebrow="Corner geometry" media={false} elevation="elevation.none" shape="shape.square"
        style={{ ...style, inlineSize: "100%", textAlign: "center", border: 0, background: "var(--uxms-semantic-color-surface-sunken)", padding: 0, "--uxms-component-card-padding": `${inset}px` } as CSSProperties}>
        {!compact && <p>Slant each edge by a percentage of its height. Radius rounds corners; chamfer cuts them. All three factors combine.</p>}
        {!compact && <Shaped geometry={nested} testId="corner-nested-card">{nestedStyle =>
          <Card title="Concentric by design" titleLevel="h3" media={false} elevation="elevation.none" shape="shape.square"
            style={{ ...nestedStyle, inlineSize: "100%", textAlign: "center", border: 0, padding: 0, "--uxms-component-card-padding": `${inset}px` } as CSSProperties}>
            <p>The inner corners follow the outer shape minus the container inset.</p>
            <Shaped geometry={inner} testId="corner-cta">{buttonStyle =>
              <Button label={continued ? "Preview confirmed" : "Try this shape"} shape="shape.square"
                style={buttonStyle} onClick={() => setContinued(value => !value)} />}
            </Shaped>
          </Card>}
        </Shaped>}
      </Card>}
    </Shaped>
    <div aria-label="Corner calculations" style={{ display: "grid", gap: 8, fontSize: 13, overflowWrap: "anywhere" }}>
      <strong>Nested corner calculations</strong>
      <span>Container inset: {inset}px. Corner order: top left, top right, bottom right, bottom left.</span>
      <span>Radius: {geometry.radius.join(" / ")}px {"->"} {nested.radius.join(" / ")}px {"->"} {inner.radius.join(" / ")}px.</span>
      <span>Chamfer: {geometry.chamfer.join(" / ")}px {"->"} {nested.chamfer.map(n => Number(n.toFixed(2))).join(" / ")}px {"->"} {inner.chamfer.map(n => Number(n.toFixed(2))).join(" / ")}px.</span>
      <span>Slant: {slant.join("% / ")}%. At {Math.max(...slant)}%, the angle is {Math.atan(Math.max(...slant) / 100) * 180 / Math.PI | 0}° from vertical and stays constant at every height. Nested edges remain parallel.</span>
      {previewSize && <span data-testid="slant-calculation">At {previewSize.height}px high, the left/right offsets are {Number((previewSize.height * slant[0] / 100).toFixed(1))}px / {Number((previewSize.height * slant[1] / 100).toFixed(1))}px.</span>}
      <span>Inner radius = outer minus inset, snapped to the radius scale. Chamfer adjusts for each corner angle when inset. Corner cuts are proportionally fitted when needed on smaller components.</span>
    </div>
  </div>;
}
