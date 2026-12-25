import type { ReactNode } from "react";
import type { Chart, Drawing, Figure as Any, Pies, Source, Table } from "../core/quant.ts";

/** Everything is drawn this wide and then fitted to the page, so that the text is readable on a phone. */
const WIDE = 360;
const NARROW_SPACE = "\u202f";
const number = (value: number) => String(value).replace(".", ",").replace(/\B(?=(\d{3})+(?!\d))/g, NARROW_SPACE);
const steps = (step: number, top: number) => Array.from({ length: Math.floor(top / step + 1e-9) + 1 }, (_, i) => i * step);

/** What a diagram shows, in words, for someone who can't see it. */
const told = ({ label, labels, series, unit = "" }: Chart) =>
  `${label}. ${series.map(({ name, values }) => `${name}: ${labels.map((one, i) => `${one} ${number(values[i]!)}${unit}`).join(", ")}`).join(". ")}.`;

const Svg = ({ height, label, width = WIDE, children }: { height: number; label: string; width?: number; children: ReactNode }) => (
  <svg className="figure-svg" viewBox={`0 0 ${width} ${height}`} style={{ aspectRatio: `${width} / ${height}` }} role="img" aria-label={label}>{children}</svg>
);

/** What each colour stands for. Lines also have their own dashes, so that nothing depends on the colour alone. */
const Legend = ({ names, lines = false }: { names: string[]; lines?: boolean }) => names.length > 1 && (
  <ul className="legend" aria-hidden="true">
    {names.map((name, i) => <li key={name}><svg width={lines ? 34 : 14} height="14">{lines ? <path className={`f-series f-s${i + 1}`} d="M1 7 L33 7" /> : <rect className={`f-b${i + 1}`} width="14" height="14" rx="2" />}</svg>{name}</li>)}
  </ul>
);

const LEFT = 54;
const HIGH = 230;
/** The scale to the left, shared by bars and lines. */
function Scale({ chart: { step, top, unit = "" }, y }: { chart: Chart; y(value: number): number }) {
  return steps(step, top).map((value) => (
    <g key={value}>
      <path className={value ? "f-grid" : "f-axis"} d={`M${LEFT} ${y(value)} H${WIDE}`} />
      <text className="f-small" x={LEFT - 6} y={y(value) + 4} textAnchor="end">{number(value)}{unit && NARROW_SPACE + unit}</text>
    </g>
  ));
}

function Bars({ chart }: { chart: Chart }) {
  const { labels, series, top, axis } = chart;
  const slot = (WIDE - LEFT) / labels.length;
  // Labels that would touch each other stand on end.
  const turned = Math.max(...labels.map((label) => label.length)) * 6.6 > slot;
  const y = (value: number) => 10 + HIGH * (1 - value / top);
  const wide = Math.min((slot * 0.78) / series.length, 26);
  const foot = turned ? 48 : 20;
  return (
    <>
      <Legend names={series.map(({ name }) => name)} />
      <Svg height={HIGH + 12 + foot + (axis ? 16 : 0)} label={told(chart)}>
        <Scale chart={chart} y={y} />
        {labels.map((label, i) => {
          const middle = LEFT + slot * (i + 0.5);
          return (
            <g key={label}>
              {series.map(({ values }, s) => <rect key={s} className={`f-b${s + 1}`} x={middle + (s - series.length / 2) * wide + 0.5} width={wide - 1} y={y(values[i]!)} height={y(0) - y(values[i]!)} />)}
              {turned
                ? <text className="f-small" transform={`translate(${middle + 4} ${y(0) + 6}) rotate(-90)`} textAnchor="end">{label}</text>
                : <text className="f-small" x={middle} y={y(0) + 16} textAnchor="middle">{label}</text>}
            </g>
          );
        })}
        {axis && <text className="f-small" x={(LEFT + WIDE) / 2} y={HIGH + 22 + foot} textAnchor="middle">{axis}</text>}
      </Svg>
    </>
  );
}

function Lines({ chart }: { chart: Chart }) {
  const { labels, series, top, every = 1 } = chart;
  const width = WIDE - LEFT - 14;
  const x = (i: number) => LEFT + (width * i) / (labels.length - 1);
  const y = (value: number) => 10 + HIGH * (1 - value / top);
  return (
    <>
      <Legend names={series.map(({ name }) => name)} lines />
      <Svg height={HIGH + 34} label={told(chart)}>
        <Scale chart={chart} y={y} />
        {labels.map((label, i) => (
          <g key={label}>
            <path className="f-grid" d={`M${x(i)} 10 V${y(0) + (i % every ? 3 : 6)}`} />
            {i % every === 0 && <text className="f-small" x={x(i)} y={y(0) + 19} textAnchor="middle">{label}</text>}
          </g>
        ))}
        {series.map(({ name, values }, s) => <path key={name} className={`f-series f-s${s + 1}`} d={`M${values.map((value, i) => `${x(i).toFixed(1)} ${y(value).toFixed(1)}`).join("L")}`} />)}
      </Svg>
    </>
  );
}

/** Lying bars, with the name above each group so that long names fit on a phone. */
function Rows({ chart }: { chart: Chart }) {
  const { labels, series, step, top } = chart;
  const bar = 12;
  const group = 18 + series.length * bar + 12;
  const height = labels.length * group;
  const x = (value: number) => 4 + ((WIDE - 26) * value) / top;
  return (
    <>
      <Legend names={series.map(({ name }) => name)} />
      <Svg height={height + 22} label={told(chart)}>
        {steps(step, top).map((value, i) => (
          <g key={value}>
            <path className={value ? "f-grid" : "f-axis"} d={`M${x(value)} 0 V${height + 4}`} />
            {i % 2 === 0 && <text className="f-small" x={x(value)} y={height + 18} textAnchor={i ? "middle" : "start"}>{number(value)}</text>}
          </g>
        ))}
        {labels.map((label, i) => (
          <g key={label}>
            <text className="f-small f-halo" x={x(0) + 4} y={i * group + 13}>{label}</text>
            {series.map(({ values }, s) => <rect key={s} className={`f-b${s + 1}`} x={x(0)} width={x(values[i]!) - x(0)} y={i * group + 18 + s * bar} height={bar - 1} />)}
          </g>
        ))}
      </Svg>
    </>
  );
}

/** The youngest at the bottom, the first series to the left and the second to the right. */
function Pyramid({ chart }: { chart: Chart }) {
  const { labels, series, step, top, minor = step, axis } = chart;
  const [middle, gap, half, row] = [WIDE / 2, 24, WIDE / 2 - 24 - 16, 14];
  const height = labels.length * row;
  const at = (value: number, side: number) => middle + side * (gap + (half * value) / top);
  return (
    <Svg height={height + 56} label={told(chart)}>
      {series.map(({ name, values }, s) => {
        const side = s ? 1 : -1;
        return (
          <g key={name}>
            <text className="f-place" x={at(top / 2, side)} y="12" textAnchor="middle">{name}</text>
            {steps(minor, top).map((value) => <path key={value} className={value ? "f-grid" : "f-axis"} d={`M${at(value, side)} 20 V${height + 24}`} />)}
            {steps(step, top).map((value) => <text key={value} className="f-small" x={at(value, side)} y={height + 38} textAnchor="middle">{value ? `${value / 1000}` : "0"}</text>)}
            {values.map((value, i) => <rect key={labels[i]} className={`f-b${s + 1}`} x={side < 0 ? at(value, side) : at(0, side)} width={(half * value) / top} y={22 + (labels.length - 1 - i) * row} height={row - 2} />)}
          </g>
        );
      })}
      {labels.map((label, i) => <text key={label} className="f-small" x={middle} y={32 + (labels.length - 1 - i) * row} textAnchor="middle">{label}</text>)}
      {axis && <text className="f-small" x={middle} y="12" textAnchor="middle">{axis}</text>}
      <text className="f-small" x={middle} y={height + 53} textAnchor="middle">tusental</text>
    </Svg>
  );
}

function PieCharts({ chart: { label, labels, pies } }: { chart: Pies }) {
  const radius = 74;
  const at = (share: number, r: number) => `${(r * Math.sin(2 * Math.PI * share)).toFixed(2)} ${(-r * Math.cos(2 * Math.PI * share)).toFixed(2)}`;
  return (
    <>
      <Svg height={184} label={`${label}. ${pies.map(({ name, values }) => `${name}: ${labels.map((one, i) => `${one} ${number(values[i]!)}`).join(", ")}`).join(". ")}.`}>
        {pies.map(({ name, values }, p) => {
          const all = values.reduce((sum, value) => sum + value, 0);
          return (
            <g key={name} transform={`translate(${90 + p * 180} 104)`}>
              <text className="f-place" y="-86" textAnchor="middle">{name}</text>
              {values.map((value, i) => {
                const from = values.slice(0, i).reduce((sum, one) => sum + one, 0) / all;
                const to = from + value / all;
                return <path key={labels[i]} className={`f-slice f-b${i + 1}`} d={`M0 0 L${at(from, radius)} A${radius} ${radius} 0 ${to - from > 0.5 ? 1 : 0} 1 ${at(to, radius)}Z`} />;
              })}
            </g>
          );
        })}
      </Svg>
      <table className="grid-table keyed">
        <thead><tr><td />{pies.map(({ name }) => <th key={name} scope="col">{name}</th>)}</tr></thead>
        <tbody>{labels.map((one, i) => <tr key={one}><th scope="row"><svg width="14" height="14" aria-hidden="true"><rect className={`f-b${i + 1}`} width="14" height="14" rx="2" /></svg>{one}</th>{pies.map(({ name, values }) => <td key={name}>{values[i]!.toFixed(1).replace(".", ",")} %</td>)}</tr>)}</tbody>
      </table>
    </>
  );
}

const Draw = ({ size: [width, height], label, shapes }: Drawing) => (
  <Svg width={width} height={height} label={label}>
    {shapes.map((shape, i) => {
      if ("d" in shape) return <path key={i} className={`f-${shape.c ?? "line"}`} d={shape.d} />;
      if ("o" in shape) return <circle key={i} className={`f-${shape.c ?? "line"}`} cx={shape.o[0]} cy={shape.o[1]} r={shape.o[2]} />;
      return <text key={i} className={`f-${shape.c ?? "text"}`} x={shape.x} y={shape.y} textAnchor={shape.a}>{shape.t}</text>;
    })}
  </Svg>
);

/** On a phone a wide table is moved sideways under its first column. */
const Numbers = ({ head, rows, caption, total }: Table) => (
  <div className="table-box" tabIndex={0} role="group" aria-label={caption ?? "Tabell"}>
    <table className={total ? "grid-table total" : "grid-table"}>
      {caption && <caption>{caption}</caption>}
      <thead><tr>{head.map((name) => <th key={name} scope="col">{name}</th>)}</tr></thead>
      <tbody>{rows.map(([name, ...cells]) => <tr key={name}><th scope="row">{name!.replace(/–(?=\d)/g, "–\u2060")}</th>{cells.map((cell, i) => <td key={i}>{cell}</td>)}</tr>)}</tbody>
    </table>
  </div>
);

export function Figure({ of }: { of: Any }) {
  switch (of.kind) {
    case "draw": return <Draw {...of} />;
    case "bars": return <Bars chart={of} />;
    case "lines": return <Lines chart={of} />;
    case "rows": return <Rows chart={of} />;
    case "pyramid": return <Pyramid chart={of} />;
    case "pies": return <PieCharts chart={of} />;
    case "table": return <Numbers {...of} />;
  }
}

/** The page that the questions in DTK are about. */
export const SourcePage = ({ source: { title, note, figures, credit } }: { source: Source }) => (
  <figure className="source-page">
    <h3>{title}</h3>
    <figcaption>{note}</figcaption>
    {figures.map((figure, i) => (
      <div key={i} className="one-figure">
        {figure.kind !== "table" && figure.kind !== "draw" && figures.length > 1 && <h4>{figure.label}</h4>}
        <Figure of={figure} />
      </div>
    ))}
    {credit && <small>{credit}</small>}
  </figure>
);
