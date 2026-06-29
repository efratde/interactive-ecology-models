import { useState, useEffect, useRef, useReducer, useCallback } from "react";

// ── fonts ──────────────────────────────────────────────────────────────────
const fontLink = document.createElement('link');
fontLink.rel = 'stylesheet';
fontLink.href = 'https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;0,600;0,700;1,400&family=Courier+Prime:ital,wght@0,400;0,700;1,400&display=swap';
document.head.appendChild(fontLink);

// ── palette ────────────────────────────────────────────────────────────────
const C = {
  bg: '#140e06', panel: '#1e1608', panel2: '#261c0a',
  border: '#6b4f18', borderBright: '#a07828',
  gold: '#d4a017', amber: '#e8820c', sand: '#c4956a', sage: '#7aad68',
  textBright: '#f0dfa0', textMid: '#c4a84a', textDim: '#8a7040',
  sp1: '#e8820c', sp2: '#7aad68', r1: '#d4a017', r2: '#c4956a',
  pred: '#c07090',
};
const F = { display: "'Playfair Display', Georgia, serif", mono: "'Courier Prime', 'Courier New', monospace" };
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// ── shared UI ──────────────────────────────────────────────────────────────
const Panel = ({ children, style }) => (
  <div style={{ background: C.panel, border: `1px solid ${C.border}`, borderRadius: 8, padding: '14px', ...style }}>{children}</div>
);
const Label = ({ children, style }) => (
  <div style={{ fontFamily: F.mono, fontSize: 11, color: C.textMid, letterSpacing: 2, textTransform: 'uppercase', marginBottom: 6, ...style }}>{children}</div>
);
const SandSlider = ({ label, symbol, value, min, max, step, onChange, color = C.gold }) => (
  <div style={{ marginBottom: 10 }}>
    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 3 }}>
      <span style={{ fontFamily: F.mono, fontSize: 11, color: C.textDim }}>{label}</span>
      <span style={{ fontFamily: F.mono, fontSize: 12, color }}>{symbol} = {typeof value === 'number' ? (value % 1 !== 0 ? value.toFixed(2) : value) : value}</span>
    </div>
    <input type="range" min={min} max={max} step={step} value={value}
      onChange={e => onChange(parseFloat(e.target.value))}
      style={{ width: '100%', accentColor: color, cursor: 'pointer', height: 3 }} />
  </div>
);

// ── THEORY TAB ─────────────────────────────────────────────────────────────
const MECHANISMS = [
  { name: 'Consumptive', desc: 'One species inhibits another by consuming a shared resource (e.g. two plants competing for nitrogen).', icon: '🌿' },
  { name: 'Preemptive', desc: 'Physical occupation of a resource (space, substrate) prevents others from using it. Common in sessile organisms.', icon: '🪨' },
  { name: 'Overgrowth', desc: 'One organism grows directly over another, blocking light or space. Forest canopy suppressing understory species.', icon: '🌲' },
  { name: 'Chemical', desc: 'Allelopathy or growth inhibitors released into shared environment. Toad tadpoles suppressed by algae in frog faeces (Griffiths 1993).', icon: '⚗️' },
  { name: 'Territorial', desc: 'Aggressive exclusion of competitors from a defended space resource.', icon: '🦅' },
  { name: 'Encounter', desc: 'Non-territorial encounters that waste time and energy for both parties without direct fighting.', icon: '🐝' },
];

const LV_OUTCOMES = [
  { label: 'Sp i wins', cond: 'Ki > Kj/β  and  Kj < Ki/α', desc: 'Sp i isocline is always above sp j. Sp i reduces resources below sp j\'s threshold.', color: C.sp1, ki: 120, kj: 60, a: 0.4, b: 0.9 },
  { label: 'Sp j wins', cond: 'Ki < Kj/β  and  Kj > Ki/α', desc: 'Sp j isocline is always above sp i. Mirror image of case 1.', color: C.sp2, ki: 60, kj: 120, a: 0.9, b: 0.4 },
  { label: 'Unstable equilibrium', cond: 'Ki > Kj/β  and  Kj > Ki/a', desc: 'Both isoclines cross with interspecific > intraspecific competition. Priority effect — initial conditions determine winner.', color: C.gold, ki: 120, kj: 120, a: 1.4, b: 1.4 },
  { label: 'Stable coexistence', cond: 'Ki < Kj/β  and  Kj < Ki/α', desc: 'Intraspecific > interspecific competition for both species. Each species limits itself more than it limits the other.', color: C.sage, ki: 80, kj: 80, a: 0.5, b: 0.5 },
];

function LVPhaseDiagram({ ki, kj, a, b, W = 200, H = 180 }) {
  const pl = 30, pb = 22, pt = 8, pr = 8;
  const maxX = Math.max(ki, kj / b, ki / a, kj) * 1.15;
  const maxY = Math.max(kj, ki / a, kj / b, ki) * 1.15;
  const iw = W - pl - pr, ih = H - pt - pb;
  const tx = v => pl + (v / maxX) * iw;
  const ty = v => pt + ih - (v / maxY) * ih;

  // sp i isocline: Ni = Ki - a*Nj  => at Nj=0: Ni=Ki; at Ni=0: Nj=Ki/a
  // sp j isocline: Nj = Kj - b*Ni  => at Ni=0: Nj=Kj; at Nj=0: Ni=Kj/b

  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
      <rect width={W} height={H} fill={C.panel2} rx={4} />
      {/* sp i isocline (amber) */}
      <line x1={tx(0)} y1={ty(ki / a)} x2={tx(ki)} y2={ty(0)} stroke={C.sp1} strokeWidth={1.8} />
      {/* sp j isocline (sage) */}
      <line x1={tx(kj / b)} y1={ty(0)} x2={tx(0)} y2={ty(kj)} stroke={C.sp2} strokeWidth={1.8} strokeDasharray="6 3" />
      {/* axis labels */}
      <text x={pl + iw / 2} y={H - 5} textAnchor="middle" fontSize={8} fill={C.textDim} fontFamily={F.mono}>Ni →</text>
      <text x={8} y={pt + ih / 2} textAnchor="middle" fontSize={8} fill={C.textDim} fontFamily={F.mono} transform={`rotate(-90,8,${pt + ih / 2})`}>Nj →</text>
      {/* K labels */}
      <text x={tx(ki) + 2} y={ty(0) - 3} fontSize={7} fill={C.sp1} fontFamily={F.mono}>Ki</text>
      <text x={tx(0) + 2} y={ty(ki / a) - 3} fontSize={7} fill={C.sp1} fontFamily={F.mono}>Ki/α</text>
      <text x={tx(kj / b) + 2} y={ty(0) - 3} fontSize={7} fill={C.sp2} fontFamily={F.mono}>Kj/β</text>
      <text x={tx(0) + 2} y={ty(kj) - 3} fontSize={7} fill={C.sp2} fontFamily={F.mono}>Kj</text>
      {/* axes */}
      <line x1={pl} x2={pl} y1={pt} y2={pt + ih} stroke={C.borderBright} strokeWidth={1} />
      <line x1={pl} x2={pl + iw} y1={pt + ih} y2={pt + ih} stroke={C.borderBright} strokeWidth={1} />
      {/* legend */}
      <line x1={pl + 4} y1={pt + 10} x2={pl + 18} y2={pt + 10} stroke={C.sp1} strokeWidth={1.5} />
      <text x={pl + 20} y={pt + 13} fontSize={7} fill={C.sp1} fontFamily={F.mono}>Sp i</text>
      <line x1={pl + 4} y1={pt + 22} x2={pl + 18} y2={pt + 22} stroke={C.sp2} strokeWidth={1.5} strokeDasharray="4 2" />
      <text x={pl + 20} y={pt + 25} fontSize={7} fill={C.sp2} fontFamily={F.mono}>Sp j</text>
    </svg>
  );
}

function TheoryTab() {
  const [section, setSection] = useState('mechanisms');
  const sections = [
    ['mechanisms', 'Mechanisms'],
    ['lv', 'LV Model'],
    ['rstar', 'R* Rule'],
    ['zngi', 'Two Resources'],
    ['interactive', 'ZNGI Explorer'],
    ['apparent', 'Apparent Competition'],
    ['gilpin', 'Beyond LV'],
  ];

  // ZNGI interactive state
  const [supplyX, setSupplyX] = useState(60);
  const [supplyY, setSupplyY] = useState(60);
  const svgRef = useRef(null);
  const zngi = { sp1: { K1: 20, K2: 60 }, sp2: { K1: 50, K2: 25 } };
  const maxR = 120;
  const aboveSp1 = supplyX >= zngi.sp1.K1 && supplyY >= zngi.sp1.K2;
  const aboveSp2 = supplyX >= zngi.sp2.K1 && supplyY >= zngi.sp2.K2;
  const winner = !aboveSp1 && !aboveSp2 ? 'none' : aboveSp1 && !aboveSp2 ? 'sp1' : !aboveSp1 && aboveSp2 ? 'sp2' : 'coexist';
  const winnerText = { none: { text: 'Both extinct', color: C.textDim }, sp1: { text: 'Species 1 wins', color: C.sp1 }, sp2: { text: 'Species 2 wins', color: C.sp2 }, coexist: { text: 'Stable coexistence', color: C.gold } }[winner];
  const ZW = 240, ZH = 220, zpad = 28;
  const ziw = ZW - 2 * zpad, zih = ZH - 2 * zpad;
  const zsx = zpad + (supplyX / maxR) * ziw, zsy = ZH - zpad - (supplyY / maxR) * zih;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* section nav */}
      <div style={{ display: 'flex', gap: 3, flexWrap: 'wrap', borderBottom: `1px solid ${C.border}`, paddingBottom: 8 }}>
        {sections.map(([k, lbl]) => (
          <button key={k} onClick={() => setSection(k)}
            style={{ fontFamily: F.mono, fontSize: 10, letterSpacing: 1, padding: '4px 10px',
              borderRadius: 4, cursor: 'pointer', border: 'none',
              background: section === k ? C.gold : 'transparent',
              color: section === k ? C.bg : C.textDim, transition: 'all 0.2s' }}>
            {lbl}
          </button>
        ))}
      </div>

      {/* MECHANISMS */}
      {section === 'mechanisms' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <h3 style={{ fontFamily: F.display, color: C.textBright, fontSize: 20, margin: 0, fontStyle: 'italic' }}>Mechanisms of Interspecific Competition</h3>
          <p style={{ fontFamily: F.mono, fontSize: 12, color: C.textMid, lineHeight: 1.7, margin: 0 }}>
            Schoener (1983) identified six mechanistic categories of competition. The classic distinction is
            between <span style={{ color: C.gold }}>exploitative competition</span> (indirect, via shared resources) and
            <span style={{ color: C.amber }}> interference competition</span> (direct interactions).
            Similarly, <span style={{ color: C.sage }}>scramble competition</span> is symmetric (all suffer equally when resources decline),
            while <span style={{ color: C.sand }}>contest competition</span> is asymmetric (winners secure resources, losers get nothing).
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            {MECHANISMS.map((m, i) => (
              <Panel key={m.name} style={{ borderColor: i < 3 ? C.amber + '88' : C.sand + '88' }}>
                <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                  <span style={{ fontSize: 18 }}>{m.icon}</span>
                  <div>
                    <div style={{ fontFamily: F.mono, fontSize: 11, color: i < 3 ? C.amber : C.sand, letterSpacing: 1, marginBottom: 4 }}>{m.name}</div>
                    <div style={{ fontFamily: F.mono, fontSize: 11, color: C.textDim, lineHeight: 1.6 }}>{m.desc}</div>
                  </div>
                </div>
              </Panel>
            ))}
          </div>
          <Panel style={{ borderColor: C.gold }}>
            <Label>Key asymmetry</Label>
            <p style={{ fontFamily: F.mono, fontSize: 11, color: C.textMid, lineHeight: 1.7, margin: 0 }}>
              Regardless of mechanism, species often compete <em>asymmetrically</em> — one species exerts a considerably
              stronger per capita effect on the other. This asymmetry is the norm rather than the exception in nature.
            </p>
          </Panel>
        </div>
      )}

      {/* LV MODEL */}
      {section === 'lv' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <h3 style={{ fontFamily: F.display, color: C.textBright, fontSize: 20, margin: 0, fontStyle: 'italic' }}>Lotka-Volterra Competition Model</h3>
          <Panel>
            <Label>The equations</Label>
            <div style={{ fontFamily: F.mono, fontSize: 13, color: C.gold, lineHeight: 2.0, letterSpacing: 0.5 }}>
              dNi/dt = ri·Ni·(Ki − Ni − α·Nj) / Ki<br />
              dNj/dt = rj·Nj·(Kj − Nj − β·Ni) / Kj
            </div>
            <div style={{ fontFamily: F.mono, fontSize: 11, color: C.textDim, marginTop: 8, lineHeight: 1.8 }}>
              α = number of j-individuals equivalent to one i-individual (effect of j on i)<br />
              β = number of i-individuals equivalent to one j-individual (effect of i on j)<br />
              Zero isoclines: Ni = Ki − α·Nj  and  Nj = Kj − β·Ni
            </div>
          </Panel>
          <Label style={{ marginTop: 4 }}>Four possible outcomes</Label>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            {LV_OUTCOMES.map(o => (
              <Panel key={o.label} style={{ borderColor: o.color + '88' }}>
                <div style={{ fontFamily: F.mono, fontSize: 11, color: o.color, marginBottom: 4, letterSpacing: 1 }}>{o.label}</div>
                <div style={{ fontFamily: F.mono, fontSize: 10, color: C.textDim, marginBottom: 8, fontStyle: 'italic' }}>{o.cond}</div>
                <LVPhaseDiagram ki={o.ki} kj={o.kj} a={o.a} b={o.b} />
                <div style={{ fontFamily: F.mono, fontSize: 10, color: C.textMid, lineHeight: 1.6, marginTop: 6 }}>{o.desc}</div>
              </Panel>
            ))}
          </div>
          <Panel style={{ borderColor: C.gold }}>
            <Label>Ecological meaning of stable coexistence</Label>
            <p style={{ fontFamily: F.mono, fontSize: 11, color: C.textMid, lineHeight: 1.7, margin: 0 }}>
              Ki &lt; Kj/β means intraspecific competition (Ki) is stronger than interspecific competition (Kj/β).
              Each species regulates its own population more than it regulates its competitor.
              When one species becomes rare, it recovers because it faces less intraspecific competition — classic negative frequency dependence.
            </p>
          </Panel>
        </div>
      )}

      {/* R* RULE */}
      {section === 'rstar' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <h3 style={{ fontFamily: F.display, color: C.textBright, fontSize: 20, margin: 0, fontStyle: 'italic' }}>The R* Rule (Tilman)</h3>
          <p style={{ fontFamily: F.mono, fontSize: 12, color: C.textMid, lineHeight: 1.8, margin: 0 }}>
            The species that wins single-resource competition is the one that persists at the
            <span style={{ color: C.gold }}> lowest resource concentration</span> — its R*.
            At equilibrium, the winner drives the resource down to R*, below the minimum needed by competitors.
          </p>
          <Panel style={{ borderColor: C.borderBright }}>
            <Label>R* formula</Label>
            <div style={{ fontFamily: F.mono, fontSize: 16, color: C.gold, letterSpacing: 1, marginBottom: 8 }}>R* = K · m / (r − m)</div>
            <div style={{ fontFamily: F.mono, fontSize: 11, color: C.textDim, lineHeight: 1.9 }}>
              K — half-saturation constant (Michaelis-Menten)<br />
              m — mortality rate<br />
              r — maximum growth rate
            </div>
          </Panel>
          <Panel>
            <Label>Key predictions</Label>
            {[
              ['Higher mortality m →', 'Higher R* → worse competitor'],
              ['Lower K (higher affinity) →', 'Lower R* → better competitor'],
              ['Resource supply S →', "Doesn't change who wins, only abundances"],
              ['Two species, same R* →', 'Neutral coexistence (knife-edge)'],
            ].map(([a, b]) => (
              <div key={a} style={{ display: 'flex', gap: 8, marginBottom: 6, fontFamily: F.mono, fontSize: 11 }}>
                <span style={{ color: C.amber, minWidth: 200 }}>{a}</span>
                <span style={{ color: C.textMid }}>{b}</span>
              </div>
            ))}
          </Panel>
        </div>
      )}

      {/* TWO RESOURCES */}
      {section === 'zngi' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <h3 style={{ fontFamily: F.display, color: C.textBright, fontSize: 20, margin: 0, fontStyle: 'italic' }}>Two-Resource Competition</h3>
          <p style={{ fontFamily: F.mono, fontSize: 12, color: C.textMid, lineHeight: 1.8, margin: 0 }}>
            When growth depends on two essential resources, the
            <span style={{ color: C.gold }}> Zero Net Growth Isocline (ZNGI)</span> is L-shaped.
            The corner (R1*, R2*) is the minimum of each resource needed to break even.
            Growth is limited by whichever resource is scarcer relative to its threshold (Liebig's law of the minimum).
          </p>
          <Panel style={{ borderColor: C.borderBright }}>
            <Label>ZNGI shape for essential resources</Label>
            <p style={{ fontFamily: F.mono, fontSize: 11, color: C.textMid, lineHeight: 1.7, margin: 0 }}>
              For substitutable resources, the ZNGI is a straight line (any combination summing to a threshold works).
              For essential resources, the corner is sharp — you need at least R1* of resource 1 AND at least R2* of resource 2 regardless of how much of the other you have.
            </p>
          </Panel>
          <Panel>
            <Label>Coexistence conditions</Label>
            <p style={{ fontFamily: F.mono, fontSize: 11, color: C.textMid, lineHeight: 1.7, margin: 0 }}>
              1. ZNGIs must cross<br />
              2. Supply point must fall in the region between the crossed ZNGIs<br />
              3. <span style={{ color: C.gold }}>Each species consumes proportionally more of the resource that limits it.</span> This generates intraspecific &gt; interspecific competition and stabilises coexistence.
            </p>
          </Panel>
          <Panel>
            <Label>Six supply-point regions when ZNGIs cross</Label>
            {[
              [C.textDim, 'Region 1', 'Insufficient resources — both go extinct'],
              [C.sp1, 'Region 2', 'Enough for Sp1 only — Sp1 wins'],
              [C.sp1, 'Region 3', 'Enough for both alone, but Sp1 excludes Sp2'],
              [C.gold, 'Region 4', 'Stable coexistence — supply point in crossed ZNGI region'],
              [C.sp2, 'Region 5', 'Enough for both alone, but Sp2 excludes Sp1'],
              [C.sp2, 'Region 6', 'Enough for Sp2 only — Sp2 wins'],
            ].map(([col, reg, out]) => (
              <div key={reg} style={{ display: 'flex', gap: 8, marginBottom: 5, fontFamily: F.mono, fontSize: 11 }}>
                <span style={{ color: col }}>■</span>
                <span style={{ color: C.textDim, minWidth: 70 }}>{reg}</span>
                <span style={{ color: C.textMid }}>{out}</span>
              </div>
            ))}
          </Panel>
        </div>
      )}

      {/* INTERACTIVE ZNGI */}
      {section === 'interactive' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <h3 style={{ fontFamily: F.display, color: C.textBright, fontSize: 20, margin: 0, fontStyle: 'italic' }}>ZNGI Explorer</h3>
          <p style={{ fontFamily: F.mono, fontSize: 11, color: C.textMid, lineHeight: 1.7 }}>Click anywhere on the phase space to move the resource supply point.</p>
          <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
            <svg ref={svgRef} width={ZW} height={ZH} viewBox={`0 0 ${ZW} ${ZH}`}
              style={{ cursor: 'crosshair', background: C.panel2, borderRadius: 6, border: `1px solid ${C.border}` }}
              onClick={e => {
                const rect = svgRef.current.getBoundingClientRect();
                const px = (e.clientX - rect.left) * (ZW / rect.width);
                const py = (e.clientY - rect.top) * (ZH / rect.height);
                setSupplyX(clamp(Math.round((px - zpad) / ziw * maxR), 0, maxR));
                setSupplyY(clamp(Math.round((1 - (py - zpad) / zih) * maxR), 0, maxR));
              }}>
              {[0.25, 0.5, 0.75, 1].map(f => (
                <g key={f}>
                  <line x1={zpad} x2={ZW - zpad} y1={ZH - zpad - f * zih} y2={ZH - zpad - f * zih} stroke={C.border} strokeWidth={0.5} opacity={0.4} />
                  <line x1={zpad + f * ziw} x2={zpad + f * ziw} y1={zpad} y2={ZH - zpad} stroke={C.border} strokeWidth={0.5} opacity={0.4} />
                  <text x={zpad - 4} y={ZH - zpad - f * zih + 3} textAnchor="end" fontSize={8} fill={C.textDim} fontFamily={F.mono}>{Math.round(f * maxR)}</text>
                  <text x={zpad + f * ziw} y={ZH - zpad + 12} textAnchor="middle" fontSize={8} fill={C.textDim} fontFamily={F.mono}>{Math.round(f * maxR)}</text>
                </g>
              ))}
              {/* Sp1 ZNGI L-shape */}
              <polyline points={`${zpad},${ZH - zpad - (zngi.sp1.K2 / maxR) * zih} ${zpad + (zngi.sp1.K1 / maxR) * ziw},${ZH - zpad - (zngi.sp1.K2 / maxR) * zih} ${zpad + (zngi.sp1.K1 / maxR) * ziw},${ZH - zpad}`}
                fill="none" stroke={C.sp1} strokeWidth={2} />
              <text x={zpad + (zngi.sp1.K1 / maxR) * ziw + 3} y={ZH - zpad - 4} fontSize={9} fill={C.sp1} fontFamily={F.mono}>Sp1</text>
              {/* Sp2 ZNGI L-shape */}
              <polyline points={`${zpad},${ZH - zpad - (zngi.sp2.K2 / maxR) * zih} ${zpad + (zngi.sp2.K1 / maxR) * ziw},${ZH - zpad - (zngi.sp2.K2 / maxR) * zih} ${zpad + (zngi.sp2.K1 / maxR) * ziw},${ZH - zpad}`}
                fill="none" stroke={C.sp2} strokeWidth={2} />
              <text x={zpad + (zngi.sp2.K1 / maxR) * ziw + 3} y={ZH - zpad - 4} fontSize={9} fill={C.sp2} fontFamily={F.mono}>Sp2</text>
              {/* supply point */}
              <circle cx={zsx} cy={zsy} r={7} fill={winnerText.color} opacity={0.9} style={{ filter: `drop-shadow(0 0 5px ${winnerText.color})` }} />
              <circle cx={zsx} cy={zsy} r={3} fill="#fff" opacity={0.85} />
              <line x1={zpad} x2={zpad} y1={zpad} y2={ZH - zpad} stroke={C.borderBright} strokeWidth={1} />
              <line x1={zpad} x2={ZW - zpad} y1={ZH - zpad} y2={ZH - zpad} stroke={C.borderBright} strokeWidth={1} />
              <text x={ZW / 2} y={ZH - 5} textAnchor="middle" fontSize={10} fill={C.textMid} fontFamily={F.mono}>R₁ →</text>
              <text x={9} y={ZH / 2} textAnchor="middle" fontSize={10} fill={C.textMid} fontFamily={F.mono} transform={`rotate(-90,9,${ZH / 2})`}>R₂ →</text>
            </svg>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, minWidth: 150 }}>
              <Panel><Label>Supply point</Label><div style={{ fontFamily: F.mono, fontSize: 12, color: C.textBright }}>R₁ = {supplyX}<br />R₂ = {supplyY}</div></Panel>
              <Panel style={{ borderColor: winnerText.color }}>
                <Label>Outcome</Label>
                <div style={{ fontFamily: F.display, fontSize: 15, color: winnerText.color, fontStyle: 'italic' }}>{winnerText.text}</div>
              </Panel>
              <Panel><Label>ZNGI corners</Label>
                <div style={{ fontFamily: F.mono, fontSize: 11, color: C.textDim, lineHeight: 1.9 }}>
                  <span style={{ color: C.sp1 }}>Sp1:</span> R1*=20, R2*=60<br />
                  <span style={{ color: C.sp2 }}>Sp2:</span> R1*=50, R2*=25
                </div>
              </Panel>
            </div>
          </div>
        </div>
      )}

      {/* APPARENT COMPETITION */}
      {section === 'apparent' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <h3 style={{ fontFamily: F.display, color: C.textBright, fontSize: 20, margin: 0, fontStyle: 'italic' }}>Apparent Competition</h3>
          <p style={{ fontFamily: F.mono, fontSize: 12, color: C.textMid, lineHeight: 1.8, margin: 0 }}>
            Two prey species may appear to compete even when they share no resources, if they share a common predator.
            Coined by <span style={{ color: C.gold }}>Robert Holt (1977)</span>, apparent competition arises through the numerical response of a shared predator.
          </p>
          <Panel style={{ borderColor: C.pred }}>
            <Label>The mechanism</Label>
            <div style={{ fontFamily: F.mono, fontSize: 11, color: C.textMid, lineHeight: 1.9 }}>
              <div>1. Prey 1 increases in abundance</div>
              <div>2. Predator population grows (numerical response)</div>
              <div>3. Higher predator density reduces Prey 2</div>
              <div>4. Prey 2 declines — looks like competition with Prey 1</div>
            </div>
          </Panel>
          <Panel>
            <Label>P* — the analogue of R*</Label>
            <p style={{ fontFamily: F.mono, fontSize: 11, color: C.textMid, lineHeight: 1.7, margin: 0 }}>
              In apparent competition, the dominant prey is the one that sustains the
              <span style={{ color: C.gold }}> highest predator density</span> (P*) — the inverse of R*.
              A species with high P* raises predator density above the threshold tolerated by weaker competitors, excluding them.
            </p>
          </Panel>
          <Panel>
            <Label>Traits that help prey persist</Label>
            {[
              ['High intrinsic growth rate r', 'Can compensate for predation losses'],
              ['Low attack rate α', 'Less vulnerable to the predator'],
            ].map(([t, d]) => (
              <div key={t} style={{ display: 'flex', gap: 10, marginBottom: 6, fontFamily: F.mono, fontSize: 11 }}>
                <span style={{ color: C.amber, minWidth: 200 }}>{t}</span>
                <span style={{ color: C.textMid }}>{d}</span>
              </div>
            ))}
          </Panel>
          <Panel style={{ borderColor: C.gold }}>
            <Label>Grassland example (Orrock et al. 2004)</Label>
            <p style={{ fontFamily: F.mono, fontSize: 11, color: C.textMid, lineHeight: 1.7, margin: 0 }}>
              Native bunchgrass (Nassella pulchra) declined near invasive Brassica nigra in California grasslands.
              Removing granivores reversed the pattern — Brassica provided refuge for seed predators, who then consumed more native seeds.
              Apparent competition, not direct resource competition, drove the interaction.
            </p>
          </Panel>
        </div>
      )}

      {/* GILPIN & AYALA */}
      {section === 'gilpin' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <h3 style={{ fontFamily: F.display, color: C.textBright, fontSize: 20, margin: 0, fontStyle: 'italic' }}>Beyond Lotka-Volterra</h3>
          <p style={{ fontFamily: F.mono, fontSize: 12, color: C.textMid, lineHeight: 1.8, margin: 0 }}>
            The LV model assumes competitive effects are <span style={{ color: C.gold }}>linear</span> — per capita growth declines linearly
            with competitor density. Gilpin &amp; Ayala (1973) tested this using
            <span style={{ color: C.amber }}> Drosophila willistoni</span> and
            <span style={{ color: C.sage }}> D. pseudoobscura</span> in a factorial design.
          </p>
          <Panel style={{ borderColor: C.borderBright }}>
            <Label>What they found</Label>
            <p style={{ fontFamily: F.mono, fontSize: 11, color: C.textMid, lineHeight: 1.7, margin: 0 }}>
              The observed isoclines were <em>curved</em>, not straight — the per capita growth rate declined
              faster at some densities than others (growth asymmetry within a species). The standard LV model
              with straight isoclines could not fit the data well.
            </p>
          </Panel>
          <Panel>
            <Label>The θ-logistic extension</Label>
            <div style={{ fontFamily: F.mono, fontSize: 13, color: C.gold, lineHeight: 2.0, marginBottom: 8 }}>
              dN/dt = r·N·[1 − (N/K)^θ]
            </div>
            <p style={{ fontFamily: F.mono, fontSize: 11, color: C.textMid, lineHeight: 1.7, margin: 0 }}>
              θ &gt; 1: density effects felt most strongly <em>near</em> K (growth slows gradually, then crashes near K)<br />
              θ = 1: standard logistic (LV special case)<br />
              θ &lt; 1: density effects felt most strongly at <em>low</em> density (early crowding)
            </p>
          </Panel>
          <Panel>
            <Label>Why it matters</Label>
            <p style={{ fontFamily: F.mono, fontSize: 11, color: C.textMid, lineHeight: 1.7, margin: 0 }}>
              Adding θ (one extra parameter) gave a much better fit with minimal biological cost — the parameter
              captures growth asymmetry within a species. However, despite these limitations, the LV model remains
              the canonical framework. No better descriptive model has replaced it in over a century.
            </p>
          </Panel>
          <Panel style={{ borderColor: C.gold }}>
            <Label>Mechanistic vs. descriptive models</Label>
            <p style={{ fontFamily: F.mono, fontSize: 11, color: C.textMid, lineHeight: 1.7, margin: 0 }}>
              The LV model is <em>descriptive</em> — competition is expressed only in units of the interacting species (N, K, r).
              Tilman's resource competition model is <em>mechanistic</em> — competition emerges from explicit resource dynamics.
              Competition coefficients (α, β) can be derived from uptake rates and resource concentrations, grounding
              the abstract LV parameters in measurable biology.
            </p>
          </Panel>
        </div>
      )}
    </div>
  );
}

// ── LV SIMULATOR ───────────────────────────────────────────────────────────
function stepLV({ Ni, Nj, params }) {
  const { ri, rj, Ki, Kj, alpha, beta, dt = 0.05 } = params;
  const dNi = ri * Ni * (Ki - Ni - alpha * Nj) / Ki;
  const dNj = rj * Nj * (Kj - Nj - beta * Ni) / Kj;
  return {
    Ni: Math.max(0, Ni + dNi * dt),
    Nj: Math.max(0, Nj + dNj * dt),
  };
}

function LVSimulatorTab() {
  const [p, setP] = useState({ ri: 0.6, rj: 0.5, Ki: 100, Kj: 100, alpha: 0.6, beta: 0.6 });
  const [history, setHistory] = useState([]);
  const stateRef = useRef({ Ni: 20, Nj: 20 });
  const pRef = useRef(p);
  const tickRef = useRef(null);

  const resetRun = useCallback((newP) => {
    clearTimeout(tickRef.current);
    stateRef.current = { Ni: 20, Nj: 20 };
    pRef.current = newP;
    setHistory([]);
    const tick = () => {
      let s = stateRef.current;
      for (let i = 0; i < 4; i++) {
        s = stepLV({ ...s, params: pRef.current });
        if (s.Ni > 10000) s.Ni = 10000;
        if (s.Nj > 10000) s.Nj = 10000;
      }
      stateRef.current = s;
      setHistory(prev => { const n = [...prev, { ...s }]; return n.length > 400 ? n.slice(-400) : n; });
      tickRef.current = setTimeout(tick, 50);
    };
    tick();
  }, []);

  useEffect(() => { resetRun(p); return () => clearTimeout(tickRef.current); }, []);

  const upd = (k, v) => { const np = { ...p, [k]: v }; setP(np); pRef.current = np; };

  // Determine outcome
  const { Ki, Kj, alpha, beta } = p;
  const iWins = Ki > Kj / beta && Kj < Ki / alpha;
  const jWins = Ki < Kj / beta && Kj > Ki / alpha;
  const coexist = Ki < Kj / beta && Kj < Ki / alpha;
  const unstable = Ki > Kj / beta && Kj > Ki / alpha;
  const outcome = iWins ? { text: 'Sp i wins', color: C.sp1 } : jWins ? { text: 'Sp j wins', color: C.sp2 } : coexist ? { text: 'Stable coexistence', color: C.sage } : { text: 'Unstable — priority effect', color: C.gold };

  // Graphs
  const W = 360, H = 130, pl = 32, pr = 8, pt = 8, pb = 18;
  const iw = W - pl - pr, ih = H - pt - pb;
  const maxN = Math.max(...history.map(h => Math.max(h.Ni, h.Nj)), Ki, Kj, 10);
  const tX = i => pl + (i / Math.max(history.length - 1, 1)) * iw;
  const tY = v => pt + ih - clamp(v / maxN, 0, 1) * ih;
  const pathI = history.map((h, i) => `${i === 0 ? 'M' : 'L'}${tX(i).toFixed(1)},${tY(h.Ni).toFixed(1)}`).join(' ');
  const pathJ = history.map((h, i) => `${i === 0 ? 'M' : 'L'}${tX(i).toFixed(1)},${tY(h.Nj).toFixed(1)}`).join(' ');
  const tks = [0, 0.5, 1].map(f => ({ y: pt + ih - f * ih, v: Math.round(f * maxN) }));

  // Phase portrait
  const PW = 180, PH = 180, ppl = 26, ppb = 20, ppt = 8, ppr = 8;
  const piw = PW - ppl - ppr, pih = PH - ppt - ppb;
  const maxPP = Math.max(Ki, Kj / beta, Ki / alpha, Kj) * 1.1;
  const ppx = v => ppl + (v / maxPP) * piw;
  const ppy = v => ppt + pih - (v / maxPP) * pih;
  const lastH = history.slice(-60);
  const ppPath = lastH.map((h, i) => `${i === 0 ? 'M' : 'L'}${ppx(h.Ni).toFixed(1)},${ppy(h.Nj).toFixed(1)}`).join(' ');

  return (
    <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
      {/* controls */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, minWidth: 200, flex: '0 0 200px' }}>
        <Panel style={{ borderColor: outcome.color }}>
          <Label>Predicted outcome</Label>
          <div style={{ fontFamily: F.display, fontSize: 14, color: outcome.color, fontStyle: 'italic' }}>{outcome.text}</div>
        </Panel>
        <Panel>
          <Label>Species i <span style={{ color: C.sp1 }}>●</span></Label>
          <SandSlider label="growth rate ri" symbol="ri" value={p.ri} min={0.1} max={2} step={0.05} onChange={v => upd('ri', v)} color={C.sp1} />
          <SandSlider label="carry. capacity Ki" symbol="Ki" value={p.Ki} min={20} max={200} step={5} onChange={v => upd('Ki', v)} color={C.sp1} />
          <Label style={{ marginTop: 8 }}>Species j <span style={{ color: C.sp2 }}>●</span></Label>
          <SandSlider label="growth rate rj" symbol="rj" value={p.rj} min={0.1} max={2} step={0.05} onChange={v => upd('rj', v)} color={C.sp2} />
          <SandSlider label="carry. capacity Kj" symbol="Kj" value={p.Kj} min={20} max={200} step={5} onChange={v => upd('Kj', v)} color={C.sp2} />
          <Label style={{ marginTop: 8 }}>Competition</Label>
          <SandSlider label="α (j's effect on i)" symbol="α" value={p.alpha} min={0.1} max={2.5} step={0.05} onChange={v => upd('alpha', v)} color={C.gold} />
          <SandSlider label="β (i's effect on j)" symbol="β" value={p.beta} min={0.1} max={2.5} step={0.05} onChange={v => upd('beta', v)} color={C.gold} />
        </Panel>
        <button onClick={() => resetRun(p)}
          style={{ fontFamily: F.mono, fontSize: 11, letterSpacing: 2, padding: '8px',
            border: `1px solid ${C.gold}`, borderRadius: 4, background: C.gold + '22', color: C.gold, cursor: 'pointer' }}>
          ↺ RESET
        </button>
        <Panel>
          <Label>Isocline conditions</Label>
          <div style={{ fontFamily: F.mono, fontSize: 10, color: C.textDim, lineHeight: 1.8 }}>
            <div style={{ color: Ki > Kj / beta ? C.gold : C.textDim }}>Ki {Ki > Kj / beta ? '>' : '<'} Kj/β = {(Kj / beta).toFixed(0)}</div>
            <div style={{ color: Kj > Ki / alpha ? C.gold : C.textDim }}>Kj {Kj > Ki / alpha ? '>' : '<'} Ki/α = {(Ki / alpha).toFixed(0)}</div>
          </div>
        </Panel>
      </div>

      {/* graphs */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <Panel>
          <Label>Population dynamics</Label>
          <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
            <rect width={W} height={H} fill={C.panel2} rx={4} />
            {tks.map(({ y, v }) => (
              <g key={v}>
                <line x1={pl} x2={pl + iw} y1={y} y2={y} stroke={C.border} strokeWidth={0.4} opacity={0.5} />
                <text x={pl - 3} y={y + 3} textAnchor="end" fontSize={7} fill={C.textDim} fontFamily={F.mono}>{v}</text>
              </g>
            ))}
            {/* Ki, Kj lines */}
            <line x1={pl} x2={pl + iw} y1={tY(Ki)} y2={tY(Ki)} stroke={C.sp1} strokeWidth={0.8} strokeDasharray="3 3" opacity={0.4} />
            <line x1={pl} x2={pl + iw} y1={tY(Kj)} y2={tY(Kj)} stroke={C.sp2} strokeWidth={0.8} strokeDasharray="3 3" opacity={0.4} />
            <path d={pathI} fill="none" stroke={C.sp1} strokeWidth={1.8} />
            <path d={pathJ} fill="none" stroke={C.sp2} strokeWidth={1.8} strokeDasharray="6 3" />
            <line x1={pl} x2={pl} y1={pt} y2={pt + ih} stroke={C.borderBright} strokeWidth={1} />
            <line x1={pl} x2={pl + iw} y1={pt + ih} y2={pt + ih} stroke={C.borderBright} strokeWidth={1} />
            <text x={pl + 8} y={pt + 10} fontSize={9} fill={C.sp1} fontFamily={F.mono}>Sp i</text>
            <text x={pl + 32} y={pt + 10} fontSize={9} fill={C.sp2} fontFamily={F.mono}>Sp j ---</text>
            <text x={W / 2} y={H - 4} textAnchor="middle" fontSize={8} fill={C.textDim} fontFamily={F.mono}>time →</text>
          </svg>
        </Panel>
        <Panel>
          <Label>Phase portrait (isoclines)</Label>
          <svg width={PW} height={PH} viewBox={`0 0 ${PW} ${PH}`}>
            <rect width={PW} height={PH} fill={C.panel2} rx={4} />
            {/* sp i isocline: at Nj=0: Ni=Ki; at Ni=0: Nj=Ki/alpha */}
            <line x1={ppx(0)} y1={ppy(Ki / p.alpha)} x2={ppx(Ki)} y2={ppy(0)} stroke={C.sp1} strokeWidth={1.5} />
            {/* sp j isocline: at Ni=0: Nj=Kj; at Nj=0: Ni=Kj/beta */}
            <line x1={ppx(Kj / p.beta)} y1={ppy(0)} x2={ppx(0)} y2={ppy(Kj)} stroke={C.sp2} strokeWidth={1.5} strokeDasharray="5 3" />
            {/* trajectory */}
            {ppPath && <path d={ppPath} fill="none" stroke={C.gold} strokeWidth={1.2} opacity={0.7} />}
            {/* current point */}
            {history.length > 0 && <circle cx={ppx(history[history.length - 1].Ni)} cy={ppy(history[history.length - 1].Nj)} r={4} fill={C.gold} />}
            <line x1={ppl} x2={ppl} y1={ppt} y2={ppt + pih} stroke={C.borderBright} strokeWidth={1} />
            <line x1={ppl} x2={ppl + piw} y1={ppt + pih} y2={ppt + pih} stroke={C.borderBright} strokeWidth={1} />
            <text x={PW / 2} y={PH - 5} textAnchor="middle" fontSize={8} fill={C.textDim} fontFamily={F.mono}>Ni →</text>
            <text x={9} y={PH / 2} textAnchor="middle" fontSize={8} fill={C.textDim} fontFamily={F.mono} transform={`rotate(-90,9,${PH / 2})`}>Nj →</text>
          </svg>
        </Panel>
      </div>
    </div>
  );
}

// ── TILMAN SIMULATOR ────────────────────────────────────────────────────────
function computeRstar(K, m, r) { return K * m / (r - m); }

function stepSingleResource({ N1, N2, R, params }) {
  const { r1, r2, m1, m2, K1, K2, c1, c2, S, a, dt = 0.05 } = params;
  const f1 = R / (R + K1), f2 = R / (R + K2);
  const dN1 = N1 * (r1 * f1 - m1), dN2 = N2 * (r2 * f2 - m2);
  const dR = a * (S - R) - c1 * N1 * f1 - c2 * N2 * f2;
  return { N1: Math.max(0, N1 + dN1 * dt), N2: Math.max(0, N2 + dN2 * dt), R: Math.max(0, R + dR * dt) };
}

function stepTwoResource({ N1, N2, R1, R2, params }) {
  const { r1, r2, m1, m2, K1a, K1b, K2a, K2b, c1a, c1b, c2a, c2b, S1, S2, a, dt = 0.05 } = params;
  const g1 = Math.min(R1 / (R1 + K1a), R2 / (R2 + K1b));
  const g2 = Math.min(R1 / (R1 + K2a), R2 / (R2 + K2b));
  const lim1byR1 = R1 / (R1 + K1a) <= R2 / (R2 + K1b);
  const lim2byR1 = R1 / (R1 + K2a) <= R2 / (R2 + K2b);
  const dR1 = a * (S1 - R1) - N1 * (lim1byR1 ? c1a : 0) - N2 * (lim2byR1 ? c2a : 0);
  const dR2 = a * (S2 - R2) - N1 * (!lim1byR1 ? c1b : 0) - N2 * (!lim2byR1 ? c2b : 0);
  return { N1: Math.max(0, N1 + (r1 * g1 - m1) * N1 * dt), N2: Math.max(0, N2 + (r2 * g2 - m2) * N2 * dt), R1: Math.max(0, R1 + dR1 * dt), R2: Math.max(0, R2 + dR2 * dt) };
}

function TilmanSimulatorTab() {
  const [mode, setMode] = useState('single');
  const [sr, setSr] = useState({ r1: 0.8, r2: 0.6, m1: 0.2, m2: 0.2, K1: 15, K2: 30, c1: 0.1, c2: 0.1, S: 80, a: 0.3 });
  const [tr, setTr] = useState({ r1: 1.0, r2: 1.0, m1: 0.2, m2: 0.2, K1a: 20, K1b: 60, K2a: 50, K2b: 25, c1a: 0.2, c1b: 0.1, c2a: 0.1, c2b: 0.2, S1: 80, S2: 80, a: 0.3 });
  const [history, setHistory] = useState([]);
  const stateRef = useRef(null);
  const pRef = useRef(null);
  const modeRef = useRef(mode);
  const tickRef = useRef(null);

  const resetRun = useCallback((newMode, newP) => {
    clearTimeout(tickRef.current);
    modeRef.current = newMode;
    stateRef.current = newMode === 'single' ? { N1: 10, N2: 10, R: newP.S * 0.8 } : { N1: 10, N2: 10, R1: newP.S1 * 0.8, R2: newP.S2 * 0.8 };
    pRef.current = newP;
    setHistory([]);
    const tick = () => {
      let s = stateRef.current;
      for (let i = 0; i < 4; i++) {
        s = modeRef.current === 'single' ? stepSingleResource({ ...s, params: pRef.current }) : stepTwoResource({ ...s, params: pRef.current });
        ['N1', 'N2', 'R', 'R1', 'R2'].forEach(k => { if (s[k] !== undefined && s[k] > 5000) s[k] = 5000; });
      }
      stateRef.current = s;
      setHistory(prev => { const n = [...prev, { ...s }]; return n.length > 400 ? n.slice(-400) : n; });
      tickRef.current = setTimeout(tick, 50);
    };
    tick();
  }, []);

  useEffect(() => { resetRun(mode, mode === 'single' ? sr : tr); return () => clearTimeout(tickRef.current); }, []);

  const updSr = (k, v) => { const p = { ...sr, [k]: v }; setSr(p); pRef.current = p; };
  const updTr = (k, v) => { const p = { ...tr, [k]: v }; setTr(p); pRef.current = p; };

  const Rs1 = computeRstar(sr.K1, sr.m1, sr.r1), Rs2 = computeRstar(sr.K2, sr.m2, sr.r2);
  const winner1r = Rs1 < Rs2 ? 'Species 1' : Rs1 > Rs2 ? 'Species 2' : 'Tie';

  const W = 340, H = 120, pl = 32, pr = 8, pt = 8, pb = 18;
  const iw = W - pl - pr, ih = H - pt - pb;
  const maxN = Math.max(...history.map(h => Math.max(h.N1 || 0, h.N2 || 0)), 10);
  const maxR = mode === 'single' ? Math.max(...history.map(h => h.R || 0), sr.S, 5) : Math.max(...history.map(h => Math.max(h.R1 || 0, h.R2 || 0)), tr.S1, 5);
  const tX = i => pl + (i / Math.max(history.length - 1, 1)) * iw;
  const tYn = v => pt + ih - clamp(v / maxN, 0, 1) * ih;
  const tYr = v => pt + ih - clamp(v / maxR, 0, 1) * ih;
  const pathN1 = history.map((h, i) => `${i === 0 ? 'M' : 'L'}${tX(i).toFixed(1)},${tYn(h.N1 || 0).toFixed(1)}`).join(' ');
  const pathN2 = history.map((h, i) => `${i === 0 ? 'M' : 'L'}${tX(i).toFixed(1)},${tYn(h.N2 || 0).toFixed(1)}`).join(' ');
  const pathR = history.map((h, i) => `${i === 0 ? 'M' : 'L'}${tX(i).toFixed(1)},${tYr(h.R || 0).toFixed(1)}`).join(' ');
  const pathR1 = history.map((h, i) => `${i === 0 ? 'M' : 'L'}${tX(i).toFixed(1)},${tYr(h.R1 || 0).toFixed(1)}`).join(' ');
  const pathR2 = history.map((h, i) => `${i === 0 ? 'M' : 'L'}${tX(i).toFixed(1)},${tYr(h.R2 || 0).toFixed(1)}`).join(' ');
  const tks = [0, 0.5, 1].map(f => ({ y: pt + ih - f * ih, vN: Math.round(f * maxN), vR: Math.round(f * maxR) }));

  return (
    <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, minWidth: 200, flex: '0 0 200px' }}>
        <div style={{ display: 'flex', gap: 4 }}>
          {[['single', '1 Resource'], ['two', '2 Resources']].map(([k, lbl]) => (
            <button key={k} onClick={() => { setMode(k); resetRun(k, k === 'single' ? sr : tr); }}
              style={{ flex: 1, fontFamily: F.mono, fontSize: 10, letterSpacing: 1, padding: '6px 4px',
                border: `1px solid ${mode === k ? C.gold : C.border}`, borderRadius: 4,
                background: mode === k ? C.gold + '22' : 'transparent', color: mode === k ? C.gold : C.textDim, cursor: 'pointer' }}>
              {lbl}
            </button>
          ))}
        </div>
        {mode === 'single' && (
          <Panel>
            {isFinite(Rs1) && Rs1 > 0 && <div style={{ fontFamily: F.mono, fontSize: 11, color: C.textMid, marginBottom: 8, padding: '4px 8px', background: C.panel2, borderRadius: 4 }}>
              <span style={{ color: C.sp1 }}>R*₁={Rs1.toFixed(1)}</span>  <span style={{ color: C.sp2 }}>R*₂={Rs2.toFixed(1)}</span>  <span style={{ color: C.gold }}>→{winner1r}</span>
            </div>}
            <Label>Species 1 <span style={{ color: C.sp1 }}>●</span></Label>
            <SandSlider label="max growth r₁" symbol="r₁" value={sr.r1} min={0.1} max={2} step={0.05} onChange={v => updSr('r1', v)} color={C.sp1} />
            <SandSlider label="mortality m₁" symbol="m₁" value={sr.m1} min={0.01} max={0.5} step={0.01} onChange={v => updSr('m1', v)} color={C.sp1} />
            <SandSlider label="half-sat K₁" symbol="K₁" value={sr.K1} min={1} max={80} step={1} onChange={v => updSr('K1', v)} color={C.sp1} />
            <Label style={{ marginTop: 8 }}>Species 2 <span style={{ color: C.sp2 }}>●</span></Label>
            <SandSlider label="max growth r₂" symbol="r₂" value={sr.r2} min={0.1} max={2} step={0.05} onChange={v => updSr('r2', v)} color={C.sp2} />
            <SandSlider label="mortality m₂" symbol="m₂" value={sr.m2} min={0.01} max={0.5} step={0.01} onChange={v => updSr('m2', v)} color={C.sp2} />
            <SandSlider label="half-sat K₂" symbol="K₂" value={sr.K2} min={1} max={80} step={1} onChange={v => updSr('K2', v)} color={C.sp2} />
            <Label style={{ marginTop: 8 }}>Resource</Label>
            <SandSlider label="supply S" symbol="S" value={sr.S} min={10} max={200} step={5} onChange={v => updSr('S', v)} color={C.r1} />
            <SandSlider label="turnover a" symbol="a" value={sr.a} min={0.05} max={1} step={0.05} onChange={v => updSr('a', v)} color={C.r1} />
          </Panel>
        )}
        {mode === 'two' && (
          <Panel>
            <Label>Species 1 <span style={{ color: C.sp1 }}>●</span></Label>
            <SandSlider label="R1 half-sat" symbol="K1a" value={tr.K1a} min={1} max={80} step={1} onChange={v => updTr('K1a', v)} color={C.sp1} />
            <SandSlider label="R2 half-sat" symbol="K1b" value={tr.K1b} min={1} max={80} step={1} onChange={v => updTr('K1b', v)} color={C.sp1} />
            <Label style={{ marginTop: 8 }}>Species 2 <span style={{ color: C.sp2 }}>●</span></Label>
            <SandSlider label="R1 half-sat" symbol="K2a" value={tr.K2a} min={1} max={80} step={1} onChange={v => updTr('K2a', v)} color={C.sp2} />
            <SandSlider label="R2 half-sat" symbol="K2b" value={tr.K2b} min={1} max={80} step={1} onChange={v => updTr('K2b', v)} color={C.sp2} />
            <Label style={{ marginTop: 8 }}>Resources</Label>
            <SandSlider label="Supply R1" symbol="S1" value={tr.S1} min={10} max={150} step={5} onChange={v => updTr('S1', v)} color={C.r1} />
            <SandSlider label="Supply R2" symbol="S2" value={tr.S2} min={10} max={150} step={5} onChange={v => updTr('S2', v)} color={C.r2} />
          </Panel>
        )}
        <button onClick={() => resetRun(mode, mode === 'single' ? sr : tr)}
          style={{ fontFamily: F.mono, fontSize: 11, letterSpacing: 2, padding: '8px', border: `1px solid ${C.gold}`, borderRadius: 4, background: C.gold + '22', color: C.gold, cursor: 'pointer' }}>↺ RESET</button>
      </div>

      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 10 }}>
        {[{ label: 'Populations', paths: [[pathN1, C.sp1, 'Sp1', ''], [pathN2, C.sp2, 'Sp2', '6 3']], ticks: tks.map(t => ({ ...t, v: t.vN })), rlines: mode === 'single' && isFinite(Rs1) && Rs1 > 0 ? [[Rs1, maxN, C.sp1], [Rs2, maxN, C.sp2]] : [] },
          { label: 'Resources', paths: mode === 'single' ? [[pathR, C.r1, 'R', '']] : [[pathR1, C.r1, 'R1', ''], [pathR2, C.r2, 'R2', '6 3']], ticks: tks.map(t => ({ ...t, v: t.vR })), rlines: [] }
        ].map(({ label, paths, ticks, rlines }) => (
          <Panel key={label}>
            <Label>{label}</Label>
            <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
              <rect width={W} height={H} fill={C.panel2} rx={4} />
              {ticks.map(({ y, v }) => (
                <g key={y}><line x1={pl} x2={pl + iw} y1={y} y2={y} stroke={C.border} strokeWidth={0.4} opacity={0.5} />
                  <text x={pl - 3} y={y + 3} textAnchor="end" fontSize={7} fill={C.textDim} fontFamily={F.mono}>{v}</text></g>
              ))}
              {rlines.map(([val, mx, col]) => val > 0 && val < mx && (
                <line key={val} x1={pl} x2={pl + iw} y1={pt + ih - clamp(val / mx, 0, 1) * ih} y2={pt + ih - clamp(val / mx, 0, 1) * ih} stroke={col} strokeWidth={1} strokeDasharray="4 3" opacity={0.5} />
              ))}
              {paths.map(([path, col, lbl, dash], idx) => (
                <g key={lbl}>
                  <path d={path} fill="none" stroke={col} strokeWidth={1.8} strokeDasharray={dash} />
                  <text x={pl + 6 + idx * 36} y={pt + 10} fontSize={9} fill={col} fontFamily={F.mono}>{lbl}{dash ? ' ---' : ''}</text>
                </g>
              ))}
              <line x1={pl} x2={pl} y1={pt} y2={pt + ih} stroke={C.borderBright} strokeWidth={1} />
              <line x1={pl} x2={pl + iw} y1={pt + ih} y2={pt + ih} stroke={C.borderBright} strokeWidth={1} />
              <text x={W / 2} y={H - 4} textAnchor="middle" fontSize={8} fill={C.textDim} fontFamily={F.mono}>time →</text>
            </svg>
          </Panel>
        ))}
      </div>
    </div>
  );
}

// ── QUIZ ────────────────────────────────────────────────────────────────────
const QUIZ = [
  {
    type: 'mc',
    q: "In a Lotka-Volterra competition system, Ki = 150, Kj = 80, α = 0.7, β = 1.3. What is the outcome?",
    opts: [
      "Stable coexistence — both conditions Ki < Kj/β and Kj < Ki/α are met",
      "Species i wins — Ki > Kj/β and Kj < Ki/α",
      "Unstable equilibrium — priority effect determines winner",
      "Species j wins — Kj > Ki/α and Ki < Kj/β",
    ],
    ans: 1,
    exp: "Check: Kj/β = 80/1.3 = 61.5 < Ki (150) ✓. Ki/α = 150/0.7 = 214 > Kj (80) ✓. Both conditions for sp i winning are met. Species i's isocline is always above species j's — i reduces resources below j's threshold.",
  },
  {
    type: 'mc',
    q: "What does stable coexistence require in the Lotka-Volterra competition model?",
    opts: [
      "Each species must grow faster than the other (ri > rj and rj > ri)",
      "Interspecific competition must be stronger than intraspecific competition for both species",
      "Intraspecific competition must be stronger than interspecific competition for both species",
      "The two carrying capacities must be equal (Ki = Kj)",
    ],
    ans: 2,
    exp: "Stable coexistence requires Ki < Kj/β and Kj < Ki/α — both species limit themselves more than they limit each other. K captures intraspecific competition; K/coefficient captures interspecific. When a species becomes rare, reduced intraspecific competition allows recovery — classic negative frequency dependence.",
  },
  {
    type: 'mc',
    q: "In Tilman's R* model, Species A has K=10, m=0.2, r=0.8. Species B has K=30, m=0.1, r=0.9. Who wins?",
    opts: [
      "Species A wins — lower K means higher resource affinity",
      "Species B wins — lower mortality gives lower R*",
      "Species A wins — lower R* (R*A = 3.3 < R*B = 3.75)",
      "Species B wins — higher maximum growth rate r=0.9",
    ],
    ans: 2,
    exp: "R*A = KA·mA/(rA−mA) = 10·0.2/(0.8−0.2) = 3.33. R*B = 30·0.1/(0.9−0.1) = 3.75. Species A has lower R* and wins. Lower K and higher r both contribute — the formula combines them. Maximum growth rate alone doesn't determine competitive ability.",
  },
  {
    type: 'mc',
    q: "Two prey species share a predator. Prey 1 has high intrinsic growth rate r. Prey 2 has low attack rate α from the predator. Which statement best describes apparent competition?",
    opts: [
      "Prey 1 always wins because higher r means it can sustain higher predator densities (P*)",
      "Prey 2 always wins because lower attack rate means it sustains higher predator densities (P*)",
      "The winner depends on both r and α — the species that sustains higher predator density (P*) excludes the other",
      "Apparent competition cannot lead to exclusion — both species always coexist",
    ],
    ans: 2,
    exp: "P* (analogous to R* but for predators) depends on both growth rate and vulnerability. High r and low α both increase P*. The prey species that maintains positive growth at higher predator density (higher P*) is the dominant — it raises predator density above the other species' tolerance threshold.",
  },
  {
    type: 'explore_r',
    q: "Drag the mortality slider. At what point does Species 1 start losing to Species 2?",
    instruction: "Increase m₁ and watch R*₁ — when does R*₁ exceed R*₂?",
    param: 'm1', label: 'Mortality m₁', min: 0.05, max: 0.55, step: 0.01, init: 0.15,
    baseParams: { r1: 1.0, r2: 0.8, m2: 0.2, K1: 20, K2: 30 },
    opts: [
      "m₁ ≈ 0.2 — R*₁ exceeds R*₂ when mortality matches Species 2's rate",
      "m₁ ≈ 0.35 — when mortality raises R*₁ above R*₂, Species 2 wins",
      "Never — Species 1 always wins regardless of mortality",
      "Immediately — any mortality increase causes Species 1 to lose",
    ],
    ans: 1,
    exp: "R*₂ = 30·0.2/(0.8−0.2) = 10. R*₁ = 20·m₁/(1−m₁). Setting R*₁ = 10: 20m = 10−10m → 30m = 10 → m ≈ 0.33. Around m₁ ≈ 0.33–0.35, the crossover occurs. Mortality is the key driver of competitive ability — higher mortality demands richer resources to break even.",
  },
  {
    type: 'mc',
    q: "Gilpin & Ayala (1973) found that Drosophila competition isoclines were curved, not straight. This means:",
    opts: [
      "The LV model is completely wrong and should be abandoned",
      "Competition coefficients α and β change with density — per capita effects are not constant",
      "The species always coexist because nonlinear isoclines prevent competitive exclusion",
      "Carrying capacities K are not constant but vary with competitor density",
    ],
    ans: 1,
    exp: "Curved isoclines mean that per capita competitive effects are density-dependent — the θ-logistic extension captures this with one extra parameter. The LV model remains the canonical framework; Gilpin & Ayala showed how a small relaxation of the linearity assumption fits data much better, without abandoning the core LV logic.",
  },
  {
    type: 'mc',
    q: "For stable coexistence on two essential resources (Tilman), which condition is required?",
    opts: [
      "Each species must consume more of the resource that limits the OTHER species",
      "Both species must have identical ZNGI corner values",
      "Each species must consume more of the resource that limits ITS OWN growth",
      "The supply point must lie below both ZNGI corners",
    ],
    ans: 2,
    exp: "Each species must consume proportionally more of its own limiting resource. This generates intraspecific > interspecific negative density dependence: when a species is rare, it recovers because it depleted less of the resource limiting the other species. If each species consumed more of what limits the OTHER, the equilibrium is unstable — any perturbation drives one species to extinction.",
  },
  {
    type: 'drag',
    q: "Match each concept to its correct description:",
    pairs: [
      { term: "Exploitative competition", match: "Indirect — species compete by depleting shared resources" },
      { term: "Interference competition", match: "Direct — organisms interact physically or chemically" },
      { term: "Apparent competition", match: "Negative indirect effect mediated by a shared predator" },
      { term: "θ (theta) in Gilpin-Ayala", match: "Parameter controlling asymmetry of density-dependent growth" },
      { term: "P* (predator threshold)", match: "Max predator density a prey species can sustain at equilibrium" },
    ],
    exp: "Exploitative and interference competition are Schoener's classic distinction. Apparent competition (Holt 1977) mimics resource competition but operates through predator dynamics. θ captures nonlinearity in single-species growth curves. P* is the apparent competition analogue of R* — the species with highest P* dominates.",
  },
];

// quiz reducer
const qInit = { current: 0, score: 0, done: [], selected: null, revealed: false };
function qReducer(state, action) {
  const total = QUIZ.length;
  switch (action.type) {
    case 'SELECT': return { ...state, selected: action.i };
    case 'REVEAL': { if (state.selected === null) return state; const correct = state.selected === QUIZ[state.current].ans; const already = state.done.includes(state.current); return { ...state, revealed: true, score: (!already && correct) ? state.score + 1 : state.score, done: already ? state.done : [...state.done, state.current] }; }
    case 'NEXT': { const already = state.done.includes(state.current); const newDone = already ? state.done : [...state.done, state.current]; const newScore = (!already && action.correct) ? state.score + 1 : state.score; return { ...state, score: newScore, done: newDone, current: newDone.length >= total ? state.current : Math.min(state.current + 1, total - 1), selected: null, revealed: false }; }
    case 'GOTO': return { ...state, current: action.i, selected: null, revealed: false };
    case 'RESTART': return qInit;
    default: return state;
  }
}

function MCQuestion({ item, state, dispatch }) {
  const { selected, revealed } = state;
  const isCorrect = selected === item.ans;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ fontFamily: F.mono, fontSize: 12, color: C.textBright, lineHeight: 1.7 }}>{item.q}</div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
        {item.opts.map((opt, i) => {
          let bg = C.panel, border = C.border, col = C.textMid;
          if (selected === i && !revealed) { bg = C.panel2; border = C.gold; col = C.gold; }
          if (revealed && i === item.ans) { bg = '#1a1a08'; border = C.gold; col = C.textBright; }
          if (revealed && selected === i && i !== item.ans) { bg = '#1a0808'; border = C.amber; col = C.amber; }
          return (<div key={i} onClick={() => !revealed && dispatch({ type: 'SELECT', i })}
            style={{ padding: '8px 12px', background: bg, border: `1px solid ${border}`, borderRadius: 5, cursor: revealed ? 'default' : 'pointer', color: col, fontFamily: F.mono, fontSize: 12, transition: 'all 0.15s' }}>
            <span style={{ opacity: 0.5, marginRight: 8 }}>{String.fromCharCode(65 + i)}.</span>{opt}</div>);
        })}
      </div>
      {!revealed
        ? <button onClick={() => dispatch({ type: 'REVEAL' })} disabled={selected === null}
            style={{ alignSelf: 'flex-start', padding: '7px 18px', fontFamily: F.mono, fontSize: 11, background: selected !== null ? C.gold + '22' : 'transparent', border: `1px solid ${selected !== null ? C.gold : C.border}`, borderRadius: 4, color: selected !== null ? C.gold : C.textDim, cursor: selected !== null ? 'pointer' : 'not-allowed' }}>CHECK →</button>
        : <div>
            <Panel style={{ borderColor: isCorrect ? C.gold : C.amber, marginBottom: 8 }}>
              <div style={{ fontFamily: F.mono, fontSize: 11, color: isCorrect ? C.gold : C.amber, marginBottom: 4 }}>{isCorrect ? '✓ CORRECT' : '✗ INCORRECT'}</div>
              <p style={{ fontFamily: F.mono, fontSize: 11, color: C.textMid, lineHeight: 1.7, margin: 0 }}>{item.exp}</p>
            </Panel>
            <button onClick={() => dispatch({ type: 'NEXT', correct: isCorrect })}
              style={{ padding: '7px 18px', fontFamily: F.mono, fontSize: 11, background: C.gold + '22', border: `1px solid ${C.gold}`, borderRadius: 4, color: C.gold, cursor: 'pointer' }}>NEXT →</button>
          </div>}
    </div>
  );
}

function ExploreRQuestion({ item, onComplete }) {
  const [val, setVal] = useState(item.init);
  const [selected, setSelected] = useState(null);
  const [revealed, setRevealed] = useState(false);
  const p = { ...item.baseParams, [item.param]: val };
  const Rs1 = computeRstar(p.K1, p.m1 ?? val, p.r1 ?? 1.0);
  const Rs2 = computeRstar(p.K2, p.m2, p.r2);
  const isCorrect = selected === item.ans;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ padding: '6px 12px', background: C.panel2, border: `1px solid ${C.border}`, borderRadius: 5, fontFamily: F.mono, fontSize: 11, color: C.textMid }}>🎛 {item.instruction}</div>
      <Panel>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
          <span style={{ fontFamily: F.mono, fontSize: 11, color: C.textDim, minWidth: 130 }}>{item.label}</span>
          <input type="range" min={item.min} max={item.max} step={item.step} value={val} onChange={e => setVal(parseFloat(e.target.value))} style={{ flex: 1, accentColor: C.gold }} />
          <span style={{ fontFamily: F.mono, fontSize: 13, color: C.gold, minWidth: 36, textAlign: 'right' }}>{val.toFixed(2)}</span>
        </div>
        <div style={{ display: 'flex', gap: 16, fontFamily: F.mono, fontSize: 12 }}>
          <span style={{ color: C.sp1 }}>R*₁ = {isFinite(Rs1) && Rs1 > 0 ? Rs1.toFixed(2) : '∞'}</span>
          <span style={{ color: C.sp2 }}>R*₂ = {Rs2.toFixed(2)}</span>
          <span style={{ color: C.gold }}>Winner: {Rs1 < Rs2 ? 'Sp1' : Rs1 > Rs2 ? 'Sp2' : 'tie'}</span>
        </div>
      </Panel>
      <div style={{ fontFamily: F.mono, fontSize: 12, color: C.textBright, lineHeight: 1.7 }}>{item.q}</div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
        {item.opts.map((opt, i) => {
          let bg = C.panel, border = C.border, col = C.textMid;
          if (selected === i && !revealed) { bg = C.panel2; border = C.gold; col = C.gold; }
          if (revealed && i === item.ans) { bg = '#1a1a08'; border = C.gold; col = C.textBright; }
          if (revealed && selected === i && i !== item.ans) { bg = '#1a0808'; border = C.amber; col = C.amber; }
          return (<div key={i} onClick={() => !revealed && setSelected(i)}
            style={{ padding: '8px 12px', background: bg, border: `1px solid ${border}`, borderRadius: 5, cursor: revealed ? 'default' : 'pointer', color: col, fontFamily: F.mono, fontSize: 12, transition: 'all 0.15s' }}>
            <span style={{ opacity: 0.5, marginRight: 8 }}>{String.fromCharCode(65 + i)}.</span>{opt}</div>);
        })}
      </div>
      {!revealed
        ? <button onClick={() => selected !== null && setRevealed(true)} disabled={selected === null}
            style={{ alignSelf: 'flex-start', padding: '7px 18px', fontFamily: F.mono, fontSize: 11, background: selected !== null ? C.gold + '22' : 'transparent', border: `1px solid ${selected !== null ? C.gold : C.border}`, borderRadius: 4, color: selected !== null ? C.gold : C.textDim, cursor: selected !== null ? 'pointer' : 'not-allowed' }}>CHECK →</button>
        : <div>
            <Panel style={{ borderColor: isCorrect ? C.gold : C.amber, marginBottom: 8 }}>
              <div style={{ fontFamily: F.mono, fontSize: 11, color: isCorrect ? C.gold : C.amber, marginBottom: 4 }}>{isCorrect ? '✓ CORRECT' : '✗ INCORRECT'}</div>
              <p style={{ fontFamily: F.mono, fontSize: 11, color: C.textMid, lineHeight: 1.7, margin: 0 }}>{item.exp}</p>
            </Panel>
            <button onClick={() => onComplete(isCorrect)} style={{ padding: '7px 18px', fontFamily: F.mono, fontSize: 11, background: C.gold + '22', border: `1px solid ${C.gold}`, borderRadius: 4, color: C.gold, cursor: 'pointer' }}>NEXT →</button>
          </div>}
    </div>
  );
}

function DragQuestion({ item, onComplete }) {
  const [slots, setSlots] = useState(() => { const s = {}; item.pairs.forEach((_, i) => { s[i] = null; }); return s; });
  const [dragging, setDragging] = useState(null);
  const [submitted, setSubmitted] = useState(false);
  if (!item.pairs) return null;
  const unplaced = item.pairs.map((p, i) => ({ ...p, i })).filter(p => !Object.values(slots).includes(p.i));
  const correct = submitted && item.pairs.every((_, i) => slots[i] === i);
  const allFilled = Object.values(slots).every(v => v !== null);
  const handleDrop = (slotIdx, termIdx) => {
    setSlots(prev => { const next = { ...prev }; Object.entries(next).forEach(([k, v]) => { if (v === termIdx) next[k] = null; }); next[slotIdx] = termIdx; return next; });
  };
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ fontFamily: F.mono, fontSize: 11, color: C.textMid, letterSpacing: 2 }}>DRAG TO MATCH</div>
      <div style={{ fontFamily: F.mono, fontSize: 12, color: C.textBright, lineHeight: 1.7 }}>{item.q}</div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        {unplaced.map(p => (
          <div key={p.i} draggable onDragStart={() => setDragging(p.i)} onDragEnd={() => setDragging(null)}
            style={{ padding: '5px 10px', background: C.panel2, border: `1px solid ${C.gold}`, borderRadius: 4, color: C.gold, fontSize: 11, fontFamily: F.mono, cursor: 'grab' }}>{p.term}</div>
        ))}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {item.pairs.map((p, slotIdx) => {
          const placed = (slots[slotIdx] !== null && item.pairs[slots[slotIdx]]) ? item.pairs[slots[slotIdx]] : null;
          const ok = submitted && slots[slotIdx] === slotIdx;
          const bad = submitted && slots[slotIdx] !== null && slots[slotIdx] !== slotIdx;
          return (
            <div key={slotIdx} onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); if (dragging !== null) handleDrop(slotIdx, dragging); }}
              style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, alignItems: 'center' }}>
              <div style={{ padding: '6px 10px', background: C.panel, border: `1px solid ${C.border}`, borderRadius: 4, fontSize: 11, color: C.textMid, fontFamily: F.mono }}>{p.match}</div>
              <div style={{ minHeight: 30, padding: '4px 8px', background: placed ? (ok ? '#1a1a08' : bad ? '#1a0808' : C.panel2) : C.panel, border: `1px dashed ${placed ? (ok ? C.gold : bad ? C.amber : C.sand) : C.border}`, borderRadius: 4, display: 'flex', alignItems: 'center', color: ok ? C.gold : bad ? C.amber : C.sand, fontSize: 11, fontFamily: F.mono }}>
                {placed ? placed.term : <span style={{ color: C.textDim, fontSize: 10 }}>drop here</span>}
              </div>
            </div>
          );
        })}
      </div>
      {!submitted
        ? <button onClick={() => setSubmitted(true)} disabled={!allFilled}
            style={{ alignSelf: 'flex-start', padding: '7px 18px', fontFamily: F.mono, fontSize: 11, background: allFilled ? C.gold + '22' : 'transparent', border: `1px solid ${allFilled ? C.gold : C.border}`, borderRadius: 4, color: allFilled ? C.gold : C.textDim, cursor: allFilled ? 'pointer' : 'not-allowed' }}>CHECK MATCHES →</button>
        : <div>
            <Panel style={{ borderColor: correct ? C.gold : C.amber, marginBottom: 8 }}>
              <div style={{ fontFamily: F.mono, fontSize: 11, color: correct ? C.gold : C.amber, marginBottom: 4 }}>{correct ? '✓ PERFECT MATCH' : '✗ NOT QUITE'}</div>
              <p style={{ fontFamily: F.mono, fontSize: 11, color: C.textMid, lineHeight: 1.7, margin: 0 }}>{item.exp}</p>
            </Panel>
            <button onClick={() => onComplete(correct)} style={{ padding: '7px 18px', fontFamily: F.mono, fontSize: 11, background: C.gold + '22', border: `1px solid ${C.gold}`, borderRadius: 4, color: C.gold, cursor: 'pointer' }}>NEXT →</button>
          </div>}
    </div>
  );
}

function QuizTab() {
  const [state, dispatch] = useReducer(qReducer, qInit);
  const { current, score, done, selected, revealed } = state;
  const total = QUIZ.length;
  const allDone = done.length >= total;
  const item = QUIZ[Math.min(current, total - 1)];
  const typeColor = t => t === 'drag' ? C.sand : t === 'explore_r' ? C.amber : C.gold;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <div style={{ flex: 1, display: 'flex', gap: 3 }}>
          {QUIZ.map((it, i) => {
            const col = typeColor(it.type);
            return <div key={i} onClick={() => dispatch({ type: 'GOTO', i })}
              style={{ flex: 1, height: 5, borderRadius: 2, cursor: 'pointer', transition: 'all 0.3s', background: done.includes(i) ? col : i === current ? col + '88' : C.border, boxShadow: done.includes(i) ? `0 0 5px ${col}` : 'none' }} />;
          })}
        </div>
        <span style={{ fontFamily: F.mono, fontSize: 11, color: C.textMid, whiteSpace: 'nowrap' }}>
          {score}/{total} · {done.length > 0 ? Math.round(score / done.length * 100) : 0}% accuracy
        </span>
      </div>
      <div style={{ display: 'flex', gap: 10, fontFamily: F.mono, fontSize: 11, color: C.textMid }}>
        <span><span style={{ color: C.gold }}>■</span> Multiple choice</span>
        <span><span style={{ color: C.amber }}>■</span> Explore</span>
        <span><span style={{ color: C.sand }}>■</span> Drag & drop</span>
      </div>
      {allDone ? (
        <Panel style={{ textAlign: 'center', borderColor: C.gold, padding: '32px' }}>
          <div style={{ fontFamily: F.display, fontSize: 28, color: C.gold, marginBottom: 8, fontStyle: 'italic' }}>Field Notes Complete</div>
          <div style={{ fontFamily: F.mono, fontSize: 14, color: C.textMid, marginBottom: 20 }}>{score}/{total} correct · {Math.round(score / total * 100)}% accuracy</div>
          <button onClick={() => dispatch({ type: 'RESTART' })} style={{ padding: '10px 28px', fontFamily: F.mono, fontSize: 12, letterSpacing: 2, background: C.gold + '22', border: `1px solid ${C.gold}`, borderRadius: 5, color: C.gold, cursor: 'pointer' }}>↺ RESTART</button>
        </Panel>
      ) : (
        <Panel>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <span style={{ fontFamily: F.mono, fontSize: 10, color: C.textDim, letterSpacing: 2 }}>Q{current + 1}/{total}</span>
            <span style={{ fontFamily: F.mono, fontSize: 10, padding: '2px 8px', borderRadius: 3, background: C.panel2, border: `1px solid ${C.border}`, color: typeColor(item.type) }}>
              {item.type === 'drag' ? 'DRAG & DROP' : item.type === 'explore_r' ? 'EXPLORE' : 'MULTIPLE CHOICE'}
            </span>
          </div>
          {item.type === 'mc' && <MCQuestion key={current} item={item} state={state} dispatch={dispatch} />}
          {item.type === 'explore_r' && <ExploreRQuestion key={current} item={item} onComplete={c => dispatch({ type: 'NEXT', correct: c })} />}
          {item.type === 'drag' && <DragQuestion key={current} item={item} onComplete={c => dispatch({ type: 'NEXT', correct: c })} />}
        </Panel>
      )}
    </div>
  );
}

// ── ROOT ───────────────────────────────────────────────────────────────────
export default function App() {
  const [tab, setTab] = useState('theory');
  const tabs = [['theory', 'Theory'], ['lv', 'LV Simulator'], ['tilman', 'Tilman Simulator'], ['quiz', 'Quiz']];

  return (
    <div style={{ minHeight: '100vh', background: C.bg, padding: '16px', fontFamily: F.mono, color: C.textBright, backgroundImage: 'radial-gradient(ellipse at 20% 20%, #2a1a0833 0%, transparent 60%), radial-gradient(ellipse at 80% 80%, #1a0e0422 0%, transparent 60%)' }}>
      <div style={{ marginBottom: 18, borderBottom: `1px solid ${C.border}`, paddingBottom: 14 }}>
        <div style={{ fontFamily: F.mono, fontSize: 10, color: C.textDim, letterSpacing: 4, marginBottom: 4 }}>SPECIES INTERACTIONS II · FIELD NOTES</div>
        <h1 style={{ fontFamily: F.display, fontSize: 26, color: C.textBright, margin: 0, fontStyle: 'italic', fontWeight: 400 }}>Competition — Theory & Models</h1>
        <p style={{ fontFamily: F.mono, fontSize: 11, color: C.textDim, margin: '5px 0 0' }}>Lotka-Volterra · Tilman R* · ZNGI · Apparent competition</p>
      </div>
      <div style={{ display: 'flex', gap: 4, marginBottom: 16, flexWrap: 'wrap' }}>
        {tabs.map(([k, lbl]) => (
          <button key={k} onClick={() => setTab(k)}
            style={{ fontFamily: F.mono, fontSize: 11, letterSpacing: 2, padding: '7px 18px', border: `1px solid ${tab === k ? C.gold : C.border}`, borderRadius: 5, background: tab === k ? C.gold + '22' : 'transparent', color: tab === k ? C.gold : C.textDim, cursor: 'pointer', transition: 'all 0.2s' }}>
            {lbl.toUpperCase()}
          </button>
        ))}
      </div>
      <div style={{ maxWidth: 860, margin: '0 auto' }}>
        {tab === 'theory' && <TheoryTab />}
        {tab === 'lv' && <LVSimulatorTab />}
        {tab === 'tilman' && <TilmanSimulatorTab />}
        {tab === 'quiz' && <QuizTab />}
      </div>
    </div>
  );
}
