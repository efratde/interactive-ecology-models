import { useState, useEffect, useRef, useCallback, useMemo, useReducer } from "react";

// ── simulation engine ──────────────────────────────────────────────────────
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function runLV({ r, a, d, b, N0, P0, K = Infinity, h = 0, steps = 3000, dt = 0.05 }) {
  const Ns = [N0], Ps = [P0];
  let N = N0, P = P0;
  const basicLV = K === Infinity && h === 0; // use symplectic integrator for basic model
  for (let i = 0; i < steps; i++) {
    if (basicLV) {
      // Semi-implicit (symplectic) Euler: update N first, then use new N for dP
      // This preserves the Hamiltonian structure → closed orbits, no energy drift
      const dN = r * N - a * N * P;
      N = Math.max(0, N + dN * dt);
      const dP = b * a * N * P - d * P;   // uses updated N
      P = Math.max(0, P + dP * dt);
    } else {
      // Forward Euler is fine for the extended model (which is dissipative/non-Hamiltonian anyway)
      const feed = h > 0 ? (a * N) / (1 + a * h * N) : a * N;
      const growthFactor = K === Infinity ? 1 : Math.max(0, 1 - N / K);
      const dN = r * N * growthFactor - feed * P;
      const dP = b * feed * P - d * P;
      N = Math.max(0, N + dN * dt);
      P = Math.max(0, P + dP * dt);
    }
    if (N > 5000) N = 5000;
    if (P > 5000) P = 5000;
    Ns.push(N); Ps.push(P);
  }
  return { Ns, Ps };
}

// ── animated ecosystem canvas ──────────────────────────────────────────────
function EcosystemCanvas({ N, P, maxN = 200, maxP = 100 }) {
  const canvasRef = useRef(null);
  const animRef = useRef(null);
  const entitiesRef = useRef({ prey: [], pred: [] });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const W = canvas.width, H = canvas.height;
    const preyCount = Math.round(clamp(N / maxN, 0, 1) * 40);
    const predCount = Math.round(clamp(P / maxP, 0, 1) * 15);

    const ents = entitiesRef.current;
    while (ents.prey.length < preyCount) ents.prey.push({ x: Math.random() * W, y: Math.random() * H, vx: (Math.random() - 0.5) * 1.2, vy: (Math.random() - 0.5) * 1.2, phase: Math.random() * Math.PI * 2 });
    while (ents.prey.length > preyCount) ents.prey.pop();
    while (ents.pred.length < predCount) ents.pred.push({ x: Math.random() * W, y: Math.random() * H, vx: (Math.random() - 0.5) * 0.8, vy: (Math.random() - 0.5) * 0.8, phase: Math.random() * Math.PI * 2 });
    while (ents.pred.length > predCount) ents.pred.pop();

    let t = 0;
    const draw = () => {
      t += 0.016;
      ctx.clearRect(0, 0, W, H);

      // background
      const bg = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, W * 0.7);
      bg.addColorStop(0, "#0d1f0e");
      bg.addColorStop(1, "#050d05");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // grass blades
      for (let i = 0; i < 30; i++) {
        const gx = (i / 30) * W + Math.sin(t * 0.5 + i) * 3;
        const gy = H;
        ctx.strokeStyle = `rgba(34,${80 + Math.floor(Math.sin(t + i) * 20)},34,0.3)`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(gx, gy);
        ctx.quadraticCurveTo(gx + Math.sin(t * 0.8 + i) * 8, gy - 15, gx + Math.sin(t * 0.6 + i) * 4, gy - 25);
        ctx.stroke();
      }

      // prey (rabbits — green dots with bob)
      ents.prey.forEach(e => {
        e.x += e.vx + Math.sin(t * 2 + e.phase) * 0.3;
        e.y += e.vy + Math.cos(t * 1.5 + e.phase) * 0.2;
        if (e.x < 5) { e.x = 5; e.vx = Math.abs(e.vx); }
        if (e.x > W - 5) { e.x = W - 5; e.vx = -Math.abs(e.vx); }
        if (e.y < 5) { e.y = 5; e.vy = Math.abs(e.vy); }
        if (e.y > H - 5) { e.y = H - 5; e.vy = -Math.abs(e.vy); }

        const g = ctx.createRadialGradient(e.x - 1, e.y - 1, 0, e.x, e.y, 5);
        g.addColorStop(0, "#a8ff78");
        g.addColorStop(1, "#1a7a00");
        ctx.beginPath();
        ctx.arc(e.x, e.y, 4 + Math.sin(t * 3 + e.phase) * 0.5, 0, Math.PI * 2);
        ctx.fillStyle = g;
        ctx.fill();
        // ears
        ctx.fillStyle = "#7ddf4f";
        ctx.beginPath(); ctx.ellipse(e.x - 2, e.y - 5, 1, 2.5, -0.3, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(e.x + 2, e.y - 5, 1, 2.5, 0.3, 0, Math.PI * 2); ctx.fill();
      });

      // predators (wolves — orange triangles)
      ents.pred.forEach(e => {
        // chase nearest prey
        if (ents.prey.length > 0) {
          let nearest = ents.prey[0], minD = 9999;
          ents.prey.forEach(pr => { const d = Math.hypot(pr.x - e.x, pr.y - e.y); if (d < minD) { minD = d; nearest = pr; } });
          const dx = nearest.x - e.x, dy = nearest.y - e.y;
          const len = Math.hypot(dx, dy) || 1;
          e.vx += (dx / len) * 0.04;
          e.vy += (dy / len) * 0.04;
        }
        const speed = Math.hypot(e.vx, e.vy);
        if (speed > 1.2) { e.vx /= speed / 1.2; e.vy /= speed / 1.2; }
        e.x += e.vx;
        e.y += e.vy;
        if (e.x < 8) { e.x = 8; e.vx = Math.abs(e.vx); }
        if (e.x > W - 8) { e.x = W - 8; e.vx = -Math.abs(e.vx); }
        if (e.y < 8) { e.y = 8; e.vy = Math.abs(e.vy); }
        if (e.y > H - 8) { e.y = H - 8; e.vy = -Math.abs(e.vy); }

        const angle = Math.atan2(e.vy, e.vx) + Math.PI / 2;
        ctx.save();
        ctx.translate(e.x, e.y);
        ctx.rotate(angle);
        const og = ctx.createRadialGradient(0, -3, 0, 0, 0, 8);
        og.addColorStop(0, "#ff9f43");
        og.addColorStop(1, "#8b1a00");
        ctx.beginPath();
        ctx.moveTo(0, -8);
        ctx.lineTo(-6, 7);
        ctx.lineTo(6, 7);
        ctx.closePath();
        ctx.fillStyle = og;
        ctx.fill();
        ctx.fillStyle = "#ff6b35";
        ctx.beginPath(); ctx.arc(-2, -6, 1.5, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(2, -6, 1.5, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      });

      // population labels
      ctx.font = "bold 11px monospace";
      ctx.fillStyle = "#a8ff78";
      ctx.fillText(`PREY: ${Math.round(N)}`, 8, 18);
      ctx.fillStyle = "#ff9f43";
      ctx.fillText(`PRED: ${Math.round(P)}`, 8, 34);

      animRef.current = requestAnimationFrame(draw);
    };
    animRef.current = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(animRef.current);
  }, [N, P, maxN, maxP]);

  return <canvas ref={canvasRef} width={340} height={200} className="rounded-xl w-full" style={{ imageRendering: "pixelated" }} />;
}

// ── oscilloscope-style time series ─────────────────────────────────────────
function OscilloChart({ history, maxVal }) {
  const W = 520, H = 130;
  const padL = 38, padB = 24, padT = 10, padR = 10;
  const iw = W - padL - padR, ih = H - padT - padB;
  const mx = maxVal || Math.max(...history.map(([n, p]) => Math.max(n, p)), 1);
  const pts = history.length;
  if (pts < 2) return null;

  const nPath = history.map(([n], i) => {
    const x = padL + (i / (pts - 1)) * iw;
    const y = padT + ih - clamp(n / mx, 0, 1) * ih;
    return `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(" ");

  const pPath = history.map(([, p], i) => {
    const x = padL + (i / (pts - 1)) * iw;
    const y = padT + ih - clamp(p / mx, 0, 1) * ih;
    return `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(" ");

  const ticks = 5;
  return (
    <svg width={W} height={H} className="w-full" viewBox={`0 0 ${W} ${H}`}>
      <rect width={W} height={H} fill="#040d06" rx={8} />
      {/* scanlines */}
      {Array.from({ length: Math.floor(ih / 4) }, (_, i) => (
        <line key={i} x1={padL} x2={W - padR} y1={padT + i * 4} y2={padT + i * 4} stroke="#0f2e10" strokeWidth={0.5} />
      ))}
      {/* grid */}
      {Array.from({ length: ticks + 1 }, (_, i) => {
        const y = padT + (i / ticks) * ih;
        const val = Math.round(mx - (i / ticks) * mx);
        return (
          <g key={i}>
            <line x1={padL} x2={W - padR} y1={y} y2={y} stroke="#1a3d1c" strokeWidth={0.8} strokeDasharray="3 5" />
            <text x={padL - 4} y={y + 4} textAnchor="end" fontSize={9} fill="#a0d4a0" fontFamily="monospace">{val}</text>
          </g>
        );
      })}
      {/* glow effect via filter */}
      <defs>
        <filter id="glow-g"><feGaussianBlur stdDeviation="2" result="blur" /><feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
        <filter id="glow-o"><feGaussianBlur stdDeviation="2" result="blur" /><feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
      </defs>
      <path d={nPath} fill="none" stroke="#22ff3e" strokeWidth={1.5} filter="url(#glow-g)" opacity={0.9} />
      <path d={pPath} fill="none" stroke="#ff6b00" strokeWidth={1.5} filter="url(#glow-o)" opacity={0.9} />
      {/* legend */}
      <circle cx={padL + 10} cy={padT + 12} r={3} fill="#22ff3e" filter="url(#glow-g)" />
      <text x={padL + 18} y={padT + 16} fontSize={9} fill="#22ff3e" fontFamily="monospace">PREY (N)</text>
      <circle cx={padL + 90} cy={padT + 12} r={3} fill="#ff6b00" filter="url(#glow-o)" />
      <text x={padL + 98} y={padT + 16} fontSize={9} fill="#ff6b00" fontFamily="monospace">PREDATOR (P)</text>
      <text x={padL + iw / 2} y={H - 5} textAnchor="middle" fontSize={9} fill="#a0d4a0" fontFamily="monospace">TIME →</text>
    </svg>
  );
}

// ── phase portrait ─────────────────────────────────────────────────────────
function PhasePortrait({ history, Neq, Peq, maxN, maxP }) {
  const W = 200, H = 200, pad = 32;
  const iw = W - 2 * pad, ih = H - 2 * pad;
  const mxN = maxN * 1.2 || 200, mxP = maxP * 1.2 || 100;
  const toX = n => pad + clamp(n / mxN, 0, 1) * iw;
  const toY = p => pad + ih - clamp(p / mxP, 0, 1) * ih;

  const phPath = history.map(([n, p], i) =>
    `${i === 0 ? "M" : "L"}${toX(n).toFixed(1)},${toY(p).toFixed(1)}`
  ).join(" ");

  // color gradient along path
  const segments = history.length > 2
    ? history.slice(0, -1).map(([n, p], i) => ({
      x1: toX(n), y1: toY(p),
      x2: toX(history[i + 1][0]), y2: toY(history[i + 1][1]),
      alpha: i / (history.length - 1)
    }))
    : [];

  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
      <rect width={W} height={H} fill="#040d06" rx={8} />
      <rect x={pad} y={pad} width={iw} height={ih} fill="#060f07" />
      {/* grid */}
      {[0.25, 0.5, 0.75].map((f, i) => (
        <g key={i}>
          <line x1={pad} x2={pad + iw} y1={pad + f * ih} y2={pad + f * ih} stroke="#0f2e10" strokeWidth={0.5} />
          <line x1={pad + f * iw} y1={pad} x2={pad + f * iw} y2={pad + ih} stroke="#0f2e10" strokeWidth={0.5} />
        </g>
      ))}
      {/* isoclines */}
      {Neq && <line x1={toX(Neq)} y1={pad} x2={toX(Neq)} y2={pad + ih} stroke="#ff6b00" strokeWidth={1.2} strokeDasharray="5 3" opacity={0.6} />}
      {Peq && <line x1={pad} y1={toY(Peq)} x2={pad + iw} y2={toY(Peq)} stroke="#22ff3e" strokeWidth={1.2} strokeDasharray="5 3" opacity={0.6} />}
      {/* equilibrium */}
      {Neq && Peq && (
        <>
          <circle cx={toX(Neq)} cy={toY(Peq)} r={5} fill="none" stroke="#fff" strokeWidth={1} opacity={0.5} />
          <circle cx={toX(Neq)} cy={toY(Peq)} r={2} fill="#ffffff" opacity={0.7} />
        </>
      )}
      {/* trajectory with fade */}
      {segments.map((s, i) => (
        <line key={i} x1={s.x1} y1={s.y1} x2={s.x2} y2={s.y2}
          stroke={`hsla(${260 + s.alpha * 80}, 80%, 65%, ${0.3 + s.alpha * 0.7})`}
          strokeWidth={1.2} />
      ))}
      {/* current position */}
      {history.length > 0 && (
        <circle cx={toX(history[history.length - 1][0])} cy={toY(history[history.length - 1][1])} r={4} fill="#fff" opacity={0.9} />
      )}
      {/* labels */}
      <text x={W / 2} y={H - 6} textAnchor="middle" fontSize={9} fill="#a0d4a0" fontFamily="monospace">PREY (N) →</text>
      <text x={10} y={H / 2} textAnchor="middle" fontSize={9} fill="#a0d4a0" fontFamily="monospace" transform={`rotate(-90,10,${H / 2})`}>PREDATOR →</text>
    </svg>
  );
}

// ── neon slider ────────────────────────────────────────────────────────────
function NeonSlider({ label, symbol, value, min, max, step, onChange, color = "#22ff3e", unit = "" }) {
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <div className="mb-3">
      <div className="flex justify-between items-baseline mb-1">
        <span style={{ color: "#c8e8c8", fontSize: 11, fontFamily: "monospace" }}>{label} <span style={{ color: color, fontSize: 10 }}>[{symbol}]</span></span>
        <span style={{ color: color, fontSize: 14, fontFamily: "monospace", fontWeight: "bold", textShadow: `0 0 8px ${color}` }}>{value.toFixed(3)}{unit}</span>
      </div>
      <div style={{ position: "relative", height: 6, background: "#0d1f0e", borderRadius: 3 }}>
        <div style={{ position: "absolute", left: 0, width: `${pct}%`, height: "100%", background: color, borderRadius: 3, boxShadow: `0 0 6px ${color}`, transition: "width 0.05s" }} />
        <input type="range" min={min} max={max} step={step} value={value}
          onChange={e => onChange(parseFloat(e.target.value))}
          style={{ position: "absolute", inset: 0, width: "100%", opacity: 0, cursor: "pointer", height: "100%" }} />
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 9, color: "#a8e6a8", fontFamily: "monospace", marginTop: 2 }}>
        <span>{min}</span><span>{max}</span>
      </div>
    </div>
  );
}

// ── stability meter ────────────────────────────────────────────────────────
function StabilityMeter({ history }) {
  if (history.length < 100) return null;
  const recent = history.slice(-200);
  const Ns = recent.map(([n]) => n);
  const Ps = recent.map(([, p]) => p);
  const cvN = (Math.max(...Ns) - Math.min(...Ns)) / (Ns.reduce((a, b) => a + b, 0) / Ns.length + 0.001);
  const cvP = (Math.max(...Ps) - Math.min(...Ps)) / (Ps.reduce((a, b) => a + b, 0) / Ps.length + 0.001);
  const instability = clamp((cvN + cvP) / 4, 0, 1);
  const stability = 1 - instability;

  const label = stability > 0.8 ? "STABLE EQUILIBRIUM" : stability > 0.5 ? "LIMIT CYCLE" : stability > 0.2 ? "UNSTABLE" : "COLLAPSE RISK";
  const color = stability > 0.8 ? "#22ff3e" : stability > 0.5 ? "#ffd700" : stability > 0.2 ? "#ff8c00" : "#ff2222";

  const segs = 20;
  return (
    <div style={{ padding: "10px 14px", background: "#040d06", borderRadius: 8, border: `1px solid ${color}22` }}>
      <div style={{ fontSize: 9, fontFamily: "monospace", color: "#a8e6a8", marginBottom: 4 }}>SYSTEM STABILITY</div>
      <div style={{ display: "flex", gap: 2, marginBottom: 6 }}>
        {Array.from({ length: segs }, (_, i) => (
          <div key={i} style={{
            flex: 1, height: 8, borderRadius: 2,
            background: i / segs < stability ? color : "#0d1f0e",
            boxShadow: i / segs < stability ? `0 0 4px ${color}` : "none",
            transition: "all 0.3s"
          }} />
        ))}
      </div>
      <div style={{ fontSize: 11, fontFamily: "monospace", color, fontWeight: "bold", textShadow: `0 0 8px ${color}` }}>{label}</div>
    </div>
  );
}

// ── quiz ──────────────────────────────────────────────────────────────────
// ── QUIZ DATA ─────────────────────────────────────────────────────────────
// type: 'mc' = multiple choice with mini-sim
//       'drag' = drag & drop matching
//       'phase' = click on the phase portrait

// Quiz item types:
// 'explore'     — slider + live dual-graph + MC question
// 'drag'        — match terms to definitions
// 'rank'        — reorder by stability
// 'phase_click' — click phase portrait to predict direction

const QUIZ_ITEMS = [
  {
    // Q1: r — more prey birth rate → more predators, same prey density
    type: 'explore',
    q: "A conservation manager proposes doubling prey birth rate r to boost prey populations. The model predicts the long-run equilibrium prey density N* will:",
    instruction: "Raise r from 0.5 to 1.0 — watch N* (orange dashed) and P* (green dashed)",
    slider: { param: 'r', label: 'r — prey birth rate', min: 0.1, max: 1.5, step: 0.05, init: 0.5 },
    baseParams: { a: 0.05, d: 0.3, b: 0.6, N0: 50, P0: 12, K: Infinity, h: 0 },
    maxN: 250, maxP: 35,
    opts: ["Double — proportional to the doubling of r",
           "Increase slightly due to transient dynamics",
           "Stay the same — N* does not depend on r at all",
           "Decrease — more prey fuels predator growth which suppresses prey back down"],
    ans: 2,
    exp: "N* = d/(β·α) — no r in the formula. Doubling r doubles P* = r/α instead: the predator population grows to exploit the extra resources until prey return to the same equilibrium. The manager gets more wolves, not more deer.",
  },
  {
    // Q2: alpha — both equilibria shift
    type: 'explore',
    q: "An invasive pest is targeted with a specialist predator. Selecting a strain with higher attack rate α will:",
    instruction: "Increase α and watch how N* and P* both shift",
    slider: { param: 'a', label: 'α — attack rate', min: 0.01, max: 0.12, step: 0.005, init: 0.03 },
    baseParams: { r: 0.5, d: 0.3, b: 0.6, N0: 60, P0: 8, K: Infinity, h: 0 },
    maxN: 300, maxP: 45,
    opts: ["Reduce pest N* but require more predators at equilibrium",
           "Leave pest N* unchanged — only the cycle amplitude changes",
           "Destabilize the system, causing extinction of the predator",
           "Reduce pest N* while also reducing the predator numbers needed"],
    ans: 3,
    exp: "N* = d/(β·α) falls — pest density drops. P* = r/α also falls — fewer predators are needed because each catches more. A more efficient predator is doubly effective: lower pest density AND a self-sustaining population at lower numbers.",
  },
  {
    // Q3: d — paradox of biological control
    type: 'explore',
    q: "Hunters harvest wolves, raising effective predator death rate d. What happens to deer equilibrium density N*?",
    instruction: "Increase d and watch the orange N* dashed line — the result may surprise you",
    slider: { param: 'd', label: 'd — predator death rate', min: 0.05, max: 0.7, step: 0.05, init: 0.15 },
    baseParams: { r: 0.5, a: 0.05, b: 0.6, N0: 50, P0: 12, K: Infinity, h: 0 },
    maxN: 350, maxP: 30,
    opts: ["Deer density increases — wolves need denser prey to sustain higher death rates",
           "Deer density decreases — fewer wolves means more deer survival",
           "Deer density stays the same",
           "Deer density oscillates without settling to a new equilibrium"],
    ans: 0,
    exp: "N* = d/(β·α) rises with d — the Paradox of Biological Control. To sustain a higher death rate, predators need denser prey to break even. Culling wolves raises the equilibrium deer density, not lowers it. Counterintuitive, and one reason predator culling often backfires.",
  },
  {
    // Q4: beta — conversion efficiency lowers N*
    type: 'explore',
    q: "Two predator species differ in conversion efficiency β. The species with higher β (better digestion, higher quality diet) will reach a lower equilibrium prey density because:",
    instruction: "Raise β and watch N* (orange dashed) drop",
    slider: { param: 'b', label: 'β — conversion efficiency', min: 0.1, max: 1.0, step: 0.05, init: 0.3 },
    baseParams: { r: 0.5, a: 0.05, d: 0.3, N0: 50, P0: 12, K: Infinity, h: 0 },
    maxN: 250, maxP: 35,
    opts: ["It reproduces faster at any given prey density, suppressing prey more",
           "It attacks prey at a higher rate, directly lowering density",
           "It needs fewer prey to cover its energy costs — can persist on a sparser prey base",
           "Higher β has no effect on N* — it only affects P*"],
    ans: 2,
    exp: "N* = d/(β·α). Higher β means the denominator grows, so N* falls. An efficient converter can break even at lower prey density. Diet quality matters: specialists that digest prey efficiently suppress populations more strongly than wasteful generalists.",
  },
  {
    // Q5: compare two systems
    type: 'compare',
    q: "Two savanna ecosystems start with identical lion and zebra populations. System A has zebra birth rate r=0.8; System B has r=0.3. After many years at equilibrium, which statement is correct?",
    opts: [
      "System A has more zebras — higher birth rate → higher equilibrium prey density",
      "System A has more lions — higher r feeds more predators, equilibrium prey stays the same",
      "Both systems reach identical equilibria — r cancels out in the long run",
      "System B is more stable — lower r reduces oscillation amplitude",
    ],
    ans: 1,
    simA: { r: 0.8, a: 0.05, d: 0.3, b: 0.6, N0: 60, P0: 10, K: Infinity, h: 0, maxN: 250, maxP: 40, label: "System A  r=0.8" },
    simB: { r: 0.3, a: 0.05, d: 0.3, b: 0.6, N0: 60, P0: 10, K: Infinity, h: 0, maxN: 250, maxP: 40, label: "System B  r=0.3" },
    exp: "N* = d/(β·α) — no r. Both systems reach the same zebra equilibrium N*=100. But P* = r/α differs: System A supports P*=16 lions, System B only P*=6. Higher prey productivity flows entirely into more predators, not more prey.",
  },
  {
    // Q6: h — Type II destabilizes
    type: 'explore',
    q: "A predator species handles prey slowly (high h). Compared to a Type I predator, this Type II predator will:",
    instruction: "Raise h from 0 to see the Type II effect on oscillation amplitude",
    slider: { param: 'h', label: 'h — handling time', min: 0, max: 0.35, step: 0.01, init: 0 },
    baseParams: { r: 0.5, a: 0.05, d: 0.3, b: 0.6, N0: 50, P0: 12, K: 250 },
    maxN: 300, maxP: 80,
    opts: ["Control prey outbreaks more effectively — feeding saturation buffers the system",
           "Have no effect on population dynamics — only average feeding rate changes",
           "Allow larger prey outbreaks — saturation weakens top-down control exactly during outbreaks",
           "Crash immediately due to starvation at high prey density"],
    ans: 2,
    exp: "At high prey density, the Type II predator is already busy handling prey and cannot ramp up killing proportionally. This weakens top-down control during outbreaks — precisely when it matters most. The prey isocline becomes hump-shaped, setting up the Paradox of Enrichment.",
  },
  {
    // Q7: K — paradox of enrichment
    type: 'explore',
    q: "An ecologist fertilizes a lake, increasing algal K. With a Type II zooplankton predator present, the long-term effect on the system will be:",
    instruction: "Raise K slowly from 100 — find the threshold where dynamics change qualitatively",
    slider: { param: 'K', label: 'K — carrying capacity', min: 80, max: 500, step: 10, init: 100 },
    baseParams: { r: 0.5, a: 0.05, d: 0.3, b: 0.6, N0: 50, P0: 12, h: 0.15 },
    maxN: 500, maxP: 120,
    opts: ["Stable at all K — more resources always increases buffering capacity",
           "Unstable at low K but stabilizes as K grows",
           "K shifts equilibrium densities but never affects stability",
           "Stable at low K, then destabilizes above a threshold — Paradox of Enrichment"],
    ans: 3,
    exp: "Rosenzweig (1971): as K rises, the hump-shaped prey isocline shifts right. Above a critical K, the predator ZGI intersects its ascending slope — perturbations amplify instead of dampening. Eutrophication can paradoxically destabilize an otherwise stable food web.",
  },
  {
    // Q8: drag — formula matching
    type: 'drag',
    q: "Match each expression to what it represents:",
    pairs: [
      { term: "d / (β·α)", match: "Prey equilibrium N*" },
      { term: "r / α",     match: "Predator equilibrium P*" },
      { term: "αN / (1 + αhN)", match: "Type II functional response" },
      { term: "rN(1 - N/K)", match: "Logistic prey growth" },
    ],
    exp: "N* = d/(β·α) and P* = r/α are the equilibrium densities. αN/(1+αhN) is Holling's disk equation — saturates at 1/h as N→∞. rN(1-N/K) is logistic growth — its self-limitation creates the hump-shaped prey isocline central to the Rosenzweig-MacArthur model.",
  },
  {
    // Q9: rank stability
    type: 'rank',
    q: "Rank these four predator-prey systems from MOST STABLE (top) to LEAST STABLE (bottom):",
    items: [
      { label: "Basic LV — no K, no h", correct: 1 },
      { label: "Logistic prey + Type I, K small", correct: 0 },
      { label: "Logistic prey + Type II, K moderate", correct: 2 },
      { label: "Logistic prey + Type II, K large", correct: 3 },
    ],
    exp: "Small-K logistic + Type I (converging spirals) > Basic LV (neutral orbits) > Type II + moderate K (limit cycles) > Type II + large K (amplifying oscillations, extinction risk). Each step adds a destabilizing mechanism: Type II weakens top-down control; large K pushes the intersection onto the hump's ascending slope.",
  },
];
// ── explore live sim ─────────────────────────────────────────────────────
// Runs continuously; axes are FIXED based on declared maxN/maxP from item.
// Slider changes update params without remount — history keeps accumulating.

function ExploreSim({ r, a, d, b, N0, P0, K, h, maxN, maxP }) {
  const [history, setHistory] = useState([[N0, P0]]);
  const stateRef = useRef({ N: N0, P: P0 });
  const paramsRef = useRef({ r, a, d, b, K, h });
  const tickRef = useRef(null);

  // Update params ref without resetting simulation
  useEffect(() => { paramsRef.current = { r, a, d, b, K, h }; }, [r, a, d, b, K, h]);

  // Tick loop — never stops, never remounts
  useEffect(() => {
    const tick = () => {
      const { r, a, d, b, K, h } = paramsRef.current;
      let { N, P } = stateRef.current;
      for (let i = 0; i < 3; i++) {
        const basicLV = K === Infinity && h === 0;
        if (basicLV) {
          const newN = Math.max(0, N + (r * N - a * N * P) * 0.05);
          P = Math.max(0, P + (b * a * newN * P - d * P) * 0.05);
          N = newN;
        } else {
          const feed = h > 0 ? (a * N) / (1 + a * h * N) : a * N;
          const grow = K < Infinity ? Math.max(0, 1 - N / K) : 1;
          const newN = Math.max(0, N + (r * N * grow - feed * P) * 0.05);
          P = Math.max(0, P + (b * feed * P - d * P) * 0.05);
          N = newN;
        }
        if (!isFinite(N) || N > 9999) N = 9999;
        if (!isFinite(P) || P > 9999) P = 9999;
      }
      stateRef.current = { N, P };
      setHistory(prev => { const next = [...prev, [N, P]]; return next.length > 400 ? next.slice(-400) : next; });
      tickRef.current = setTimeout(tick, 50);
    };
    tick();
    return () => clearTimeout(tickRef.current);
  }, []); // mount once, never remount

  // Fixed axis dimensions
  const W = 290, H = 110, pl = 34, pr = 8, pt = 8, pb = 20;
  const iw = W - pl - pr, ih = H - pt - pb;
  const PW = 130, PP = 6; // phase portrait width, padding

  const Neq = (b * a) > 0 ? d / (b * a) : null;
  const Peq = a > 0 ? r / a : null;

  // Fixed scale — uses declared maxN/maxP from item data
  const scX = n => pl + clamp(n / maxN, 0, 1) * iw;
  const scY = p => pt + ih - clamp(p / maxP, 0, 1) * ih;

  // Time series: x = time index, y = value (N or P)
  const tX = i => pl + (i / Math.max(history.length - 1, 1)) * iw;
  const tYn = v => pt + ih - clamp(v / maxN, 0, 1) * ih;
  const tYp = v => pt + ih - clamp(v / maxP, 0, 1) * ih;

  // Y-axis ticks: 4 ticks from 0 to maxN (for N) and maxP (for P) — show combined axis with maxN
  const ticks = [0, 0.25, 0.5, 0.75, 1.0].map(f => ({
    y: pt + ih - f * ih,
    labelN: Math.round(f * maxN),
  }));

  // Build paths
  const pathN = history.map(([n], i) => `${i === 0 ? 'M' : 'L'}${tX(i).toFixed(1)},${tYn(n).toFixed(1)}`).join(' ');
  const pathP = history.map(([, p], i) => `${i === 0 ? 'M' : 'L'}${tX(i).toFixed(1)},${tYp(p).toFixed(1)}`).join(' ');

  // Phase portrait paths
  const phasePath = history.slice(0, -1).map((_, i) => {
    const [n1, p1] = history[i], [n2, p2] = history[i + 1];
    const t = i / Math.max(history.length - 1, 1);
    return { x1: scX(n1), y1: scY(p1), x2: scX(n2), y2: scY(p2), t };
  });

  const cur = history[history.length - 1];

  return (
    <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
      {/* TIME SERIES */}
      <div>
        <div style={{ fontSize: 8, color: '#3d7a3f', letterSpacing: 2, marginBottom: 3, fontFamily: 'monospace' }}>TIME SERIES</div>
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
          <rect width={W} height={H} fill="#040d06" rx={4} />
          {/* grid + y ticks */}
          {ticks.map(({ y, labelN }) => (
            <g key={y}>
              <line x1={pl} x2={pl + iw} y1={y} y2={y} stroke="#0d2010" strokeWidth={0.5} />
              <text x={pl - 3} y={y + 3} textAnchor="end" fontSize={7} fill="#a0d4a0" fontFamily="monospace">{labelN}</text>
            </g>
          ))}
          {/* equilibrium lines on time series */}
          {Neq && isFinite(Neq) && Neq <= maxN && (
            <line x1={pl} x2={pl + iw} y1={tYn(Neq)} y2={tYn(Neq)}
              stroke="#ff6b00" strokeWidth={1} strokeDasharray="4 3" opacity={0.5} />
          )}
          {Peq && isFinite(Peq) && Peq <= maxP && (
            <line x1={pl} x2={pl + iw} y1={tYp(Peq)} y2={tYp(Peq)}
              stroke="#22ff3e" strokeWidth={1} strokeDasharray="4 3" opacity={0.5} />
          )}
          {/* lines */}
          <path d={pathN} fill="none" stroke="#22ff3e" strokeWidth={1.5} strokeLinecap="round" />
          <path d={pathP} fill="none" stroke="#ff6b00" strokeWidth={1.5} strokeLinecap="round" strokeDasharray="5 2" />
          {/* axes */}
          <line x1={pl} x2={pl} y1={pt} y2={pt + ih} stroke="#1a3d1c" strokeWidth={1} />
          <line x1={pl} x2={pl + iw} y1={pt + ih} y2={pt + ih} stroke="#1a3d1c" strokeWidth={1} />
          {/* labels */}
          <text x={pl + 6} y={pt + 10} fontSize={8} fill="#22ff3e" fontFamily="monospace">N</text>
          <text x={pl + 18} y={pt + 10} fontSize={8} fill="#ff6b00" fontFamily="monospace" opacity={0.8}>P - - -</text>
          <text x={W / 2} y={H - 4} textAnchor="middle" fontSize={7} fill="#a0d4a0" fontFamily="monospace">time →</text>
          {/* N* P* labels on equilibrium lines */}
          {Neq && isFinite(Neq) && Neq <= maxN && (
            <text x={pl + iw - 2} y={tYn(Neq) - 3} textAnchor="end" fontSize={7} fill="#ff6b0099" fontFamily="monospace">N*={Math.round(Neq)}</text>
          )}
          {Peq && isFinite(Peq) && Peq <= maxP && (
            <text x={pl + iw - 2} y={tYp(Peq) + 9} textAnchor="end" fontSize={7} fill="#22ff3e99" fontFamily="monospace">P*={Math.round(Peq)}</text>
          )}
        </svg>
      </div>

      {/* PHASE PORTRAIT */}
      <div>
        <div style={{ fontSize: 8, color: '#3d7a3f', letterSpacing: 2, marginBottom: 3, fontFamily: 'monospace' }}>PHASE</div>
        <svg width={PW} height={H} viewBox={`0 0 ${PW} ${H}`}>
          <rect width={PW} height={H} fill="#040d06" rx={4} />
          {/* isoclines */}
          {Neq && isFinite(Neq) && Neq <= maxN && (
            <line x1={scX(Neq)} y1={pt} x2={scX(Neq)} y2={pt + ih} stroke="#ff6b00" strokeWidth={1} strokeDasharray="3 2" opacity={0.7} />
          )}
          {Peq && isFinite(Peq) && Peq <= maxP && (
            <line x1={PP} y1={scY(Peq)} x2={PP + (PW - PP - PP)} y2={scY(Peq)} stroke="#22ff3e" strokeWidth={1} strokeDasharray="3 2" opacity={0.7} />
          )}
          {/* trajectory */}
          {phasePath.map(({ x1, y1, x2, y2, t }, i) => (
            <line key={i} x1={x1} y1={y1} x2={x2} y2={y2}
              stroke={`hsla(${260 + t * 90},80%,65%,${0.15 + t * 0.75})`} strokeWidth={1.2} />
          ))}
          {/* current dot */}
          <circle cx={scX(cur[0])} cy={scY(cur[1])} r={3.5} fill="#fff" opacity={0.9} />
          {/* axes */}
          <line x1={PP} x2={PP} y1={pt} y2={pt + ih} stroke="#1a3d1c" strokeWidth={1} />
          <line x1={PP} x2={PW - PP} y1={pt + ih} y2={pt + ih} stroke="#1a3d1c" strokeWidth={1} />
          <text x={(PW) / 2} y={H - 4} textAnchor="middle" fontSize={7} fill="#a0d4a0" fontFamily="monospace">N →</text>
          <text x={PP + 2} y={pt + 9} fontSize={7} fill="#a0d4a0" fontFamily="monospace">P↑</text>
          {/* axis tick values */}
          <text x={PP - 2} y={scY(maxP * 0.5) + 3} textAnchor="end" fontSize={6} fill="#a0d4a0" fontFamily="monospace">{Math.round(maxP * 0.5)}</text>
          <text x={scX(maxN * 0.5)} y={pt + ih + 10} textAnchor="middle" fontSize={6} fill="#a0d4a0" fontFamily="monospace">{Math.round(maxN * 0.5)}</text>
        </svg>
      </div>
    </div>
  );
}

// ── explore question ──────────────────────────────────────────────────────
function ExploreQuestion({ item, onComplete }) {
  const { slider, baseParams, opts, ans, exp } = item;
  const [sliderVal, setSliderVal] = useState(slider.init);
  const [selected, setSelected] = useState(null);
  const [revealed, setRevealed] = useState(false);

  // Merge slider value into params
  const p = { ...baseParams, [slider.param]: sliderVal };
  if (slider.param === 'K') p.K = sliderVal;
  if (slider.param === 'h') p.h = sliderVal;
  const r = p.r || 0.5, a = p.a || 0.05, d = p.d || 0.3, b = p.b || 0.6;
  const K = p.K !== undefined ? p.K : Infinity;
  const h = p.h !== undefined ? p.h : 0;

  // Live equilibrium readout
  const Neq = (b * a) > 0 ? (d / (b * a)).toFixed(1) : 'inf';
  const Peq = a > 0 ? (r / a).toFixed(1) : 'inf';

  const isCorrect = selected === ans;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {/* instruction banner */}
      <div style={{ padding: '6px 10px', background: '#001a10', border: '1px solid #0a3d20',
        borderRadius: 5, fontSize: 11, color: '#a8e6a8', fontFamily: 'monospace' }}>
        🎛 {item.instruction}
      </div>

      {/* slider row */}
      <div style={{ background: '#040d06', border: '1px solid #1a3d1c', borderRadius: 7, padding: '9px 12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
          <span style={{ fontSize: 11, color: '#8ca88e', fontFamily: 'monospace', minWidth: 170 }}>{slider.label}</span>
          <input type="range" min={slider.min} max={slider.max} step={slider.step}
            value={sliderVal} onChange={e => setSliderVal(parseFloat(e.target.value))}
            style={{ flex: 1, accentColor: '#22ff3e', cursor: 'pointer' }} />
          <span style={{ fontSize: 14, color: '#22ff3e', fontFamily: 'monospace',
            minWidth: 40, textAlign: 'right', textShadow: '0 0 8px #22ff3e88' }}>
            {sliderVal % 1 === 0 ? sliderVal : sliderVal.toFixed(2)}
          </span>
        </div>
        <div style={{ display: 'flex', gap: 14, fontSize: 10, fontFamily: 'monospace' }}>
          <span style={{ color: '#ff6b00' }}>N* = {Neq}</span>
          <span style={{ color: '#22ff3e' }}>P* = {Peq}</span>
          {isFinite(K) && <span style={{ color: '#a8ff78' }}>K = {K}</span>}
          {h > 0 && <span style={{ color: '#ffd700' }}>h = {h}</span>}
        </div>
      </div>

      {/* live sim — passes current params by ref, no remount */}
      <ExploreSim r={r} a={a} d={d} b={b}
        N0={p.N0 || 50} P0={p.P0 || 12} K={K} h={h}
        maxN={item.maxN} maxP={item.maxP} />

      {/* question */}
      <div style={{ fontSize: 13, color: '#c8e6c9', lineHeight: 1.6 }}>{item.q}</div>

      {/* options */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
        {opts.map((opt, i) => {
          let bg = '#0d1f0e', border = '#1a3d1c', col = '#8ca88e';
          if (selected === i && !revealed) { bg = '#0d2a3d'; border = '#4fc3f7'; col = '#4fc3f7'; }
          if (revealed && i === ans) { bg = '#0d2e0d'; border = '#22ff3e'; col = '#22ff3e'; }
          if (revealed && selected === i && i !== ans) { bg = '#2e0d0d'; border = '#ff4444'; col = '#ff4444'; }
          return (
            <div key={i} onClick={() => !revealed && setSelected(i)}
              style={{ padding: '8px 12px', background: bg, border: `1px solid ${border}`,
                borderRadius: 6, cursor: revealed ? 'default' : 'pointer', color: col,
                fontSize: 12, fontFamily: 'monospace', transition: 'all 0.15s',
                boxShadow: revealed && i === ans ? '0 0 8px #22ff3e33' : 'none' }}>
              <span style={{ opacity: 0.5, marginRight: 8 }}>{String.fromCharCode(65 + i)}.</span>{opt}
            </div>
          );
        })}
      </div>

      {!revealed ? (
        <button onClick={() => { if (selected !== null) setRevealed(true); }}
          disabled={selected === null}
          style={{ alignSelf: 'flex-start', padding: '7px 18px',
            background: selected !== null ? '#0d3d1a' : '#060f07',
            border: `1px solid ${selected !== null ? '#22ff3e' : '#1a3d1c'}`,
            borderRadius: 6, color: selected !== null ? '#22ff3e' : '#3d5a3f',
            fontFamily: 'monospace', fontSize: 12,
            cursor: selected !== null ? 'pointer' : 'not-allowed',
            boxShadow: selected !== null ? '0 0 8px #22ff3e33' : 'none' }}>
          CHECK ANSWER →
        </button>
      ) : (
        <div>
          <div style={{ padding: '10px 13px', background: isCorrect ? '#0a2a0a' : '#2a0a0a',
            border: `1px solid ${isCorrect ? '#22ff3e55' : '#ff444455'}`, borderRadius: 8, marginBottom: 8 }}>
            <div style={{ fontSize: 11, fontFamily: 'monospace', color: isCorrect ? '#22ff3e' : '#ff6666', marginBottom: 5 }}>
              {isCorrect ? '✓ CORRECT' : '✗ INCORRECT'}
            </div>
            <p style={{ fontSize: 12, color: '#aed3ae', lineHeight: 1.6, margin: 0 }}>{exp}</p>
          </div>
          <button onClick={() => onComplete(isCorrect)}
            style={{ padding: '7px 18px', background: '#0d3d1a', border: '1px solid #22ff3e',
              borderRadius: 6, color: '#22ff3e', fontFamily: 'monospace', fontSize: 12,
              cursor: 'pointer', boxShadow: '0 0 8px #22ff3e33' }}>
            NEXT →
          </button>
        </div>
      )}
    </div>
  );
}

// ── rank question ─────────────────────────────────────────────────────────
function RankQuestion({ item, onComplete }) {
  const [order, setOrder] = useState(() => item.items.map((_, i) => i));
  const [dragging, setDragging] = useState(null);
  const [submitted, setSubmitted] = useState(false);

  const isCorrect = submitted && order.every((idx, pos) => item.items[idx].correct === pos);

  const handleDragStart = (pos) => setDragging(pos);
  const handleDrop = (targetPos) => {
    if (dragging === null || dragging === targetPos) { setDragging(null); return; }
    setOrder(prev => {
      const next = [...prev];
      const tmp = next[dragging];
      next[dragging] = next[targetPos];
      next[targetPos] = tmp;
      return next;
    });
    setDragging(null);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ fontSize: 9, color: '#3d7a3f', letterSpacing: 2, fontFamily: 'monospace' }}>
        DRAG TO RANK — MOST STABLE (top) → LEAST STABLE (bottom)
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
        {order.map((itemIdx, pos) => {
          const it = item.items[itemIdx];
          const correctPos = it.correct;
          const isRight = submitted && correctPos === pos;
          const isWrong = submitted && correctPos !== pos;
          return (
            <div key={itemIdx} draggable
              onDragStart={() => handleDragStart(pos)}
              onDragOver={e => e.preventDefault()}
              onDrop={() => handleDrop(pos)}
              style={{
                display: 'flex', alignItems: 'center', gap: 10,
                padding: '8px 12px',
                background: isRight ? '#0d2e0d' : isWrong ? '#2e0d0d' : dragging === pos ? '#0d2a3d' : '#0d1f0e',
                border: `1px solid ${isRight ? '#22ff3e' : isWrong ? '#ff4444' : dragging === pos ? '#4fc3f7' : '#1a3d1c'}`,
                borderRadius: 6, cursor: 'grab',
                color: isRight ? '#22ff3e' : isWrong ? '#ff6666' : '#8ca88e',
                fontSize: 12, fontFamily: 'monospace',
                transition: 'all 0.15s',
              }}>
              <span style={{ opacity: 0.4, minWidth: 16 }}>{pos + 1}.</span>
              {it.label}
              {submitted && <span style={{ marginLeft: 'auto', fontSize: 10, opacity: 0.7 }}>
                {isRight ? '✓' : `→ should be #${correctPos + 1}`}
              </span>}
            </div>
          );
        })}
      </div>
      {!submitted ? (
        <button onClick={() => setSubmitted(true)}
          style={{ alignSelf: 'flex-start', padding: '7px 18px',
            background: '#0d3d1a', border: '1px solid #22ff3e',
            borderRadius: 6, color: '#22ff3e', fontFamily: 'monospace', fontSize: 12,
            cursor: 'pointer', boxShadow: '0 0 8px #22ff3e33' }}>
          CHECK ORDER →
        </button>
      ) : (
        <div>
          <div style={{ padding: '10px 13px',
            background: isCorrect ? '#0a2a0a' : '#1a0a0a',
            border: `1px solid ${isCorrect ? '#22ff3e55' : '#ff444455'}`,
            borderRadius: 8, marginBottom: 8 }}>
            <div style={{ fontSize: 11, fontFamily: 'monospace',
              color: isCorrect ? '#22ff3e' : '#ff6666', marginBottom: 5 }}>
              {isCorrect ? '✓ CORRECT ORDER' : '✗ NOT QUITE — CORRECT POSITIONS SHOWN ABOVE'}
            </div>
            <p style={{ fontSize: 12, color: '#aed3ae', lineHeight: 1.6, margin: 0 }}>{item.exp}</p>
          </div>
          <button onClick={() => onComplete(isCorrect)}
            style={{ padding: '7px 18px', background: '#0d3d1a', border: '1px solid #22ff3e',
              borderRadius: 6, color: '#22ff3e', fontFamily: 'monospace', fontSize: 12,
              cursor: 'pointer', boxShadow: '0 0 8px #22ff3e33' }}>
            NEXT →
          </button>
        </div>
      )}
    </div>
  );
}

function DragQuestion({ item, onComplete }) {
  const [slots, setSlots] = useState(() => {
    const s = {};
    (item.pairs || []).forEach((_, i) => { s[i] = null; });
    return s;
  });
  const [dragging, setDragging] = useState(null);
  const [submitted, setSubmitted] = useState(false);

  if (!item || !item.pairs) return null;

  const unplaced = item.pairs
    .map((p, i) => ({ ...p, i }))
    .filter(p => !Object.values(slots).includes(p.i));

  const correct = submitted && item.pairs.every((p, i) => slots[i] === i);
  const allFilled = Object.values(slots).every(v => v !== null);

  const handleDrop = (slotIdx, termIdx) => {
    setSlots(prev => {
      const next = { ...prev };
      // if this term was already placed, clear old slot
      Object.entries(next).forEach(([k, v]) => { if (v === termIdx) next[k] = null; });
      next[slotIdx] = termIdx;
      return next;
    });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ fontSize: 9, color: '#3d7a3f', letterSpacing: 2 }}>
        DRAG TO MATCH
      </div>

      {/* draggable terms */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        {unplaced.map(p => (
          <div key={p.i} draggable
            onDragStart={() => setDragging(p.i)}
            onDragEnd={() => setDragging(null)}
            style={{ padding: '5px 10px', background: '#0d2e3d', border: '1px solid #4fc3f7',
              borderRadius: 5, color: '#4fc3f7', fontSize: 11, fontFamily: 'monospace',
              cursor: 'grab', userSelect: 'none',
              boxShadow: dragging === p.i ? '0 0 10px #4fc3f7' : '0 0 4px #4fc3f744',
              transition: 'all 0.15s' }}>
            {p.term}
          </div>
        ))}
      </div>

      {/* drop slots */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {item.pairs.map((p, slotIdx) => {
          const placed = (slots[slotIdx] !== null && item.pairs[slots[slotIdx]]) ? item.pairs[slots[slotIdx]] : null;
          const isCorrectSlot = submitted && slots[slotIdx] === slotIdx;
          const isWrongSlot = submitted && slots[slotIdx] !== null && slots[slotIdx] !== slotIdx;
          return (
            <div key={slotIdx}
              onDragOver={e => e.preventDefault()}
              onDrop={e => { e.preventDefault(); if (dragging !== null) handleDrop(slotIdx, dragging); }}
              style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, alignItems: 'center' }}>
              {/* target label */}
              <div style={{ padding: '6px 10px', background: '#040d06', border: '1px solid #1a3d1c',
                borderRadius: 5, fontSize: 11, color: '#8ca88e', fontFamily: 'monospace' }}>
                {p.match}
              </div>
              {/* drop zone */}
              <div style={{ minHeight: 32, padding: '4px 8px',
                background: placed ? (isCorrectSlot ? '#0d2e0d' : isWrongSlot ? '#2e0d0d' : '#0d1a2e') : '#0a0f0a',
                border: `1px dashed ${placed ? (isCorrectSlot ? '#22ff3e' : isWrongSlot ? '#ff4444' : '#4fc3f7') : '#1a3d1c'}`,
                borderRadius: 5, display: 'flex', alignItems: 'center',
                color: isCorrectSlot ? '#22ff3e' : isWrongSlot ? '#ff4444' : '#4fc3f7',
                fontSize: 11, fontFamily: 'monospace',
                boxShadow: isCorrectSlot ? '0 0 8px #22ff3e44' : isWrongSlot ? '0 0 8px #ff444444' : 'none' }}>
                {placed ? placed.term : <span style={{ color: '#7acc7a', fontSize: 10 }}>drop here</span>}
              </div>
            </div>
          );
        })}
      </div>

      {!submitted ? (
        <button onClick={() => setSubmitted(true)} disabled={!allFilled}
          style={{ alignSelf: 'flex-start', padding: '7px 18px',
            background: allFilled ? '#0d3d1a' : '#060f07',
            border: `1px solid ${allFilled ? '#22ff3e' : '#1a3d1c'}`,
            borderRadius: 6, color: allFilled ? '#22ff3e' : '#3d5a3f',
            fontFamily: 'monospace', fontSize: 12, cursor: allFilled ? 'pointer' : 'not-allowed',
            boxShadow: allFilled ? '0 0 8px #22ff3e33' : 'none' }}>
          CHECK MATCHES →
        </button>
      ) : (
        <div>
          <div style={{ padding: '10px 14px', background: correct ? '#0a2a0a' : '#1a0a0a',
            border: `1px solid ${correct ? '#22ff3e55' : '#ff444455'}`, borderRadius: 8, marginBottom: 8 }}>
            <div style={{ fontSize: 11, fontFamily: 'monospace', color: correct ? '#22ff3e' : '#ff6666', marginBottom: 6 }}>
              {correct ? '✓ PERFECT MATCH' : '✗ NOT QUITE — SEE CORRECT ANSWERS ABOVE'}
            </div>
            <p style={{ fontSize: 12, color: '#aed3ae', lineHeight: 1.6, margin: 0 }}>{item.exp}</p>
          </div>
          <button onClick={() => onComplete(correct)}
            style={{ padding: '7px 18px', background: '#0d3d1a', border: '1px solid #22ff3e',
              borderRadius: 6, color: '#22ff3e', fontFamily: 'monospace', fontSize: 12,
              cursor: 'pointer', boxShadow: '0 0 8px #22ff3e33' }}>
            NEXT →
          </button>
        </div>
      )}
    </div>
  );
}

// ── phase click question ───────────────────────────────────────────────────
// ── compare question — two live sims side by side + MC ───────────────────
function CompareSim({ cfg }) {
  const { r, a, d, b, N0, P0, K = Infinity, h = 0, maxN, maxP, label } = cfg;
  const [history, setHistory] = useState([[N0, P0]]);
  const stateRef = useRef({ N: N0, P: P0 });
  const paramsRef = useRef({ r, a, d, b, K, h });

  useEffect(() => { paramsRef.current = { r, a, d, b, K, h }; }, [r, a, d, b, K, h]);

  useEffect(() => {
    const tick = () => {
      const { r, a, d, b, K, h } = paramsRef.current;
      let { N, P } = stateRef.current;
      for (let i = 0; i < 3; i++) {
        const feed = h > 0 ? (a * N) / (1 + a * h * N) : a * N;
        const grow = K < Infinity ? Math.max(0, 1 - N / K) : 1;
        const newN = Math.max(0, N + (r * N * grow - feed * P) * 0.05);
        P = Math.max(0, P + (b * feed * P - d * P) * 0.05);
        N = newN;
        if (!isFinite(N) || N > 9999) N = 9999;
        if (!isFinite(P) || P > 9999) P = 9999;
      }
      stateRef.current = { N, P };
      setHistory(prev => { const next = [...prev, [N, P]]; return next.length > 350 ? next.slice(-350) : next; });
      t.current = setTimeout(tick, 50);
    };
    const t = { current: null };
    tick();
    return () => clearTimeout(t.current);
  }, []);

  const W = 220, H = 110, pl = 30, pr = 6, pt = 8, pb = 18;
  const iw = W - pl - pr, ih = H - pt - pb;
  const tX = i => pl + (i / Math.max(history.length - 1, 1)) * iw;
  const tYn = v => pt + ih - clamp(v / maxN, 0, 1) * ih;
  const tYp = v => pt + ih - clamp(v / maxP, 0, 1) * ih;
  const Neq = (b * a) > 0 ? d / (b * a) : null;
  const Peq = a > 0 ? r / a : null;
  const ticks = [0, 0.5, 1.0].map(f => ({ y: pt + ih - f * ih, v: Math.round(f * maxN) }));
  const pathN = history.map(([n], i) => `${i===0?'M':'L'}${tX(i).toFixed(1)},${tYn(n).toFixed(1)}`).join(' ');
  const pathP = history.map(([,p], i) => `${i===0?'M':'L'}${tX(i).toFixed(1)},${tYp(p).toFixed(1)}`).join(' ');

  return (
    <div>
      <div style={{ fontSize: 9, color: '#a8e6a8', fontFamily: 'monospace', marginBottom: 3, letterSpacing: 1 }}>{label}</div>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
        <rect width={W} height={H} fill="#040d06" rx={4}/>
        {ticks.map(({ y, v }) => (
          <g key={v}>
            <line x1={pl} x2={pl+iw} y1={y} y2={y} stroke="#0d2010" strokeWidth={0.5}/>
            <text x={pl-3} y={y+3} textAnchor="end" fontSize={7} fill="#a0d4a0" fontFamily="monospace">{v}</text>
          </g>
        ))}
        {Neq && isFinite(Neq) && <line x1={pl} x2={pl+iw} y1={tYn(Neq)} y2={tYn(Neq)} stroke="#ff6b00" strokeWidth={1} strokeDasharray="4 3" opacity={0.5}/>}
        {Peq && isFinite(Peq) && <line x1={pl} x2={pl+iw} y1={tYp(Peq)} y2={tYp(Peq)} stroke="#22ff3e" strokeWidth={1} strokeDasharray="4 3" opacity={0.5}/>}
        <path d={pathN} fill="none" stroke="#22ff3e" strokeWidth={1.5}/>
        <path d={pathP} fill="none" stroke="#ff6b00" strokeWidth={1.5} strokeDasharray="5 2"/>
        <line x1={pl} x2={pl} y1={pt} y2={pt+ih} stroke="#1a3d1c" strokeWidth={1}/>
        <line x1={pl} x2={pl+iw} y1={pt+ih} y2={pt+ih} stroke="#1a3d1c" strokeWidth={1}/>
        <text x={pl+6} y={pt+10} fontSize={8} fill="#22ff3e" fontFamily="monospace">N</text>
        <text x={pl+18} y={pt+10} fontSize={8} fill="#ff6b00" fontFamily="monospace" opacity={0.8}>P---</text>
        {Neq && isFinite(Neq) && <text x={pl+iw-2} y={tYn(Neq)-3} textAnchor="end" fontSize={7} fill="#ff6b0099" fontFamily="monospace">N*={Math.round(Neq)}</text>}
        {Peq && isFinite(Peq) && <text x={pl+iw-2} y={tYp(Peq)+9} textAnchor="end" fontSize={7} fill="#22ff3e99" fontFamily="monospace">P*={Math.round(Peq)}</text>}
        <text x={W/2} y={H-4} textAnchor="middle" fontSize={7} fill="#a0d4a0" fontFamily="monospace">time →</text>
      </svg>
    </div>
  );
}

function CompareQuestion({ item, onComplete }) {
  const [selected, setSelected] = useState(null);
  const [revealed, setRevealed] = useState(false);
  const isCorrect = selected === item.ans;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ padding: '6px 10px', background: '#001a10', border: '1px solid #0a3d20',
        borderRadius: 5, fontSize: 11, color: '#a8e6a8', fontFamily: 'monospace' }}>
        👁 Watch both simulations reach equilibrium, then answer
      </div>
      <div style={{ display: 'flex', gap: 12 }}>
        <CompareSim cfg={item.simA} />
        <CompareSim cfg={item.simB} />
      </div>
      <div style={{ fontSize: 13, color: '#c8e6c9', lineHeight: 1.6 }}>{item.q}</div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
        {item.opts.map((opt, i) => {
          let bg = '#0d1f0e', border = '#1a3d1c', col = '#8ca88e';
          if (selected === i && !revealed) { bg = '#0d2a3d'; border = '#4fc3f7'; col = '#4fc3f7'; }
          if (revealed && i === item.ans) { bg = '#0d2e0d'; border = '#22ff3e'; col = '#22ff3e'; }
          if (revealed && selected === i && i !== item.ans) { bg = '#2e0d0d'; border = '#ff4444'; col = '#ff4444'; }
          return (
            <div key={i} onClick={() => !revealed && setSelected(i)}
              style={{ padding: '8px 12px', background: bg, border: `1px solid ${border}`,
                borderRadius: 6, cursor: revealed ? 'default' : 'pointer', color: col,
                fontSize: 12, fontFamily: 'monospace', transition: 'all 0.15s',
                boxShadow: revealed && i === item.ans ? '0 0 8px #22ff3e33' : 'none' }}>
              <span style={{ opacity: 0.5, marginRight: 8 }}>{String.fromCharCode(65+i)}.</span>{opt}
            </div>
          );
        })}
      </div>
      {!revealed ? (
        <button onClick={() => { if (selected !== null) setRevealed(true); }} disabled={selected === null}
          style={{ alignSelf: 'flex-start', padding: '7px 18px',
            background: selected !== null ? '#0d3d1a' : '#060f07',
            border: `1px solid ${selected !== null ? '#22ff3e' : '#1a3d1c'}`,
            borderRadius: 6, color: selected !== null ? '#22ff3e' : '#3d5a3f',
            fontFamily: 'monospace', fontSize: 12,
            cursor: selected !== null ? 'pointer' : 'not-allowed',
            boxShadow: selected !== null ? '0 0 8px #22ff3e33' : 'none' }}>
          CHECK ANSWER →
        </button>
      ) : (
        <div>
          <div style={{ padding: '10px 13px', background: isCorrect ? '#0a2a0a' : '#2a0a0a',
            border: `1px solid ${isCorrect ? '#22ff3e55' : '#ff444455'}`, borderRadius: 8, marginBottom: 8 }}>
            <div style={{ fontSize: 11, fontFamily: 'monospace', color: isCorrect ? '#22ff3e' : '#ff6666', marginBottom: 5 }}>
              {isCorrect ? '✓ CORRECT' : '✗ INCORRECT'}
            </div>
            <p style={{ fontSize: 12, color: '#aed3ae', lineHeight: 1.6, margin: 0 }}>{item.exp}</p>
          </div>
          <button onClick={() => onComplete(isCorrect)}
            style={{ padding: '7px 18px', background: '#0d3d1a', border: '1px solid #22ff3e',
              borderRadius: 6, color: '#22ff3e', fontFamily: 'monospace', fontSize: 12,
              cursor: 'pointer', boxShadow: '0 0 8px #22ff3e33' }}>
            NEXT →
          </button>
        </div>
      )}
    </div>
  );
}

function PhaseClickQuestion({ item, onComplete }) {
  const { r, a, d, b, K, h, dotN, dotP } = item.setup;
  const [clicked, setClicked] = useState(null);
  const [revealed, setRevealed] = useState(false);
  const W = 260, H = 220, pad = 36;
  const iw = W - 2*pad, ih = H - 2*pad;
  const Neq = d/(b*a), Peq = r/a;
  const mxN = Neq * 2.5, mxP = Peq * 2.5;
  const toX = n => pad + clamp(n/mxN,0,1)*iw;
  const toY = p => pad + ih - clamp(p/mxP,0,1)*ih;
  const fromSvg = (px, py) => ({
    N: (px - pad) / iw * mxN,
    P: (mxP * (1 - (py - pad) / ih))
  });

  const correctQuad = item.correctQuadrant; // e.g. "right-down"
  const { r: r_, a: a_, d: d_, b: b_ } = item.setup;
  const Neq_ = d_ / (b_ * a_), Peq_ = r_ / a_;
  // Correct zone = the quadrant defined by the two ZGI lines (N*, P*)
  // "right" = clickN > N*,  "left"  = clickN < N*
  // "up"    = clickP > P*,  "down"  = clickP < P*
  const isCorrectClick = (clickN, clickP) => {
    const okN = correctQuad.includes('right') ? clickN > Neq_ : clickN < Neq_;
    const okP = correctQuad.includes('up')    ? clickP > Peq_ : clickP < Peq_;
    return okN && okP;
  };

  const handleClick = (e) => {
    if (revealed) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) * (W / rect.width);
    const py = (e.clientY - rect.top) * (H / rect.height);
    const pos = fromSvg(px, py);
    const correct = isCorrectClick(pos.N, pos.P);
    setClicked({ px, py, correct });
  };

  // draw arrow showing correct direction
  const dx = correctQuad.includes('right') ? 28 : -28;
  const dy = correctQuad.includes('up') ? -22 : 22;
  const ex = toX(dotN) + dx, ey = toY(dotP) + dy;

  return (
    <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start' }}>
      <div>
        <div style={{ fontSize: 9, color: '#3d7a3f', letterSpacing: 2, marginBottom: 6 }}>
          CLICK WHERE THE SYSTEM MOVES NEXT
        </div>
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}
          style={{ cursor: revealed ? 'default' : 'crosshair', display: 'block' }}
          onClick={handleClick}>
          <rect width={W} height={H} fill="#040d06" rx={6}/>
          <rect x={pad} y={pad} width={iw} height={ih} fill="#060f07"/>
          {/* quadrant lines */}
          <line x1={toX(Neq)} y1={pad} x2={toX(Neq)} y2={pad+ih} stroke="#ff6b00" strokeWidth={1.2} strokeDasharray="4 3" opacity={0.6}/>
          <line x1={pad} y1={toY(Peq)} x2={pad+iw} y2={toY(Peq)} stroke="#22ff3e" strokeWidth={1.2} strokeDasharray="4 3" opacity={0.6}/>
          {/* quadrant labels */}
          {[
            { x: toX(Neq*0.5), y: toY(Peq*0.5), t: "N↑ P↓" },
            { x: toX(Neq*1.5), y: toY(Peq*0.5), t: "N↓ P↓" },
            { x: toX(Neq*0.5), y: toY(Peq*1.5), t: "N↑ P↑" },
            { x: toX(Neq*1.5), y: toY(Peq*1.5), t: "N↓ P↑" },
          ].map((l,i) => (
            <text key={i} x={l.x} y={l.y} textAnchor="middle" fontSize={9} fill="#5a8a5c" fontFamily="monospace">{l.t}</text>
          ))}
          {/* user click */}
          {clicked && (
            <circle cx={clicked.px} cy={clicked.py} r={7}
              fill={clicked.correct ? '#22ff3e44' : '#ff444444'}
              stroke={clicked.correct ? '#22ff3e' : '#ff4444'} strokeWidth={1.5}/>
          )}
          {/* correct arrow (shown after reveal) */}
          {revealed && (
            <g>
              <defs>
                <marker id="arr" markerWidth="6" markerHeight="6" refX="3" refY="3" orient="auto">
                  <path d="M0,0 L6,3 L0,6 Z" fill="#ffd700"/>
                </marker>
              </defs>
              <line x1={toX(dotN)} y1={toY(dotP)} x2={ex} y2={ey}
                stroke="#ffd700" strokeWidth={2} markerEnd="url(#arr)"/>
            </g>
          )}
          {/* current position dot */}
          <circle cx={toX(dotN)} cy={toY(dotP)} r={6} fill="#4fc3f7" opacity={0.9}/>
          <circle cx={toX(dotN)} cy={toY(dotP)} r={3} fill="#fff"/>
          {/* axes */}
          <line x1={pad} x2={pad+iw} y1={pad+ih} y2={pad+ih} stroke="#1a3d1c"/>
          <line x1={pad} y1={pad} x2={pad} y2={pad+ih} stroke="#1a3d1c"/>
          <text x={W/2} y={H-6} textAnchor="middle" fontSize={9} fill="#a0d4a0" fontFamily="monospace">N →</text>
          <text x={10} y={H/2} textAnchor="middle" fontSize={9} fill="#a0d4a0" fontFamily="monospace" transform={`rotate(-90,10,${H/2})`}>P →</text>
          <text x={toX(Neq)+4} y={pad-4} fontSize={8} fill="#ff6b0088" fontFamily="monospace">N*</text>
          <text x={pad+2} y={toY(Peq)-4} fontSize={8} fill="#22ff3e88" fontFamily="monospace">P*</text>
          <text x={toX(dotN)+8} y={toY(dotP)-8} fontSize={9} fill="#4fc3f7" fontFamily="monospace">you are here</text>
        </svg>
      </div>

      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ fontSize: 11, color: '#8ca88e', fontFamily: 'monospace', lineHeight: 1.6 }}>
          <span style={{ color: '#4fc3f7' }}>Blue dot</span> = current position<br/>
          <span style={{ color: '#22ff3e' }}>Green dashed</span> = prey ZGI (P*)<br/>
          <span style={{ color: '#ff6b00' }}>Orange dashed</span> = predator ZGI (N*)<br/><br/>
          Current values:<br/>
          N = {dotN} {dotN > Neq ? '>' : '<'} N* = {Neq.toFixed(0)}<br/>
          P = {dotP} {dotP > Peq ? '>' : '<'} P* = {Peq.toFixed(0)}
        </div>

        {clicked && !revealed && (
          <button onClick={() => setRevealed(true)}
            style={{ padding: '7px 16px', background: '#0d3d1a', border: '1px solid #22ff3e',
              borderRadius: 6, color: '#22ff3e', fontFamily: 'monospace', fontSize: 11,
              cursor: 'pointer', alignSelf: 'flex-start' }}>
            REVEAL →
          </button>
        )}
        {revealed && (
          <div>
            <div style={{ padding: '10px 12px', background: clicked?.correct ? '#0a2a0a' : '#1a0a0a',
              border: `1px solid ${clicked?.correct ? '#22ff3e55' : '#ff444455'}`, borderRadius: 8, marginBottom: 8 }}>
              <div style={{ fontSize: 11, fontFamily: 'monospace', color: clicked?.correct ? '#22ff3e' : '#ff6666', marginBottom: 6 }}>
                {clicked?.correct ? '✓ CORRECT' : '✗ NOT QUITE'} — Arrow shows correct direction
              </div>
              <p style={{ fontSize: 11, color: '#aed3ae', lineHeight: 1.6, margin: 0 }}>{item.exp}</p>
            </div>
            <button onClick={() => onComplete(!!clicked?.correct)}
              style={{ padding: '7px 16px', background: '#0d3d1a', border: '1px solid #22ff3e',
                borderRadius: 6, color: '#22ff3e', fontFamily: 'monospace', fontSize: 11,
                cursor: 'pointer' }}>
              NEXT →
            </button>
          </div>
        )}
        {!clicked && (
          <div style={{ fontSize: 10, color: '#a8e6a8', fontFamily: 'monospace', fontStyle: 'italic' }}>
            Click anywhere on the phase portrait to predict the direction of movement
          </div>
        )}
      </div>
    </div>
  );
}

// ── main quiz section ──────────────────────────────────────────────────────
const quizInitial = { current: 0, score: 0, done: [], revealed: false, selected: null };

function quizReducer(state, action) {
  const total = QUIZ_ITEMS.length;
  switch (action.type) {
    case 'SELECT':
      return { ...state, selected: action.i };
    case 'REVEAL_MC': {
      if (state.selected === null) return state;
      const correct = state.selected === QUIZ_ITEMS[state.current].ans;
      const alreadyDone = state.done.includes(state.current);
      return {
        ...state,
        revealed: true,
        score: (!alreadyDone && correct) ? state.score + 1 : state.score,
        done: alreadyDone ? state.done : [...state.done, state.current],
      };
    }
    case 'COMPLETE': {
      const alreadyDone = state.done.includes(state.current);
      const newDone = alreadyDone ? state.done : [...state.done, state.current];
      const newScore = (!alreadyDone && action.correct) ? state.score + 1 : state.score;
      const finished = newDone.length >= total;
      return {
        ...state,
        score: newScore,
        done: newDone,
        // advance atomically — no intermediate render with stale current
        current: finished ? state.current : Math.min(state.current + 1, total - 1),
        selected: null,
        revealed: false,
      };
    }
    case 'GOTO':
      return { ...state, current: action.i, selected: null, revealed: false };
    case 'RESTART':
      return quizInitial;
    default:
      return state;
  }
}

function QuizSection() {
  const [state, dispatch] = useReducer(quizReducer, quizInitial);
  const { current, score, done, revealed, selected } = state;

  const total = QUIZ_ITEMS.length;
  const allDone = done.length >= total;
  const item = QUIZ_ITEMS[Math.min(current, total - 1)];

  const handleMCReveal = () => dispatch({ type: 'REVEAL_MC' });
  const handleComplete = (correct) => dispatch({ type: 'COMPLETE', correct });
  const isCorrect = selected === item?.ans;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {/* header: progress + accuracy */}
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <div style={{ flex: 1, display: 'flex', gap: 3 }}>
          {QUIZ_ITEMS.map((it, i) => {
            const typeColor = it.type === 'rank' || it.type === 'drag' ? '#ffd700' : it.type === 'phase_click' ? '#4fc3f7' : it.type === 'explore' ? '#a8ff78' : '#22ff3e';
            return (
              <div key={i} onClick={() => dispatch({ type: 'GOTO', i })}
                style={{ flex: 1, height: 5, borderRadius: 2,
                  background: done.includes(i) ? typeColor : i === current ? typeColor+'88' : '#1a3d1c',
                  boxShadow: done.includes(i) ? `0 0 5px ${typeColor}` : 'none',
                  cursor: 'pointer', transition: 'all 0.3s' }}
                title={it.type === 'rank' ? 'Ranking' : it.type === 'drag' ? 'Drag & Drop' : it.type === 'phase_click' ? 'Click Phase Portrait' : 'Multiple Choice'} />
            );
          })}
        </div>
        <span style={{ fontSize: 11, color: '#c8e8c8', fontFamily: 'monospace', whiteSpace: 'nowrap' }}>
          {score}/{total} · {done.length > 0 ? Math.round(score/done.length*100) : 0}% accuracy
        </span>
      </div>

      {/* legend */}
      <div style={{ display: 'flex', gap: 10, fontSize: 11, color: '#c8e8c8', fontFamily: 'monospace', flexWrap: 'wrap' }}>
        <span><span style={{ color: '#22ff3e' }}>■</span> Multiple choice</span>
        <span><span style={{ color: '#a8ff78' }}>■</span> Explore</span>
        <span><span style={{ color: '#ffd700' }}>■</span> Drag & drop</span>
        <span><span style={{ color: '#4fc3f7' }}>■</span> Compare</span>
      </div>

      {allDone ? (
        <div style={{ background: '#060f07', border: '1px solid #22ff3e', borderRadius: 12, padding: '28px 24px', textAlign: 'center' }}>
          <div style={{ fontSize: 24, color: '#22ff3e', fontFamily: 'monospace', textShadow: '0 0 20px #22ff3e', marginBottom: 8 }}>
            SIMULATION COMPLETE
          </div>
          <div style={{ fontSize: 14, color: '#22ff3e', fontFamily: 'monospace', marginBottom: 16 }}>
            {score}/{total} correct · {Math.round(score/total*100)}% accuracy
          </div>
          <button onClick={() => dispatch({ type: 'RESTART' })}
            style={{ padding: '8px 24px', background: '#0d3d1a', border: '1px solid #22ff3e',
              borderRadius: 6, color: '#22ff3e', fontFamily: 'monospace', fontSize: 12,
              cursor: 'pointer', boxShadow: '0 0 12px #22ff3e44' }}>
            ↺ RESTART
          </button>
        </div>
      ) : (
        <div style={{ background: '#060f07', border: '1px solid #1a3d1c', borderRadius: 12, padding: '16px 18px' }}>
          {/* question type badge */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <div style={{ fontSize: 9, color: '#3d7a3f', fontFamily: 'monospace', letterSpacing: 2 }}>
              Q{current+1}/{total}
            </div>
            <div style={{ fontSize: 9, fontFamily: 'monospace', padding: '2px 8px', borderRadius: 3,
              background: item.type==='drag'||item.type==='rank'?'#2a1f00':item.type==='phase_click'?'#001a2e':item.type==='compare'?'#001a2e':item.type==='explore'?'#0a1a08':'#0a1a0a',
              color: item.type==='drag'||item.type==='rank'?'#ffd700':item.type==='phase_click'?'#4fc3f7':item.type==='compare'?'#4fc3f7':item.type==='explore'?'#a8ff78':'#22ff3e',
              border: `1px solid ${item.type==='drag'||item.type==='rank'?'#ffd70044':item.type==='phase_click'?'#4fc3f744':item.type==='explore'?'#a8ff7844':'#22ff3e44'}` }}>
              {item.type==='drag'?'DRAG & DROP':item.type==='phase_click'?'CLICK PHASE PORTRAIT':item.type==='compare'?'COMPARE':item.type==='rank'?'RANKING':item.type==='explore'?'EXPLORE':'MULTIPLE CHOICE'}
            </div>
          </div>

          {/* MULTIPLE CHOICE */}
          {item.type === 'mc' && (
            <div style={{ display: 'grid', gridTemplateColumns: item.sim ? '1fr 1fr' : '1fr', gap: 14 }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {item.opts.map((opt, i) => {
                  let bg = '#0d1f0e', border = '#1a3d1c', col = '#8ca88e';
                  if (selected === i && !revealed) { bg='#0d2a3d'; border='#4fc3f7'; col='#4fc3f7'; }
                  if (revealed && i === item.ans) { bg='#0d2e0d'; border='#22ff3e'; col='#22ff3e'; }
                  if (revealed && selected === i && i !== item.ans) { bg='#2e0d0d'; border='#ff4444'; col='#ff4444'; }
                  return (
                    <div key={i} onClick={() => !revealed && dispatch({ type: 'SELECT', i })}
                      style={{ padding: '9px 13px', background: bg, border: `1px solid ${border}`,
                        borderRadius: 7, cursor: revealed?'default':'pointer', color: col,
                        fontSize: 12, fontFamily: 'monospace', transition: 'all 0.2s',
                        boxShadow: revealed&&i===item.ans?'0 0 8px #22ff3e44':'none' }}>
                      <span style={{ marginRight: 8, opacity: 0.5 }}>{String.fromCharCode(65+i)}.</span>{opt}
                    </div>
                  );
                })}
                {!revealed ? (
                  <button onClick={handleMCReveal} disabled={selected===null}
                    style={{ marginTop: 6, padding: '7px 18px', alignSelf: 'flex-start',
                      background: selected!==null?'#0d3d1a':'#060f07',
                      border: `1px solid ${selected!==null?'#22ff3e':'#1a3d1c'}`,
                      borderRadius: 6, color: selected!==null?'#22ff3e':'#3d5a3f',
                      fontFamily: 'monospace', fontSize: 12,
                      cursor: selected!==null?'pointer':'not-allowed',
                      boxShadow: selected!==null?'0 0 8px #22ff3e33':'none' }}>
                    CHECK ANSWER →
                  </button>
                ) : (
                  <div>
                    <div style={{ padding: '10px 13px', background: isCorrect?'#0a2a0a':'#2a0a0a',
                      border: `1px solid ${isCorrect?'#22ff3e55':'#ff444455'}`, borderRadius: 8, marginBottom: 8 }}>
                      <div style={{ fontSize: 11, fontFamily: 'monospace', color: isCorrect?'#22ff3e':'#ff6666', marginBottom: 5 }}>
                        {isCorrect ? '✓ CORRECT' : '✗ INCORRECT — EXPLANATION:'}
                      </div>
                      <p style={{ fontSize: 12, color: '#aed3ae', lineHeight: 1.6, margin: 0 }}>{item.exp}</p>
                    </div>
                    <button onClick={advance}
                      style={{ padding: '7px 18px', background: '#0d3d1a', border: '1px solid #22ff3e',
                        borderRadius: 6, color: '#22ff3e', fontFamily: 'monospace', fontSize: 12,
                        cursor: 'pointer', boxShadow: '0 0 8px #22ff3e33' }}>
                      NEXT QUESTION →
                    </button>
                  </div>
                )}
              </div>
              {item.sim && <QuizMiniSim simParams={item.sim} revealed={revealed} />}
            </div>
          )}

          {/* RANK */}
          {item.type === 'rank' && <RankQuestion key={current} item={item} onComplete={handleComplete} />}

          {/* EXPLORE */}
          {item.type === 'explore' && <ExploreQuestion key={current} item={item} onComplete={handleComplete} />}

          {/* DRAG & DROP */}
          {item.type === 'drag' && <DragQuestion key={current} item={item} onComplete={handleComplete} />}

          {/* PHASE CLICK */}
          {item.type === 'compare' && <CompareQuestion key={current} item={item} onComplete={handleComplete} />}
          {item.type === 'phase_click' && <PhaseClickQuestion key={current} item={item} onComplete={handleComplete} />}
        </div>
      )}
    </div>
  );
}

// ── main app ──// ── main app ──────────────────────────────────────────────────────────────
const TABS = [
  { id: "sim", label: "🔬 LIVE SIM" },
  { id: "isoclines", label: "📐 ISOCLINES" },
  { id: "enrichment", label: "🌿 ENRICHMENT" },
  { id: "quiz", label: "⚡ QUIZ" },
];

export default function App() {
  const [tab, setTab] = useState("sim");

  // simulation params
  const [r, setR] = useState(0.5);
  const [a, setA] = useState(0.05);
  const [d, setD] = useState(0.3);
  const [b, setB] = useState(0.6);
  const [K, setK] = useState(Infinity);
  const [h, setH] = useState(0.0);
  const [useK, setUseK] = useState(false);
  const [useH, setUseH] = useState(false);
  const [Kval, setKval] = useState(150);
  const [hval, setHval] = useState(0.1);

  const [running, setRunning] = useState(true);
  const [N0, setN0] = useState(50);
  const [P0, setP0] = useState(12);
  const [history, setHistory] = useState([[50, 12]]);
  const stateRef = useRef({ N: 50, P: 12 });
  const tickRef = useRef(null);

  const actualK = useK ? Kval : Infinity;
  const actualH = useH ? hval : 0;

  // real-time simulation
  useEffect(() => {
    if (!running) return;
    const tick = () => {
      let { N, P } = stateRef.current;
      const basicLV = actualK === Infinity && actualH === 0;
      for (let i = 0; i < 3; i++) {
        if (basicLV) {
          // Semi-implicit (symplectic) Euler: update N first, use new N for dP -> closed orbits
          N = Math.max(0, N + (r * N - a * N * P) * 0.05);
          P = Math.max(0, P + (b * a * N * P - d * P) * 0.05);
        } else {
          const feed = actualH > 0 ? (a * N) / (1 + a * actualH * N) : a * N;
          const grow = actualK < Infinity ? Math.max(0, 1 - N / actualK) : 1;
          const dN = r * N * grow - feed * P;
          const dP = b * feed * P - d * P;
          N = Math.max(0, N + dN * 0.05);
          P = Math.max(0, P + dP * 0.05);
        }
        if (N > 5000) N = 5000;
        if (P > 5000) P = 5000;
      }
      stateRef.current = { N, P };
      setHistory(h => {
        const next = [...h, [N, P]];
        return next.length > 600 ? next.slice(-600) : next;
      });
      tickRef.current = setTimeout(tick, 50);
    };
    tick();
    return () => clearTimeout(tickRef.current);
  }, [running, r, a, d, b, actualK, actualH]);

  const resetSim = (n0 = N0, p0 = P0) => {
    stateRef.current = { N: n0, P: p0 };
    setHistory([[n0, p0]]);
  };

  const N = stateRef.current.N, P = stateRef.current.P;
  const Neq = d / (b * a);
  const Peq = r / a;

  // ── ISOCLINES TAB ──────────────────────────────────────────────────────
  const [isoR, setIsoR] = useState(0.5);
  const [isoA, setIsoA] = useState(0.05);
  const [isoD, setIsoD] = useState(0.3);
  const [isoB, setIsoB] = useState(0.6);
  const [isoK, setIsoK] = useState(200);
  const [isoH, setIsoH] = useState(0.08);

  const isoNeq = isoD / (isoB * isoA);
  const isoPeq = isoR / isoA;

  // draw isocline chart
  const IsoChart = useMemo(() => {
    const W = 420, H = 280, pad = 44;
    const iw = W - 2 * pad, ih = H - 2 * pad;
    const mxN = isoK * 1.3, mxP = isoPeq * 2.5;
    const toX = n => pad + clamp(n / mxN, 0, 1) * iw;
    const toY = p => pad + ih - clamp(p / mxP, 0, 1) * ih;

    // prey hump isocline: P = (r*(1-N/K)) / (a*N/(1+a*h*N))
    const preyIso = [];
    for (let ni = 1; ni < 200; ni++) {
      const N_ = (ni / 200) * mxN;
      const feed = (isoA * N_) / (1 + isoA * isoH * N_);
      if (feed < 0.001) continue;
      const P_ = isoR * N_ * (1 - N_ / isoK) / feed;
      if (P_ < 0 || P_ > mxP * 1.1) continue;
      preyIso.push([N_, P_]);
    }
    const preyPath = preyIso.map(([n, p], i) =>
      `${i === 0 ? "M" : "L"}${toX(n).toFixed(1)},${toY(p).toFixed(1)}`
    ).join(" ");

    // peak of hump
    let peakN = 0, peakP = 0;
    preyIso.forEach(([n, p]) => { if (p > peakP) { peakP = p; peakN = n; } });

    const xEq = toX(isoNeq), yEq = toY(isoPeq);
    const stable = isoNeq > peakN;

    return { W, H, pad, iw, ih, mxN, mxP, toX, toY, preyPath, xEq, yEq, peakN, peakP, stable, preyIso };
  }, [isoR, isoA, isoD, isoB, isoK, isoH, isoNeq, isoPeq]);

  // ── ENRICHMENT TAB ─────────────────────────────────────────────────────
  const [enrK, setEnrK] = useState(120);
  // Fixed: explicit dependency arrays (even for constants) prevents stale-closure bugs if params are ever lifted
  const enrLow  = useMemo(() => runLV({ r: 0.5, a: 0.05, d: 0.3, b: 0.6, N0: 50, P0: 12, K: 100, h: 0.1, steps: 2000 }), []);
  const enrHigh = useMemo(() => runLV({ r: 0.5, a: 0.05, d: 0.3, b: 0.6, N0: 50, P0: 12, K: 400, h: 0.1, steps: 2000 }), []);
  const enrCustom = useMemo(() => runLV({ r: 0.5, a: 0.05, d: 0.3, b: 0.6, N0: 50, P0: 12, K: enrK, h: 0.1, steps: 2000 }), [enrK]);

  const EnrChart = ({ data, label, color }) => {
    const W = 200, H = 100, pl = 28, pb = 20, pt = 8, pr = 8;
    const iw = W - pl - pr, ih = H - pt - pb;
    const step = Math.max(1, Math.floor(data.Ns.length / 150));
    const Np = [], Pp = [];
    for (let i = 0; i < Math.min(data.Ns.length, 2000); i += step) { Np.push(data.Ns[i]); Pp.push(data.Ps[i]); }
    const mx = Math.max(...Np, ...Pp, 1);
    const line = (arr, c) => arr.map((v, i) => `${i === 0 ? "M" : "L"}${(pl + (i / (arr.length - 1)) * iw).toFixed(1)},${(pt + ih - clamp(v / mx, 0, 1) * ih).toFixed(1)}`).join(" ");
    return (
      <div>
        <div style={{ fontSize: 10, color, fontFamily: "monospace", marginBottom: 4, textShadow: `0 0 6px ${color}` }}>{label}</div>
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
          <rect width={W} height={H} fill="#040d06" rx={6} />
          <path d={line(Np, "#22ff3e")} fill="none" stroke="#22ff3e" strokeWidth={1.2} />
          <path d={line(Pp, "#ff6b00")} fill="none" stroke="#ff6b00" strokeWidth={1.2} />
        </svg>
      </div>
    );
  };

  const maxHistN = Math.max(...history.map(([n]) => n), Neq * 1.1, 1);
  const maxHistP = Math.max(...history.map(([, p]) => p), Peq * 1.1, 1);

  return (
    <div style={{ minHeight: "100vh", background: "#020a02", fontFamily: "monospace", color: "#c8e6c9", padding: "0 0 40px 0" }}>
      {/* header */}
      <div style={{ background: "linear-gradient(180deg, #040d04 0%, #020a02 100%)", borderBottom: "1px solid #1a3d1c", padding: "20px 24px 16px" }}>
        <div style={{ maxWidth: 960, margin: "0 auto" }}>
          <div style={{ fontSize: 10, color: "#a8e6a8", letterSpacing: 4, marginBottom: 4 }}>ECOLOGY SIM v2.0 ◆ PREDATOR-PREY DYNAMICS</div>
          <h1 style={{ fontSize: 24, fontWeight: 900, color: "#22ff3e", textShadow: "0 0 20px #22ff3e66", margin: 0, letterSpacing: 1 }}>
            LOTKA-VOLTERRA
          </h1>
          <div style={{ fontSize: 11, color: "#a8e6a8", marginTop: 2 }}>Interactive Simulation — Community Ecology</div>
        </div>
      </div>

      {/* tabs */}
      <div style={{ background: "#030a03", borderBottom: "1px solid #1a3d1c", padding: "0 24px" }}>
        <div style={{ maxWidth: 960, margin: "0 auto", display: "flex", gap: 0 }}>
          {TABS.map(t => (
            <button key={t.id} onClick={() => setTab(t.id)}
              style={{ padding: "12px 16px", background: "none", border: "none", borderBottom: `2px solid ${tab === t.id ? "#22ff3e" : "transparent"}`,
                color: tab === t.id ? "#22ff3e" : "#7acc7a", fontSize: 11, cursor: "pointer",
                fontFamily: "monospace", letterSpacing: 1, transition: "all 0.2s",
                textShadow: tab === t.id ? "0 0 8px #22ff3e" : "none" }}>
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div style={{ maxWidth: 960, margin: "0 auto", padding: "10px 16px" }}>

        {/* ── LIVE SIM TAB ── */}
        {tab === "sim" && (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 220px", gap: 10, alignItems: "start" }}>

            {/* LEFT COLUMN: all visualisations stacked */}
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <div style={{ fontSize: 10, color: "#a8e6a8", letterSpacing: 2 }}>ECOSYSTEM VIEW</div>
              <EcosystemCanvas N={N} P={P} maxN={200} maxP={80} />

              <div style={{ fontSize: 10, color: "#a8e6a8", letterSpacing: 2, marginTop: 2 }}>OSCILLOSCOPE</div>
              <OscilloChart history={history} maxVal={Math.max(maxHistN, maxHistP) * 1.1} />

              <div style={{ display: "grid", gridTemplateColumns: "auto 1fr", gap: 10, alignItems: "start" }}>
                <div>
                  <div style={{ fontSize: 10, color: "#a8e6a8", letterSpacing: 2, marginBottom: 4 }}>PHASE PORTRAIT</div>
                  <PhasePortrait history={history} Neq={Neq} Peq={Peq} maxN={maxHistN} maxP={maxHistP} />
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  <StabilityMeter history={history} />
                  <div style={{ background: "#040d06", border: "1px solid #1a3d1c", borderRadius: 6, padding: "8px 10px" }}>
                    <div style={{ fontSize: 10, color: "#a8e6a8", marginBottom: 6 }}>EQUILIBRIUM</div>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 4 }}>
                      {[
                        { label: "N*", val: Neq.toFixed(1), formula: "d/(β·α)", color: "#22ff3e" },
                        { label: "P*", val: Peq.toFixed(1), formula: "r/α", color: "#ff6b00" },
                        { label: "N now", val: N.toFixed(1), formula: "live", color: "#a8ff78" },
                        { label: "P now", val: P.toFixed(1), formula: "live", color: "#ffb347" },
                      ].map((item, i) => (
                        <div key={i} style={{ padding: "5px 7px", background: "#060f07", borderRadius: 4, border: `1px solid ${item.color}22` }}>
                          <div style={{ fontSize: 8, color: "#a8e6a8", marginBottom: 1 }}>{item.label}</div>
                          <div style={{ fontSize: 14, color: item.color, fontWeight: "bold", textShadow: `0 0 6px ${item.color}55` }}>{item.val}</div>
                          <div style={{ fontSize: 8, color: "#a8e6a8" }}>{item.formula}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* RIGHT COLUMN: controls panel, scrollable if needed */}
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <div style={{ display: "flex", gap: 6 }}>
                <button onClick={() => setRunning(r => !r)}
                  style={{ flex: 1, padding: "5px 0", background: running ? "#0d2e0d" : "#2e0d0d",
                    border: `1px solid ${running ? "#22ff3e" : "#ff4444"}`, borderRadius: 5,
                    color: running ? "#22ff3e" : "#ff4444", fontSize: 10, cursor: "pointer", fontFamily: "monospace",
                    boxShadow: `0 0 6px ${running ? "#22ff3e" : "#ff4444"}33` }}>
                  {running ? "⏸ PAUSE" : "▶ RUN"}
                </button>
                <button onClick={() => resetSim()}
                  style={{ flex: 1, padding: "5px 0", background: "#0d1f0e",
                    border: "1px solid #2a5a2c", borderRadius: 5, color: "#a8e6a8",
                    fontSize: 10, cursor: "pointer", fontFamily: "monospace" }}>
                  ↺ RESET
                </button>
              </div>

              <div style={{ background: "#040d06", border: "1px solid #1a3d1c", borderRadius: 8, padding: "10px 10px" }}>
                <div style={{ fontSize: 10, color: "#a8e6a8", marginBottom: 6, letterSpacing: 2 }}>PREY</div>
                <NeonSlider label="Growth rate" symbol="r" value={r} min={0.1} max={2} step={0.05} onChange={v => { setR(v); resetSim(); }} color="#22ff3e" />
                <NeonSlider label="Attack rate" symbol="α" value={a} min={0.01} max={0.15} step={0.005} onChange={v => { setA(v); resetSim(); }} color="#22ff3e" />

                <div style={{ fontSize: 10, color: "#a8e6a8", marginTop: 6, marginBottom: 6, letterSpacing: 2 }}>PREDATOR</div>
                <NeonSlider label="Death rate" symbol="d" value={d} min={0.05} max={1} step={0.05} onChange={v => { setD(v); resetSim(); }} color="#ff6b00" />
                <NeonSlider label="Conversion" symbol="β" value={b} min={0.1} max={1} step={0.05} onChange={v => { setB(v); resetSim(); }} color="#ff6b00" />

                <div style={{ fontSize: 10, color: "#a8e6a8", fontWeight: "bold", marginTop: 6, marginBottom: 6, letterSpacing: 2, borderTop: "1px solid #1a3d1c", paddingTop: 6 }}>INITIAL CONDITIONS</div>
                <NeonSlider label="Initial prey" symbol="N₀" value={N0} min={1} max={400} step={1} onChange={v => { setN0(v); resetSim(v, P0); }} color="#22ff3e" />
                <NeonSlider label="Initial pred." symbol="P₀" value={P0} min={1} max={150} step={1} onChange={v => { setP0(v); resetSim(N0, v); }} color="#ff6b00" />

                <div style={{ fontSize: 10, color: "#a8e6a8", fontWeight: "bold", marginTop: 6, marginBottom: 6, letterSpacing: 2, borderTop: "1px solid #1a3d1c", paddingTop: 6 }}>EXTENSIONS</div>
                <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 6 }}>
                  <div onClick={() => { setUseK(v => !v); resetSim(); }}
                    style={{ width: 28, height: 14, background: useK ? "#0d3d1a" : "#0d1f0e", borderRadius: 7,
                      border: `1px solid ${useK ? "#22ff3e" : "#2a5a2c"}`, cursor: "pointer", position: "relative",
                      boxShadow: useK ? "0 0 5px #22ff3e44" : "none", transition: "all 0.2s", flexShrink: 0 }}>
                    <div style={{ position: "absolute", top: 2, left: useK ? 12 : 2, width: 9, height: 9,
                      background: useK ? "#22ff3e" : "#2a5a2c", borderRadius: "50%", transition: "all 0.2s" }} />
                  </div>
                  <span style={{ fontSize: 10, color: useK ? "#22ff3e" : "#7ab87c", fontSize: 11 }}>Logistic growth (K)</span>
                </div>
                {useK && <NeonSlider label="Carrying cap." symbol="K" value={Kval} min={60} max={500} step={10} onChange={v => { setKval(v); resetSim(); }} color="#a8ff78" />}

                <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 6 }}>
                  <div onClick={() => { setUseH(v => !v); resetSim(); }}
                    style={{ width: 28, height: 14, background: useH ? "#3d1a0d" : "#0d1f0e", borderRadius: 7,
                      border: `1px solid ${useH ? "#ff6b00" : "#2a5a2c"}`, cursor: "pointer", position: "relative",
                      boxShadow: useH ? "0 0 5px #ff6b0044" : "none", transition: "all 0.2s", flexShrink: 0 }}>
                    <div style={{ position: "absolute", top: 2, left: useH ? 12 : 2, width: 9, height: 9,
                      background: useH ? "#ff6b00" : "#2a5a2c", borderRadius: "50%", transition: "all 0.2s" }} />
                  </div>
                  <span style={{ fontSize: 10, color: useH ? "#ff6b00" : "#7ab87c", fontSize: 11 }}>Type II response (h)</span>
                </div>
                {useH && <NeonSlider label="Handling time" symbol="h" value={hval} min={0.01} max={0.5} step={0.01} onChange={v => { setHval(v); resetSim(); }} color="#ffd700" />}
              </div>

              <div style={{ background: "#0a1a0a", border: "1px solid #1a3d1c", borderRadius: 6, padding: "7px 9px", fontSize: 10, color: "#a8e6a8", lineHeight: 1.6 }}>
                💡 Enable K + h then raise K → <span style={{ color: "#ffd700" }}>Paradox of Enrichment</span>
              </div>
            </div>

          </div>
        )}

        {/* ── ISOCLINES TAB ── */}
        {tab === "isoclines" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <div style={{ background: "#060f07", border: "1px solid #1a3d1c", borderRadius: 10, padding: 14 }}>
              <div style={{ fontSize: 10, color: "#a8e6a8", marginBottom: 4, letterSpacing: 2 }}>CONCEPT</div>
              <p style={{ fontSize: 12, color: "#c8e8c8", lineHeight: 1.7, margin: 0 }}>
                Zero Growth Isoclines (ZGIs) define conditions where each population neither grows nor declines.
                <span style={{ color: "#22ff3e" }}> Green line</span>: prey ZGI (hump-shaped with realistic model).
                <span style={{ color: "#ff6b00" }}> Orange line</span>: predator ZGI (vertical).
                The <span style={{ color: "#ffffff" }}>white dot</span> marks the equilibrium. Stable if the intersection is on the <span style={{ color: "#22ff3e" }}>negative slope</span> of the hump.
              </p>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: 16, alignItems: "start" }}>
              <div style={{ background: "#040d06", border: "1px solid #1a3d1c", borderRadius: 10, padding: 14 }}>
                <NeonSlider label="Prey growth rate" symbol="r" value={isoR} min={0.1} max={2} step={0.05} onChange={setIsoR} color="#22ff3e" />
                <NeonSlider label="Carrying capacity" symbol="K" value={isoK} min={50} max={600} step={10} onChange={setIsoK} color="#a8ff78" />
                <NeonSlider label="Attack rate" symbol="α" value={isoA} min={0.01} max={0.15} step={0.005} onChange={setIsoA} color="#22ff3e" />
                <NeonSlider label="Handling time" symbol="h" value={isoH} min={0.01} max={0.4} step={0.01} onChange={setIsoH} color="#ffd700" />
                <NeonSlider label="Predator death" symbol="d" value={isoD} min={0.05} max={1} step={0.05} onChange={setIsoD} color="#ff6b00" />
                <NeonSlider label="Conversion eff." symbol="β" value={isoB} min={0.1} max={1} step={0.05} onChange={setIsoB} color="#ff6b00" />
              </div>

              <div>
                <div style={{ fontSize: 10, color: "#a8e6a8", marginBottom: 6, letterSpacing: 2 }}>PHASE SPACE</div>
                <svg width={IsoChart.W} height={IsoChart.H} viewBox={`0 0 ${IsoChart.W} ${IsoChart.H}`}>
                  <rect width={IsoChart.W} height={IsoChart.H} fill="#040d06" rx={10} />
                  <rect x={IsoChart.pad} y={IsoChart.pad} width={IsoChart.iw} height={IsoChart.ih} fill="#060f07" />
                  {/* grid */}
                  {[0.25, 0.5, 0.75].map((f, i) => (
                    <g key={i}>
                      <line x1={IsoChart.pad} x2={IsoChart.pad + IsoChart.iw} y1={IsoChart.pad + f * IsoChart.ih} y2={IsoChart.pad + f * IsoChart.ih} stroke="#0f2e10" strokeWidth={0.6} />
                      <line x1={IsoChart.pad + f * IsoChart.iw} y1={IsoChart.pad} x2={IsoChart.pad + f * IsoChart.iw} y2={IsoChart.pad + IsoChart.ih} stroke="#0f2e10" strokeWidth={0.6} />
                    </g>
                  ))}
                  {/* zones */}
                  {IsoChart.xEq > IsoChart.pad && IsoChart.yEq > IsoChart.pad && (
                    <>
                      <rect x={IsoChart.pad} y={IsoChart.yEq} width={IsoChart.xEq - IsoChart.pad} height={IsoChart.ih - (IsoChart.yEq - IsoChart.pad)} fill="#22ff3e08" />
                      <rect x={IsoChart.xEq} y={IsoChart.pad} width={IsoChart.iw - (IsoChart.xEq - IsoChart.pad)} height={IsoChart.yEq - IsoChart.pad} fill="#ff6b0008" />
                    </>
                  )}
                  {/* prey isocline */}
                  {IsoChart.preyPath && <path d={IsoChart.preyPath} fill="none" stroke="#22ff3e" strokeWidth={2.5} style={{ filter: "drop-shadow(0 0 4px #22ff3e)" }} />}
                  {/* predator isocline */}
                  {IsoChart.xEq > IsoChart.pad && IsoChart.xEq < IsoChart.pad + IsoChart.iw && (
                    <line x1={IsoChart.xEq} y1={IsoChart.pad} x2={IsoChart.xEq} y2={IsoChart.pad + IsoChart.ih} stroke="#ff6b00" strokeWidth={2.5} style={{ filter: "drop-shadow(0 0 4px #ff6b00)" }} />
                  )}
                  {/* K line */}
                  <line x1={IsoChart.toX(isoK)} y1={IsoChart.pad} x2={IsoChart.toX(isoK)} y2={IsoChart.pad + IsoChart.ih} stroke="#ffffff" strokeWidth={1} strokeDasharray="4 4" opacity={0.3} />
                  <text x={IsoChart.toX(isoK) + 3} y={IsoChart.pad + 10} fontSize={9} fill="#ffffff" opacity={0.4} fontFamily="monospace">K</text>
                  {/* peak */}
                  {IsoChart.peakN > 0 && (
                    <circle cx={IsoChart.toX(IsoChart.peakN)} cy={IsoChart.toY(IsoChart.peakP)} r={4} fill="none" stroke="#ffd700" strokeWidth={1.5} strokeDasharray="2 2" />
                  )}
                  {/* equilibrium point */}
                  {IsoChart.xEq > IsoChart.pad && IsoChart.yEq > IsoChart.pad && (
                    <>
                      <circle cx={IsoChart.xEq} cy={IsoChart.yEq} r={8} fill="none" stroke={IsoChart.stable ? "#22ff3e" : "#ff4444"} strokeWidth={1} opacity={0.5} />
                      <circle cx={IsoChart.xEq} cy={IsoChart.yEq} r={4} fill={IsoChart.stable ? "#22ff3e" : "#ff4444"} style={{ filter: `drop-shadow(0 0 6px ${IsoChart.stable ? "#22ff3e" : "#ff4444"})` }} />
                    </>
                  )}
                  {/* axes */}
                  <line x1={IsoChart.pad} x2={IsoChart.pad + IsoChart.iw} y1={IsoChart.pad + IsoChart.ih} y2={IsoChart.pad + IsoChart.ih} stroke="#2a5a2c" />
                  <line x1={IsoChart.pad} y1={IsoChart.pad} x2={IsoChart.pad} y2={IsoChart.pad + IsoChart.ih} stroke="#2a5a2c" />
                  <text x={IsoChart.pad + IsoChart.iw / 2} y={IsoChart.H - 8} textAnchor="middle" fontSize={10} fill="#a0d4a0" fontFamily="monospace">PREY DENSITY (N)</text>
                  <text x={14} y={IsoChart.pad + IsoChart.ih / 2} textAnchor="middle" fontSize={10} fill="#a0d4a0" fontFamily="monospace" transform={`rotate(-90,14,${IsoChart.pad + IsoChart.ih / 2})`}>PREDATOR (P)</text>
                  {/* stability label */}
                  <rect x={IsoChart.pad + 4} y={IsoChart.pad + 4} width={90} height={18} rx={4} fill="#040d06" opacity={0.8} />
                  <text x={IsoChart.pad + 8} y={IsoChart.pad + 16} fontSize={9} fill={IsoChart.stable ? "#22ff3e" : "#ff4444"} fontFamily="monospace" style={{ filter: `drop-shadow(0 0 4px ${IsoChart.stable ? "#22ff3e" : "#ff4444"})` }}>
                    {IsoChart.stable ? "✓ STABLE" : "✗ UNSTABLE"}
                  </text>
                </svg>
                {/* legend */}
                <div style={{ display: "flex", gap: 12, marginTop: 8, fontSize: 10, fontFamily: "monospace" }}>
                  <span style={{ color: "#22ff3e" }}>━ Prey ZGI</span>
                  <span style={{ color: "#ff6b00" }}>━ Pred. ZGI</span>
                  <span style={{ color: "#ffd700", opacity: 0.7 }}>◯ Hump peak</span>
                </div>
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              {[
                { zone: "N↑  P↓", desc: "Below prey ZGI, below pred. ZGI: prey grows, predators starve", col: "#22ff3e" },
                { zone: "N↓  P↑", desc: "Above prey ZGI, above pred. ZGI: prey over-hunted, predators boom", col: "#ff6b00" },
                { zone: "N↓  P↓", desc: "Below prey ZGI, above pred. ZGI: too many predators, prey collapse", col: "#ffd700" },
                { zone: "N↑  P↑", desc: "Above prey ZGI, below pred. ZGI: abundant prey, predators grow", col: "#4fc3f7" },
              ].map((item, i) => (
                <div key={i} style={{ padding: "8px 12px", background: "#040d06", border: `1px solid ${item.col}33`, borderRadius: 8 }}>
                  <div style={{ fontSize: 13, color: item.col, fontWeight: "bold", marginBottom: 4, textShadow: `0 0 6px ${item.col}` }}>{item.zone}</div>
                  <div style={{ fontSize: 10, color: "#a8e6a8", lineHeight: 1.5 }}>{item.desc}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── ENRICHMENT TAB ── */}
        {tab === "enrichment" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <div style={{ background: "#0a1a08", border: "1px solid #2a5a1a", borderRadius: 12, padding: 18 }}>
              <div style={{ fontSize: 12, color: "#ffd700", fontWeight: "bold", marginBottom: 8, textShadow: "0 0 10px #ffd70066" }}>
                🌿 THE PARADOX OF ENRICHMENT — Rosenzweig 1971
              </div>
              <p style={{ fontSize: 12, color: "#c8e8c8", lineHeight: 1.8, margin: 0 }}>
                Adding more resources to the prey's environment — increasing <span style={{ color: "#a8ff78" }}>K</span> — seems like it should stabilize the predator-prey system.
                Instead, beyond a critical threshold, it <span style={{ color: "#ff4444" }}>destabilizes</span> it.
                The reason: higher K shifts the isocline intersection from the <span style={{ color: "#22ff3e" }}>stable negative-slope region</span> to the
                <span style={{ color: "#ff4444" }}> unstable positive-slope region</span> of the hump-shaped prey isocline.
              </p>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12 }}>
              <EnrChart data={enrLow} label="K = 100 → STABLE" color="#22ff3e" />
              <EnrChart data={enrHigh} label="K = 400 → UNSTABLE" color="#ff4444" />
              <div>
                <NeonSlider label="Try your own K" symbol="K" value={enrK} min={60} max={500} step={10} onChange={setEnrK} color="#ffd700" />
                <EnrChart data={enrCustom} label={`K = ${enrK} → ?`} color="#ffd700" />
              </div>
            </div>

            <div style={{ background: "#040d06", border: "1px solid #1a3d1c", borderRadius: 10, padding: 16 }}>
              <div style={{ fontSize: 10, color: "#a8e6a8", marginBottom: 10, letterSpacing: 2 }}>THE MECHANISM — STEP BY STEP</div>
              {[
                { step: "01", title: "Logistic growth → hump-shaped prey isocline", desc: "When prey has a carrying capacity K and predators have Type II functional response, the prey ZGI becomes hump-shaped: rises then falls.", col: "#22ff3e" },
                { step: "02", title: "Intersection position determines stability", desc: "If the predator isocline (vertical) crosses the prey isocline on its NEGATIVE slope (right of peak) → stable equilibrium.", col: "#a8ff78" },
                { step: "03", title: "Increasing K shifts the peak rightward", desc: "Higher K expands the hump. The crossing point may now fall on the POSITIVE slope (left of peak).", col: "#ffd700" },
                { step: "04", title: "Positive slope = amplifying oscillations", desc: "On the positive slope, prey growth rate increases with density → perturbations grow instead of damping → limit cycles → extinction risk.", col: "#ff4444" },
              ].map(item => (
                <div key={item.step} style={{ display: "flex", gap: 12, marginBottom: 12 }}>
                  <div style={{ fontSize: 18, color: item.col, fontWeight: 900, fontFamily: "monospace", minWidth: 28, textShadow: `0 0 8px ${item.col}` }}>{item.step}</div>
                  <div>
                    <div style={{ fontSize: 12, color: item.col, marginBottom: 3 }}>{item.title}</div>
                    <div style={{ fontSize: 11, color: "#a8e6a8", lineHeight: 1.6 }}>{item.desc}</div>
                  </div>
                </div>
              ))}
            </div>

            <div style={{ padding: "12px 16px", background: "#1a1a04", border: "1px solid #5a5a1a", borderRadius: 8, fontSize: 11, color: "#c8c880", lineHeight: 1.7 }}>
              <strong style={{ color: "#ffd700" }}>Real-world example:</strong> Lake eutrophication — excess nutrient runoff increases algal K.
              Instead of stabilizing the fish-algae system, it can trigger boom-bust cycles and ecosystem collapse.
              More food → less stability. The paradox is real.
            </div>
          </div>
        )}

        {/* ── QUIZ TAB ── */}
        {tab === "quiz" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <div style={{ background: "#060f07", border: "1px solid #1a3d1c", borderRadius: 10, padding: 14 }}>
              <div style={{ fontSize: 10, color: "#a8e6a8", letterSpacing: 2, marginBottom: 4 }}>SELF-ASSESSMENT</div>
              <p style={{ fontSize: 12, color: "#a8e6a8", margin: 0 }}>
                7 questions covering all lecture material. Select an answer → Check → Read the explanation.
                Navigate between questions using the progress bar above.
              </p>
            </div>
            <QuizSection />
          </div>
        )}
      </div>
    </div>
  );
}
