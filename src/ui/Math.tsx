import { Fragment } from "react";
import { isStacked, parseMath, piecesOf, sidesOf, spoken, type MathNode } from "../core/math.ts";

/** Longer than this and a formula may be broken before a sign such as =. */
const LONG = 18;

const Nodes = ({ nodes }: { nodes: MathNode[] }) => nodes.map((node, i) => {
  switch (node.kind) {
    case "text": return <Fragment key={i}>{node.text}</Fragment>;
    case "letter": return <i key={i}>{node.text}</i>;
    case "up": return <sup key={i}><Nodes nodes={node.to} /></sup>;
    case "root": return <span key={i} className="root"><svg viewBox="0 0 10 20" preserveAspectRatio="none"><path d="M0 12 L2.5 10.5 L5.5 19 L10 0.7" /></svg><span><Nodes nodes={node.of} /></span></span>;
    case "frac": return <span key={i} className="frac"><span><Nodes nodes={node.over} /></span><span><Nodes nodes={node.under} /></span></span>;
  }
});

function Formula({ source }: { source: string }) {
  const nodes = parseMath(source);
  const sides = source.length > LONG ? sidesOf(nodes) : [nodes];
  const shown = sides.map((side, i) => <Fragment key={i}>{i > 0 && <wbr />}<span className="nowrap"><Nodes nodes={side} /></span></Fragment>);
  if (!isStacked(nodes)) return <span className="math">{shown}</span>;
  return <span className="math"><span className="sr">{spoken(nodes)}</span><span aria-hidden="true">{shown}</span></span>;
}

/** Text with maths in it, between dollar signs. A span such as 25–34 is kept on one line. */
export const Maths = ({ children }: { children: string }) => piecesOf(children).map(({ math, text }, i) => (math ? <Formula key={i} source={text} /> : <Fragment key={i}>{text.replace(/(\d–)(?=\d)/g, "$1\u2060")}</Fragment>));
