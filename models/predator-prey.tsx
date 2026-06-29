import { useState, useEffect, useRef, useMemo } from "react";

/* ═══════════════════════════════════════════════════════════════
   TWO WORLDS — The Coexistence Mystery
   Clean, light design. Large readable fonts. High contrast.
   ═══════════════════════════════════════════════════════════════ */

const fl = document.createElement("link");
fl.rel = "stylesheet";
fl.href = "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=DM+Serif+Display:ital@0;1&display=swap";
document.head.appendChild(fl);

const F = {
  sans: "'Inter', -apple-system, system-ui, sans-serif",
  serif: "'DM Serif Display', Georgia, serif",
};

const C = {
  bg: "#f8f6f1",
  card: "#ffffff",
  text: "#1a1a1a",
  textMid: "#4a4a4a",
  textLight: "#7a7a7a",
  border: "#e0ddd5",
  accent: "#b8860b",
  accentLight: "#f5ecd0",
  grassA: "#d4830a",
  grassB: "#3a8a3a",
  grassBg: "#f0f7ed",
  grassBorder: "#c0d8b8",
  reefA: "#2878a8",
  reefB: "#a07040",
  reefBg: "#edf4f8",
  reefBorder: "#b8d0e0",
  success: "#2a8a4a",
  successBg: "#eaf5ee",
  danger: "#c83030",
  dangerBg: "#fdeaea",
};

/* ═══════ STYLES ═══════ */
const GCSS = document.createElement("style");
GCSS.textContent = `
  @keyframes fadeUp { from { opacity:0; transform:translateY(14px) } to { opacity:1; transform:translateY(0) } }
  @keyframes fadeIn { from { opacity:0 } to { opacity:1 } }
  @keyframes pulse { 0%,100% { transform:scale(1) } 50% { transform:scale(1.05) } }
  @keyframes shake { 0%,100% { transform:translateX(0) } 20% { transform:translateX(-3px) } 40% { transform:translateX(3px) } 60% { transform:translateX(-2px) } 80% { transform:translateX(2px) } }
  @keyframes dropIn { from { opacity:0; transform:translateY(-20px) scale(.9) } to { opacity:1; transform:translateY(0) scale(1) } }
  @keyframes slideR { from { transform:translateX(-16px); opacity:0 } to { transform:translateX(0); opacity:1 } }
  .hw-lift { transition: transform .15s, box-shadow .15s }
  .hw-lift:hover { transform: translateY(-1px); box-shadow: 0 4px 12px #00000012 }
  * { box-sizing: border-box }
`;
document.head.appendChild(GCSS);

/* ═══════ ANIMATED GRASSLAND (Canvas) ═══════ */
function GrasslandAnim({ state }) {
  const canvasRef = useRef(null);
  const frameRef = useRef(0);
  const particlesRef = useRef([]);
  const isFert = state === "fertilized" || state === "collapsed";
  const collapsed = state === "collapsed";

  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const ctx = cv.getContext("2d");
    const W = cv.width, H = cv.height;
    let raf;

    if (isFert && particlesRef.current.length < 25) {
      particlesRef.current = Array.from({ length: 25 }, () => ({
        x: Math.random() * W, y: H * 0.56 + Math.random() * H * 0.38,
        r: 1.5 + Math.random() * 2, speed: 0.15 + Math.random() * 0.3,
        phase: Math.random() * Math.PI * 2,
      }));
    }
    if (!isFert) particlesRef.current = [];

    const draw = () => {
      frameRef.current++;
      const t = frameRef.current * 0.018;
      ctx.clearRect(0, 0, W, H);

      // Sky
      const sky = ctx.createLinearGradient(0, 0, 0, H * 0.55);
      sky.addColorStop(0, isFert ? "#c8e8c0" : "#c0ddf0");
      sky.addColorStop(1, isFert ? "#e8f0c8" : "#e8e8d0");
      ctx.fillStyle = sky;
      ctx.beginPath(); ctx.roundRect(0, 0, W, H, [10, 10, 0, 0]); ctx.fill();

      // Sun
      ctx.fillStyle = "#f0d860"; ctx.globalAlpha = 0.35;
      ctx.beginPath(); ctx.arc(W * 0.82, H * 0.14, 22, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 0.12;
      ctx.beginPath(); ctx.arc(W * 0.82, H * 0.14, 36, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;

      // Clouds
      const drawCloud = (cx, cy, s) => {
        const dx = Math.sin(t * 0.2) * 4;
        ctx.fillStyle = "#fff"; ctx.globalAlpha = 0.5;
        ctx.beginPath(); ctx.arc(cx + dx, cy, s, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(cx - s * 0.65 + dx, cy + 2, s * 0.65, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(cx + s * 0.55 + dx, cy + 1, s * 0.55, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
      };
      drawCloud(W * 0.22, H * 0.1, 16);
      drawCloud(W * 0.58, H * 0.07, 12);

      // Ground
      const gY = H * 0.55;
      const soil = ctx.createLinearGradient(0, gY, 0, H);
      soil.addColorStop(0, "#a08050");
      soil.addColorStop(0.4, "#8a6838");
      soil.addColorStop(1, "#6a4e28");
      ctx.fillStyle = soil;
      ctx.beginPath(); ctx.moveTo(0, gY);
      for (let x = 0; x <= W; x += 4) ctx.lineTo(x, gY + Math.sin(x * 0.04 + t * 0.4) * 3);
      ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();

      // Nitrogen particles
      if (isFert) {
        for (const p of particlesRef.current) {
          p.x += Math.sin(t + p.phase) * p.speed;
          if (p.x < 0) p.x = W; if (p.x > W) p.x = 0;
          ctx.fillStyle = "#38a0e0";
          ctx.globalAlpha = 0.45 + Math.sin(t * 1.5 + p.phase) * 0.15;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      // Seed bank
      const seedC = collapsed ? [C.grassA, C.grassA, C.grassA, C.grassA, C.grassB]
        : [C.grassA, C.grassA, C.grassB, C.grassB, C.grassB, C.grassB];
      seedC.forEach((c, i) => {
        const sx = 25 + i * (W - 50) / (seedC.length - 1) + Math.sin(t * 0.8 + i) * 3;
        const sy = H * 0.76 + (i % 3) * 8 + Math.sin(t * 0.6 + i * 2) * 2;
        ctx.fillStyle = c; ctx.globalAlpha = 0.5;
        ctx.beginPath(); ctx.arc(sx, sy, 2.8, 0, Math.PI * 2); ctx.fill();
      });
      ctx.globalAlpha = 1;
      ctx.font = `14px ${F.sans}`; ctx.fillStyle = "#a08050"; ctx.globalAlpha = 0.5;
      ctx.textAlign = "left"; ctx.fillText("seed bank", 8, H * 0.92); ctx.globalAlpha = 1;

      // Species S (short green)
      const pS = collapsed
        ? [{ x: W * 0.3, h: 10, o: 0.2 }, { x: W * 0.7, h: 8, o: 0.15 }]
        : [{ x: W * 0.12, h: 22 }, { x: W * 0.3, h: 26 }, { x: W * 0.48, h: 20 }, { x: W * 0.66, h: 24 }, { x: W * 0.85, h: 18 }];
      for (const p of pS) {
        const by = gY + Math.sin(p.x * 0.04 + t * 0.4) * 3;
        const sw = Math.sin(t * 0.7 + p.x * 0.05) * 2;
        ctx.save(); ctx.translate(p.x, by); ctx.rotate(sw * Math.PI / 180);
        ctx.globalAlpha = p.o || 0.85;
        ctx.strokeStyle = "#2a6a2a"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -p.h); ctx.stroke();
        ctx.fillStyle = C.grassB;
        ctx.beginPath(); ctx.ellipse(0, -p.h, 8, 6, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#2a7a2a";
        ctx.beginPath(); ctx.ellipse(-4, -p.h * 0.5, 5, 3.5, -0.3, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(4, -p.h * 0.65, 5, 3.5, 0.3, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      ctx.globalAlpha = 1;

      // Species R (tall amber)
      const pR = collapsed
        ? Array.from({ length: 10 }, (_, i) => ({ x: 18 + i * (W - 36) / 9, h: 34 + Math.sin(i * 1.7) * 7 }))
        : [{ x: W * 0.07, h: isFert ? 40 : 32 }, { x: W * 0.22, h: isFert ? 44 : 36 },
           { x: W * 0.4, h: isFert ? 38 : 30 }, { x: W * 0.57, h: isFert ? 46 : 34 },
           { x: W * 0.75, h: isFert ? 42 : 32 }, { x: W * 0.92, h: isFert ? 36 : 28 }];
      for (const p of pR) {
        const by = gY + Math.sin(p.x * 0.04 + t * 0.4) * 3;
        const sw = Math.sin(t * 0.5 + p.x * 0.06) * 2.5;
        ctx.save(); ctx.translate(p.x, by); ctx.rotate(sw * Math.PI / 180);
        ctx.strokeStyle = "#905818"; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -p.h); ctx.stroke();
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(0, -p.h * 0.4); ctx.lineTo(-9, -p.h * 0.65); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, -p.h * 0.6); ctx.lineTo(7, -p.h * 0.8); ctx.stroke();
        ctx.fillStyle = C.grassA;
        ctx.beginPath(); ctx.arc(0, -p.h - 3, 4.5, 0, Math.PI * 2); ctx.fill();
        if (isFert) {
          ctx.fillStyle = C.grassA + "20";
          ctx.beginPath(); ctx.arc(0, -p.h - 3, 9 + Math.sin(t * 1.8) * 2, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      }

      if (collapsed) {
        ctx.fillStyle = "#c83030cc";
        const bw = 180, bh = 26, bx = (W - bw) / 2, by2 = H * 0.18;
        ctx.beginPath(); ctx.roundRect(bx, by2, bw, bh, 6); ctx.fill();
        ctx.fillStyle = "#fff"; ctx.font = `bold 14px ${F.sans}`;
        ctx.textAlign = "center"; ctx.fillText("Species S nearly gone!", W / 2, by2 + 17);
      }

      raf = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [state, isFert, collapsed]);

  return <canvas ref={canvasRef} width={580} height={240} style={{ width: "100%", maxWidth: 580, borderRadius: 10, display: "block", border: `1px solid ${C.grassBorder}` }} />;
}

/* ═══════ ANIMATED REEF (Canvas) ═══════ */
function ReefAnim({ state }) {
  const canvasRef = useRef(null);
  const frameRef = useRef(0);
  const noPred = state === "noPredators" || state === "persists";
  const persists = state === "persists";

  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const ctx = cv.getContext("2d");
    const W = cv.width, H = cv.height;
    let raf;

    const fish = Array.from({ length: noPred ? 2 : 6 }, (_, i) => ({
      x: Math.random() * W, y: 18 + Math.random() * (H * 0.35),
      speed: 0.5 + Math.random() * 0.7, dir: Math.random() > 0.5 ? 1 : -1,
      size: 7 + Math.random() * 4, phase: Math.random() * Math.PI * 2,
    }));

    const bubbles = Array.from({ length: 10 }, () => ({
      x: Math.random() * W, y: H * 0.3 + Math.random() * H * 0.5,
      r: 1 + Math.random() * 2, speed: 0.25 + Math.random() * 0.4, phase: Math.random() * 100,
    }));

    const draw = () => {
      frameRef.current++;
      const t = frameRef.current * 0.018;
      ctx.clearRect(0, 0, W, H);

      // Water
      const wg = ctx.createLinearGradient(0, 0, 0, H);
      wg.addColorStop(0, "#2888b8"); wg.addColorStop(0.5, "#1868a0"); wg.addColorStop(1, "#104870");
      ctx.fillStyle = wg;
      ctx.beginPath(); ctx.roundRect(0, 0, W, H, 10); ctx.fill();

      // Light rays
      ctx.globalAlpha = 0.06;
      for (let i = 0; i < 4; i++) {
        const rx = W * 0.12 + i * W * 0.24 + Math.sin(t * 0.25 + i) * 15;
        ctx.fillStyle = "#a0e0ff";
        ctx.beginPath(); ctx.moveTo(rx, 0); ctx.lineTo(rx - 25, H); ctx.lineTo(rx + 25, H); ctx.closePath(); ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Sand
      const sY = H * 0.76;
      const sg = ctx.createLinearGradient(0, sY, 0, H);
      sg.addColorStop(0, "#d0b878"); sg.addColorStop(1, "#a89858");
      ctx.fillStyle = sg;
      ctx.beginPath(); ctx.moveTo(0, sY);
      for (let x = 0; x <= W; x += 4) ctx.lineTo(x, sY + Math.sin(x * 0.04 + t * 0.25) * 3 + 2);
      ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();

      // Sp T (mound corals)
      const cT = persists
        ? [{ x: 55, w: 38 }, { x: 160, w: 42 }, { x: 300, w: 36 }, { x: 390, w: 40 }]
        : [{ x: 65, w: 40 }, { x: 170, w: 45 }, { x: 290, w: 38 }, { x: 380, w: 42 }, { x: 445, w: 32 }];
      for (const c of cT) {
        const cy = sY + Math.sin(c.x * 0.04 + t * 0.25) * 3;
        ctx.fillStyle = "#c0906a"; ctx.beginPath(); ctx.ellipse(c.x, cy, c.w / 2, c.w * 0.38, 0, Math.PI, 0); ctx.fill();
        ctx.fillStyle = "#d0a07a55"; ctx.beginPath(); ctx.ellipse(c.x, cy - 4, c.w * 0.28, c.w * 0.18, 0, Math.PI, 0); ctx.fill();
        for (let j = 0; j < 3; j++) {
          ctx.fillStyle = "#a0785860";
          ctx.beginPath(); ctx.arc(c.x - c.w * 0.25 + j * c.w * 0.25, cy - c.w * 0.12 - Math.abs(j - 1) * 3, 2.5, 0, Math.PI * 2); ctx.fill();
        }
      }

      // Sp F (branching corals)
      const cF = noPred
        ? [{ x: 28, w: 48 }, { x: 105, w: 52 }, { x: 190, w: 46 }, { x: 255, w: 54 }, { x: 338, w: 48 }, { x: 425, w: 44 }]
        : [{ x: 42, w: 42 }, { x: 135, w: 46 }, { x: 235, w: 40 }, { x: 335, w: 48 }, { x: 425, w: 38 }];
      for (const c of cF) {
        const cy = sY + Math.sin(c.x * 0.04 + t * 0.25) * 3;
        const sw = Math.sin(t * 0.4 + c.x * 0.03) * 1.5;
        ctx.save(); ctx.translate(c.x, cy); ctx.rotate(sw * Math.PI / 180);
        ctx.strokeStyle = "#3888b8"; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -c.w * 0.55); ctx.stroke();
        ctx.lineWidth = 1.8;
        const br = [[-10, -c.w * 0.4, -16, -c.w * 0.6], [8, -c.w * 0.38, 14, -c.w * 0.58],
          [-6, -c.w * 0.48, -12, -c.w * 0.68], [5, -c.w * 0.45, 10, -c.w * 0.65]];
        for (const [x1, y1, x2, y2] of br) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
        ctx.fillStyle = "#58b0e0";
        [[0, -c.w * 0.57], [-16, -c.w * 0.62], [14, -c.w * 0.6], [-12, -c.w * 0.7], [10, -c.w * 0.67]].forEach(([tx, ty]) => {
          ctx.beginPath(); ctx.arc(tx, ty, 2.8, 0, Math.PI * 2); ctx.fill();
        });
        if (noPred) { ctx.fillStyle = "#3888b810"; ctx.beginPath(); ctx.arc(0, -c.w * 0.35, c.w * 0.25, 0, Math.PI * 2); ctx.fill(); }
        ctx.restore();
      }

      // Fish — FACING THE CORRECT DIRECTION
      for (const f of fish) {
        f.x += f.speed * f.dir;
        f.y += Math.sin(t + f.phase) * 0.25;
        if (f.x > W + 20) { f.x = W + 20; f.dir = -1; }
        if (f.x < -20) { f.x = -20; f.dir = 1; }
        ctx.save();
        ctx.translate(f.x, f.y);
        // Fish faces the direction it swims: body ellipse centered, tail BEHIND
        ctx.globalAlpha = noPred ? 0.25 : 0.7;
        ctx.fillStyle = "#d05040";
        ctx.beginPath(); ctx.ellipse(0, 0, f.size, f.size * 0.45, 0, 0, Math.PI * 2); ctx.fill();
        // Tail behind: if dir=1 (moving right), tail is on the LEFT (negative x); if dir=-1, tail on RIGHT
        const tailDir = -f.dir;
        ctx.beginPath();
        ctx.moveTo(f.size * 0.8 * tailDir, 0);
        ctx.lineTo((f.size + 5) * tailDir, -4);
        ctx.lineTo((f.size + 5) * tailDir, 4);
        ctx.closePath(); ctx.fill();
        // Eye on the front side
        ctx.fillStyle = "#fff";
        ctx.beginPath(); ctx.arc(f.size * 0.35 * f.dir, -1, 1.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#222";
        ctx.beginPath(); ctx.arc(f.size * 0.4 * f.dir, -1, 0.7, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      ctx.globalAlpha = 1;

      // Bubbles
      for (const b of bubbles) {
        b.y -= b.speed; b.x += Math.sin(t * 0.8 + b.phase) * 0.2;
        if (b.y < -4) { b.y = H * 0.5 + Math.random() * H * 0.35; b.x = Math.random() * W; }
        ctx.strokeStyle = "#a0d8f030"; ctx.lineWidth = 0.7;
        ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.stroke();
      }

      if (noPred) {
        ctx.fillStyle = "#d0504088"; ctx.beginPath(); ctx.roundRect(W - 155, 6, 146, 18, 5); ctx.fill();
        ctx.fillStyle = "#fff"; ctx.font = `600 14px ${F.sans}`; ctx.textAlign = "center";
        ctx.fillText("Predators reduced!", W - 82, 18);
      }
      if (persists) {
        ctx.fillStyle = "#2a8a4acc"; ctx.beginPath(); ctx.roundRect((W - 170) / 2, H * 0.33, 170, 26, 7); ctx.fill();
        ctx.fillStyle = "#fff"; ctx.font = `bold 14px ${F.sans}`; ctx.textAlign = "center";
        ctx.fillText("Both species persist!", W / 2, H * 0.33 + 17);
      }

      raf = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [state, noPred, persists]);

  return <canvas ref={canvasRef} width={580} height={240} style={{ width: "100%", maxWidth: 580, borderRadius: 10, display: "block", border: `1px solid ${C.reefBorder}` }} />;
}

/* ═══════ LIVING TERRITORY GRID ═══════ */
function LivingGrid({ speciesA, speciesB, colorA, colorB, labelA, labelB, total = 50 }) {
  const [hovered, setHovered] = useState(null);
  const cells = useMemo(() => {
    const arr = [];
    let ai = 0, bi = 0;
    for (let i = 0; i < total; i++) {
      const rA = speciesA > 0 ? (speciesA - ai) / (total - i) : 0;
      const rB = speciesB > 0 ? (speciesB - bi) / (total - i) : 0;
      const seed = ((i * 37 + 13) % 100) / 100;
      if (seed < rA && ai < speciesA) { arr.push("A"); ai++; }
      else if (seed < rA + rB && bi < speciesB) { arr.push("B"); bi++; }
      else if (ai < speciesA) { arr.push("A"); ai++; }
      else if (bi < speciesB) { arr.push("B"); bi++; }
      else arr.push(null);
    }
    return arr;
  }, [speciesA, speciesB, total]);
  const empty = total - speciesA - speciesB;

  return (
    <div style={{ margin: "8px 0" }}>
      <div style={{ display: "flex", gap: 12, marginBottom: 8, fontFamily: F.sans, fontSize: 19, fontWeight: 600 }}>
        <span style={{ color: colorA }}>
          <span style={{ display: "inline-block", width: 12, height: 12, borderRadius: 3, background: colorA, marginRight: 5, verticalAlign: "middle" }} />
          {labelA}: {speciesA}
        </span>
        <span style={{ color: colorB }}>
          <span style={{ display: "inline-block", width: 12, height: 12, borderRadius: 3, background: colorB, marginRight: 5, verticalAlign: "middle" }} />
          {labelB}: {speciesB}
        </span>
        {empty > 0 && <span style={{ color: C.textLight }}>Empty: {empty}</span>}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(10, 1fr)", gap: 4 }}>
        {cells.map((sp, i) => (
          <div key={i} onMouseEnter={() => setHovered(i)} onMouseLeave={() => setHovered(null)}
            style={{
              aspectRatio: "1", borderRadius: 4,
              background: sp === "A" ? colorA : sp === "B" ? colorB : "#e8e4dc",
              opacity: sp ? (hovered === i ? 1 : 0.65) : 0.3,
              transition: "all 0.2s",
              transform: hovered === i ? "scale(1.25)" : "scale(1)",
              boxShadow: hovered === i && sp ? `0 0 10px ${sp === "A" ? colorA : colorB}50` : "none",
              animation: `fadeIn 0.2s ease ${i * 0.012}s both`,
            }} />
        ))}
      </div>
      {hovered !== null && cells[hovered] && (
        <div style={{ fontFamily: F.sans, fontSize: 18, color: cells[hovered] === "A" ? colorA : colorB, marginTop: 5, textAlign: "center", fontWeight: 500 }}>
          Territory held by {cells[hovered] === "A" ? labelA : labelB}
        </div>
      )}
    </div>
  );
}

/* ═══════ INLINE QUESTION ═══════ */
function InlineQ({ question, options, correctIdx, explanation }) {
  const [selected, setSelected] = useState(null);
  const [revealed, setRevealed] = useState(false);
  const pick = (i) => { if (revealed) return; setSelected(i); setRevealed(true); };
  const ok = selected === correctIdx;

  return (
    <div style={{ margin: "18px 0", padding: 12, background: "#fff", border: `1px solid ${C.border}`, borderRadius: 12, boxShadow: "0 2px 8px #00000008", animation: "fadeUp 0.4s ease" }}>
      <div style={{ fontFamily: F.serif, fontSize: 23, color: C.text, lineHeight: 1.5, marginBottom: 8 }}>{question}</div>
      <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
        {options.map((opt, i) => {
          let bg = C.bg, brd = C.border, tc = C.text;
          if (revealed && i === correctIdx) { bg = C.successBg; brd = C.success; tc = C.success; }
          else if (revealed && i === selected) { bg = C.dangerBg; brd = C.danger; tc = C.danger; }
          return (
            <button key={i} onClick={() => pick(i)} className={!revealed ? "hw-lift" : ""}
              style={{
                fontFamily: F.sans, fontSize: 20, textAlign: "left", padding: "7px 12px",
                border: `1.5px solid ${brd}`, borderRadius: 8, background: bg, color: tc,
                cursor: revealed ? "default" : "pointer", lineHeight: 1.5, fontWeight: 400,
              }}>
              <span style={{ color: C.textLight, marginRight: 8, fontSize: 18, fontWeight: 700 }}>{String.fromCharCode(65 + i)}</span>{opt}
            </button>
          );
        })}
      </div>
      {revealed && (
        <div style={{ marginTop: 8, padding: 18, borderRadius: 8, background: ok ? C.successBg : C.dangerBg, border: `1px solid ${ok ? C.success : C.danger}30`, animation: "fadeUp 0.3s ease" }}>
          <div style={{ fontFamily: F.sans, fontSize: 20, color: ok ? C.success : C.danger, fontWeight: 700, marginBottom: 4 }}>{ok ? "\u2713 Correct!" : "\u2717 Not quite."}</div>
          <div style={{ fontFamily: F.sans, fontSize: 19, color: C.text, lineHeight: 1.45 }}>{explanation}</div>
        </div>
      )}
    </div>
  );
}

/* ═══════ BUTTON ═══════ */
function Btn({ children, onClick, color = C.accent, icon, active, disabled, big }) {
  return (
    <button onClick={disabled ? undefined : onClick} className={!disabled && !active ? "hw-lift" : ""}
      style={{
        fontFamily: F.sans, fontSize: big ? 20 : 18, fontWeight: 600, letterSpacing: 0.5, padding: big ? "16px 36px" : "12px 24px",
        border: `2px solid ${active ? color : disabled ? "#d0ccc0" : color}`,
        borderRadius: 10, cursor: disabled ? "not-allowed" : "pointer",
        background: active ? color + "18" : "#fff",
        color: active ? color : disabled ? "#b0a898" : color,
        transition: "all 0.2s", display: "inline-flex", alignItems: "center", gap: 8,
        boxShadow: active ? `0 0 16px ${color}20` : "0 1px 4px #00000008",
        opacity: disabled ? 0.5 : 1,
      }}>
      {icon && <span style={{ fontSize: big ? 20 : 16 }}>{icon}</span>}
      {children}
    </button>
  );
}

/* ═══════ WORLD CARD ═══════ */
function WorldCard({ color, bgColor, borderColor, label, title, children }) {
  return (
    <div style={{ background: bgColor, border: `1.5px solid ${borderColor}`, borderRadius: 14, padding: 12, animation: "fadeUp 0.5s ease" }}>
      <div style={{ fontFamily: F.sans, fontSize: 18, fontWeight: 700, letterSpacing: 3, color, marginBottom: 3, textTransform: "uppercase" }}>{label}</div>
      <div style={{ fontFamily: F.serif, fontSize: 28, color: C.text, marginBottom: 8 }}>{title}</div>
      {children}
    </div>
  );
}

/* ═══════ SPECIES INFO ═══════ */
function SpeciesInfo({ name, color, desc, icon }) {
  return (
    <div className="hw-lift" style={{ flex: 1, padding: 7, background: color + "08", borderRadius: 8, border: `1px solid ${color}25`, cursor: "default" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 5, marginBottom: 3 }}>
        <span style={{ fontSize: 22 }}>{icon}</span>
        <span style={{ fontFamily: F.sans, fontSize: 19, color, fontWeight: 700 }}>{name}</span>
      </div>
      <div style={{ fontFamily: F.sans, fontSize: 18, color: C.textMid, lineHeight: 1.5 }}>{desc}</div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   STEPS
   ═══════════════════════════════════════════════════════════════ */

function StepIntro() {
  const [show, setShow] = useState(false);
  useEffect(() => { setTimeout(() => setShow(true), 400); }, []);
  return (
    <div style={{ textAlign: "center", padding: "16px 12px" }}>
      <div style={{ fontSize: 72, marginBottom: 10, animation: "pulse 3s infinite" }}>{"\uD83D\uDD0D"}</div>
      <div style={{ fontFamily: F.serif, fontSize: 42, color: C.text, lineHeight: 1.5, marginBottom: 8 }}>
        You are an ecologist investigating<br />two completely different ecosystems.
      </div>
      {show && (
        <div style={{ animation: "fadeUp 0.7s ease" }}>
          <div style={{ fontFamily: F.sans, fontSize: 22, color: C.textMid, lineHeight: 1.5, maxWidth: 520, margin: "0 auto 12px" }}>
            In both, you observe something remarkable: two competing species coexist stably, year after year.
            <br /><br />But <em style={{ color: C.text, fontWeight: 600 }}>why?</em>
          </div>
          <div style={{ display: "inline-block", padding: "16px 24px", background: C.accentLight, border: `1.5px solid ${C.accent}40`, borderRadius: 12, maxWidth: 420 }}>
            <div style={{ fontFamily: F.sans, fontSize: 20, color: C.textMid, lineHeight: 1.45 }}>
              Your mission: investigate, manipulate, and uncover the hidden logic of coexistence.
            </div>
            <div style={{ fontFamily: F.sans, fontSize: 21, fontWeight: 700, color: C.accent, marginTop: 8 }}>
              No equations. No formulas. Just detective work.
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function StepWorlds() {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
      <WorldCard color={C.grassB} bgColor={C.grassBg} borderColor={C.grassBorder} label="World A" title="The Grassland">
        <GrasslandAnim state="baseline" />
        <div style={{ fontFamily: F.sans, fontSize: 20, color: C.textMid, lineHeight: 1.45, margin: "12px 0 10px" }}>
          Two plant species compete for <strong style={{ color: C.text }}>soil nitrogen</strong>.
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <SpeciesInfo name="Species R" color={C.grassA} icon={"\uD83C\uDF3E"} desc="Grows fast, but sensitive to low nitrogen" />
          <SpeciesInfo name="Species S" color={C.grassB} icon={"\uD83C\uDF3F"} desc="Grows slowly, but tolerates low nitrogen well" />
        </div>
        <div style={{ marginTop: 6, padding: 8, background: C.success + "10", borderRadius: 6, fontFamily: F.sans, fontSize: 19, color: C.success, textAlign: "center", fontWeight: 500 }}>
          {"\u2713"} Both coexist stably. Each can invade when rare.
        </div>
      </WorldCard>

      <WorldCard color={C.reefA} bgColor={C.reefBg} borderColor={C.reefBorder} label="World B" title="The Coral Reef">
        <ReefAnim state="baseline" />
        <div style={{ fontFamily: F.sans, fontSize: 20, color: C.textMid, lineHeight: 1.45, margin: "12px 0 10px" }}>
          Two coral species compete for <strong style={{ color: C.text }}>space</strong> on the reef.
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <SpeciesInfo name="Species F" color={C.reefA} icon={"\uD83E\uDEB8"} desc="Grows fast, but vulnerable to fish predation" />
          <SpeciesInfo name="Species T" color={C.reefB} icon={"\uD83E\uDEA8"} desc="Grows slowly, but predator-resistant" />
        </div>
        <div style={{ marginTop: 6, padding: 8, background: C.success + "10", borderRadius: 6, fontFamily: F.sans, fontSize: 19, color: C.success, textAlign: "center", fontWeight: 500 }}>
          {"\u2713"} Both coexist stably. Each can invade when rare.
        </div>
      </WorldCard>

      <div style={{ gridColumn: "1/-1", padding: 12, background: C.accentLight, border: `1.5px solid ${C.accent}30`, borderRadius: 12, textAlign: "center", animation: "fadeUp 0.5s ease 0.2s both" }}>
        <div style={{ fontFamily: F.serif, fontSize: 24, color: C.text, lineHeight: 1.5 }}>
          Completely different organisms. Different environments. Different limiting factors.
        </div>
        <div style={{ fontFamily: F.serif, fontSize: 30, color: C.accent, marginTop: 6, animation: "pulse 3s infinite" }}>
          Why do they both show the same coexistence pattern?
        </div>
      </div>
    </div>
  );
}

function StepInvasion() {
  return (
    <div>
      <div style={{ fontFamily: F.serif, fontSize: 28, color: C.text, marginBottom: 10, textAlign: "center" }}>
        What happens when one species becomes rare?
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <WorldCard color={C.grassB} bgColor={C.grassBg} borderColor={C.grassBorder} label="World A — Species R is rare" title="The Grassland">
          <LivingGrid speciesA={4} speciesB={42} colorA={C.grassA} colorB={C.grassB} labelA="Sp. R (rare)" labelB="Sp. S (common)" total={50} />
          <div style={{ fontFamily: F.sans, fontSize: 19, color: C.textMid, lineHeight: 1.45, marginTop: 6 }}>
            When <strong style={{ color: C.grassA }}>R</strong> is rare, almost all its neighbors are <strong style={{ color: C.grassB }}>S</strong>.
            <br />Hover over the grid — see how isolated R is?
          </div>
        </WorldCard>
        <WorldCard color={C.reefA} bgColor={C.reefBg} borderColor={C.reefBorder} label="World B — Species F is rare" title="The Coral Reef">
          <LivingGrid speciesA={4} speciesB={42} colorA={C.reefA} colorB={C.reefB} labelA="Sp. F (rare)" labelB="Sp. T (common)" total={50} />
          <div style={{ fontFamily: F.sans, fontSize: 19, color: C.textMid, lineHeight: 1.45, marginTop: 6 }}>
            When <strong style={{ color: C.reefA }}>F</strong> is rare, almost all its neighbors are <strong style={{ color: C.reefB }}>T</strong>.
            <br />Same pattern, completely different system.
          </div>
        </WorldCard>
      </div>
      <InlineQ question="When a species is common (abundant), what type of competition does it mostly experience?"
        options={["Mostly interspecific (with the other species)", "Mostly intraspecific (with its own kind)", "No competition at all", "Equal amounts of both"]}
        correctIdx={1} explanation="When common, a species is surrounded mainly by its own kind — so intraspecific competition dominates. When rare, it's surrounded by the other species — interspecific competition dominates. This asymmetry is crucial for understanding coexistence!" />
      <InlineQ question="Why does this rare vs. common difference matter for coexistence?"
        options={["It doesn't — competition is competition", "Rare species get more resources simply by being few", "If a species limits itself more than it limits the other, being rare is actually an advantage", "Common species always win eventually"]}
        correctIdx={2} explanation="This is the key insight: if intraspecific > interspecific competition, then common species suffer more from competition than rare ones. Rare species get a 'break' — they experience weaker interspecific competition. This creates a built-in recovery mechanism: when you're rare, you can bounce back." />
    </div>
  );
}

function StepExperiment() {
  const [fert, setFert] = useState(false);
  const [pred, setPred] = useState(false);
  return (
    <div>
      <div style={{ fontFamily: F.serif, fontSize: 28, color: C.text, marginBottom: 10, textAlign: "center" }}>
        Time to run some experiments!
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <WorldCard color={C.grassB} bgColor={C.grassBg} borderColor={C.grassBorder} label="World A — Experiment" title="The Grassland">
          <GrasslandAnim state={fert ? "fertilized" : "baseline"} />
          <div style={{ marginTop: 8, textAlign: "center" }}>
            <Btn onClick={() => setFert(true)} icon={"\uD83E\uDDEA"} color={C.grassA} active={fert} disabled={fert} big>
              {fert ? "FERTILIZER ADDED" : "ADD FERTILIZER"}
            </Btn>
          </div>
          {fert && (
            <div style={{ marginTop: 8, padding: 18, background: C.grassA + "0a", borderRadius: 8, border: `1px solid ${C.grassA}20`, animation: "fadeUp 0.4s ease" }}>
              <div style={{ fontFamily: F.sans, fontSize: 20, color: C.text, lineHeight: 1.5 }}>
                Nitrogen floods the soil! <strong style={{ color: C.grassA }}>Species R</strong> explodes in growth.
                <strong style={{ color: C.grassB }}> Species S</strong>'s advantage — tolerating low nitrogen — becomes meaningless.
              </div>
            </div>
          )}
        </WorldCard>
        <WorldCard color={C.reefA} bgColor={C.reefBg} borderColor={C.reefBorder} label="World B — Experiment" title="The Coral Reef">
          <ReefAnim state={pred ? "noPredators" : "baseline"} />
          <div style={{ marginTop: 8, textAlign: "center" }}>
            <Btn onClick={() => setPred(true)} icon={"\uD83D\uDC1F"} color={C.reefA} active={pred} disabled={pred} big>
              {pred ? "PREDATORS REDUCED" : "REMOVE PREDATORS"}
            </Btn>
          </div>
          {pred && (
            <div style={{ marginTop: 8, padding: 18, background: C.reefA + "0a", borderRadius: 8, border: `1px solid ${C.reefA}20`, animation: "fadeUp 0.4s ease" }}>
              <div style={{ fontFamily: F.sans, fontSize: 20, color: C.text, lineHeight: 1.5 }}>
                Fish predators decline! <strong style={{ color: C.reefA }}>Species F</strong> is freed from predation.
                <strong style={{ color: C.reefB }}> Species T</strong>'s armor becomes less relevant.
              </div>
            </div>
          )}
        </WorldCard>
      </div>
      {fert && pred && (
        <InlineQ question="In each world, what did we change — the mechanism that helps rare species recover, or the overall competitive balance?"
          options={["Both changed the recovery mechanism", "Both shifted the competitive balance (one species got a boost)", "Only World A changed anything fundamental", "We need to see the long-term results to tell"]}
          correctIdx={1} explanation="In both cases, we shifted the competitive balance — one species got stronger. But the crucial question is: did we ALSO destroy the mechanism that helps rare species bounce back? Time will tell..." />
      )}
    </div>
  );
}

function StepTwist() {
  const [revA, setRevA] = useState(false);
  const [revB, setRevB] = useState(false);
  return (
    <div>
      <div style={{ fontFamily: F.serif, fontSize: 28, color: C.text, marginBottom: 10, textAlign: "center" }}>
        Time passes. What are the long-term outcomes?
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <WorldCard color={revA ? C.danger : C.grassB} bgColor={revA ? C.dangerBg : C.grassBg} borderColor={revA ? C.danger + "50" : C.grassBorder} label="World A — Long-term" title="The Grassland">
          <GrasslandAnim state={revA ? "collapsed" : "fertilized"} />
          <div style={{ marginTop: 8, textAlign: "center" }}>
            <Btn onClick={() => setRevA(true)} icon={"\u23F0"} color={revA ? C.danger : C.accent} active={revA} disabled={revA} big>
              {revA ? "OUTCOME REVEALED" : "REVEAL OUTCOME"}
            </Btn>
          </div>
          {revA && (
            <div style={{ marginTop: 8, animation: "shake 0.4s ease" }}>
              <div style={{ padding: 18, background: C.dangerBg, borderRadius: 10, border: `1.5px solid ${C.danger}30` }}>
                <div style={{ fontFamily: F.sans, fontSize: 23, color: C.danger, fontWeight: 700, marginBottom: 6 }}>
                  {"\uD83D\uDCA5"} Coexistence collapses!
                </div>
                <div style={{ fontFamily: F.sans, fontSize: 19, color: C.text, lineHeight: 1.45, marginBottom: 6 }}>
                  Species R dominates. Species S is driven to near-extinction. The grassland is now a monoculture.
                </div>
                <LivingGrid speciesA={46} speciesB={2} colorA={C.grassA} colorB={C.grassB} labelA="Sp. R (dominant)" labelB="Sp. S (vanishing)" total={50} />
              </div>
            </div>
          )}
        </WorldCard>
        <WorldCard color={revB ? C.success : C.reefA} bgColor={revB ? C.successBg : C.reefBg} borderColor={revB ? C.success + "50" : C.reefBorder} label="World B — Long-term" title="The Coral Reef">
          <ReefAnim state={revB ? "persists" : "noPredators"} />
          <div style={{ marginTop: 8, textAlign: "center" }}>
            <Btn onClick={() => setRevB(true)} icon={"\u23F0"} color={revB ? C.success : C.accent} active={revB} disabled={revB} big>
              {revB ? "OUTCOME REVEALED" : "REVEAL OUTCOME"}
            </Btn>
          </div>
          {revB && (
            <div style={{ marginTop: 8, animation: "fadeUp 0.5s ease" }}>
              <div style={{ padding: 18, background: C.successBg, borderRadius: 10, border: `1.5px solid ${C.success}30` }}>
                <div style={{ fontFamily: F.sans, fontSize: 23, color: C.success, fontWeight: 700, marginBottom: 6 }}>
                  {"\u2728"} Coexistence persists!
                </div>
                <div style={{ fontFamily: F.sans, fontSize: 19, color: C.text, lineHeight: 1.45, marginBottom: 6 }}>
                  Species F is more abundant, but Species T holds on. Both species remain.
                </div>
                <LivingGrid speciesA={28} speciesB={18} colorA={C.reefA} colorB={C.reefB} labelA="Sp. F" labelB="Sp. T" total={50} />
              </div>
            </div>
          )}
        </WorldCard>
      </div>
      {revA && revB && (
        <>
          <div style={{ marginTop: 6, padding: 12, background: C.accentLight, border: `1.5px solid ${C.accent}30`, borderRadius: 12, textAlign: "center", animation: "fadeUp 0.5s ease" }}>
            <div style={{ fontFamily: F.serif, fontSize: 26, color: C.text }}>
              Same type of intervention. Completely different outcomes.
            </div>
            <div style={{ fontFamily: F.serif, fontSize: 32, color: C.accent, marginTop: 6, animation: "pulse 2.5s infinite" }}>Why?</div>
          </div>
          <InlineQ question="Why did fertilization destroy coexistence but predator removal didn't?"
            options={["Species S is inherently weaker than Species T", "Fertilization destroyed the niche that helped rare S recover, while predator removal only shifted the competitive balance without removing the rare-species recovery mechanism", "Coral reefs are inherently more stable", "The predator removal wasn't strong enough"]}
            correctIdx={1} explanation="Fertilization didn't just boost R — it eliminated the environmental difference that let S coexist. S's niche was tolerating LOW nitrogen; flood the soil and that niche vanishes. On the reef, removing predators changed who had the advantage, but the underlying mechanisms that let rare species recover (territorial dynamics, space limitation, environmental variation) stayed intact." />
        </>
      )}
    </div>
  );
}

function StepSynthesis() {
  return (
    <div>
      <div style={{ fontFamily: F.serif, fontSize: 28, color: C.text, marginBottom: 10, textAlign: "center" }}>
        Let's put together what we've learned.
      </div>
      <InlineQ question='Complete this statement: "Coexistence depends on how strongly..."'
        options={["...species reproduce relative to each other", "...species limit themselves compared to how much they limit others", "...the environment fluctuates from year to year", "...predators control prey populations"]}
        correctIdx={1} explanation="Coexistence is stable when intraspecific limitation > interspecific limitation. A species must harm itself more than it harms others. This is what creates the rare-species recovery advantage that makes long-term coexistence possible." />
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, margin: "8px 0" }}>
        <div className="hw-lift" style={{ padding: 14, background: "#eaf8f4", border: "1.5px solid #b8e0d0", borderRadius: 14, animation: "slideR 0.4s ease" }}>
          <div style={{ fontSize: 46, marginBottom: 8 }}>{"\u2696\uFE0F"}</div>
          <div style={{ fontFamily: F.sans, fontSize: 18, fontWeight: 700, letterSpacing: 2, color: "#208868", marginBottom: 4, textTransform: "uppercase" }}>What keeps species together</div>
          <div style={{ fontFamily: F.serif, fontSize: 28, color: "#1a6a4a", marginBottom: 8 }}>Stabilizing Differences</div>
          <div style={{ fontFamily: F.sans, fontSize: 20, color: C.text, lineHeight: 1.5 }}>
            Mechanisms that give <strong style={{ color: "#1a6a4a" }}>rare species an advantage</strong>.
            When rare, you suffer less because your competitors fight <em>each other</em>, not you.
          </div>
          <div style={{ fontFamily: F.sans, fontSize: 18, color: C.textLight, marginTop: 6, lineHeight: 1.5, fontStyle: "italic" }}>
            Niche differentiation, resource partitioning, different environmental responses, seed banks, territorial dynamics...
          </div>
        </div>
        <div className="hw-lift" style={{ padding: 14, background: "#fdf4ea", border: "1.5px solid #e0c890", borderRadius: 14, animation: "slideR 0.4s ease 0.12s both" }}>
          <div style={{ fontSize: 46, marginBottom: 8 }}>{"\uD83C\uDFC6"}</div>
          <div style={{ fontFamily: F.sans, fontSize: 18, fontWeight: 700, letterSpacing: 2, color: "#b07018", marginBottom: 4, textTransform: "uppercase" }}>What pushes species apart</div>
          <div style={{ fontFamily: F.serif, fontSize: 28, color: "#8a5010", marginBottom: 8 }}>Fitness Differences</div>
          <div style={{ fontFamily: F.sans, fontSize: 20, color: C.text, lineHeight: 1.5 }}>
            The inherent <strong style={{ color: "#8a5010" }}>competitive asymmetry</strong>.
            One species may simply be better on average — faster growth, more efficient.
          </div>
          <div style={{ fontFamily: F.sans, fontSize: 18, color: C.textLight, marginTop: 6, lineHeight: 1.5, fontStyle: "italic" }}>
            Higher growth rate, better resource uptake, greater reproductive output, lower mortality...
          </div>
        </div>
      </div>
      <div style={{ textAlign: "center", margin: "12px 0 4px", animation: "fadeUp 0.4s ease 0.25s both" }}>
        <div style={{ display: "inline-block", padding: "16px 32px", background: C.accentLight, border: `2px solid ${C.accent}40`, borderRadius: 14 }}>
          <div style={{ fontFamily: F.serif, fontSize: 32, color: C.text }}>
            <span style={{ color: "#1a6a4a" }}>Stabilizing</span>
            {" > "}
            <span style={{ color: "#8a5010" }}>Fitness differences</span>
          </div>
          <div style={{ fontFamily: F.sans, fontSize: 21, color: C.accent, fontWeight: 600, marginTop: 6 }}>{"\u2192"} Coexistence!</div>
        </div>
      </div>
      <InlineQ question="In the grassland, fertilization destroyed coexistence because it weakened..."
        options={["Fitness differences (made species more equal)", "Stabilizing differences (destroyed the niche that gave rare S its advantage)", "Both equally", "Neither — it was random"]}
        correctIdx={1} explanation="Fertilization destroyed the NICHE — low-nitrogen tolerance was S's stabilizing advantage. Remove that, and only fitness differences remain. R is simply faster. Stabilizing < Fitness Δ → Exclusion." />
    </div>
  );
}

function StepReveal() {
  const [revealed, setRevealed] = useState(false);
  return (
    <div>
      <div style={{ textAlign: "center", padding: "16px 0 14px" }}>
        <div style={{ fontFamily: F.serif, fontSize: 32, color: C.text, lineHeight: 1.5, marginBottom: 8 }}>
          You've just done something remarkable.
        </div>
        <div style={{ fontFamily: F.sans, fontSize: 21, color: C.textMid, lineHeight: 1.5, maxWidth: 540, margin: "0 auto 10px" }}>
          Without a single equation, you identified the deep structure of species coexistence.
          You separated two fundamentally different types of ecological differences
          and predicted when interventions preserve or destroy coexistence.
        </div>
        <div style={{ fontFamily: F.sans, fontSize: 22, color: C.text, fontWeight: 500, marginBottom: 8 }}>
          Everything you discovered has a formal name. Ready?
        </div>
        <Btn onClick={() => setRevealed(true)} icon={"\uD83D\uDD13"} color={C.accent} active={revealed} disabled={revealed} big>
          {revealed ? "THEORY REVEALED" : "REVEAL THE THEORY"}
        </Btn>
      </div>
      {revealed && (
        <div style={{ animation: "fadeUp 0.8s ease" }}>
          <div style={{ textAlign: "center", margin: "14px 0 10px" }}>
            <div style={{ fontFamily: F.sans, fontSize: 18, fontWeight: 700, letterSpacing: 4, color: C.textLight, marginBottom: 8 }}>THIS FRAMEWORK IS CALLED</div>
            <div style={{ fontFamily: F.serif, fontSize: 44, color: C.accent, fontStyle: "italic" }}>
              Modern Coexistence Theory
            </div>
            <div style={{ fontFamily: F.sans, fontSize: 19, color: C.textLight, marginTop: 6 }}>Peter Chesson, 2000</div>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10, marginBottom: 8 }}>
            {[
              { icon: "\uD83D\uDCC8", yours: '"Can a rare species recover?"', formal: "Invasibility Criterion", color: C.reefA, bg: "#edf4f8", brd: "#b8d0e0", delay: "0.15s" },
              { icon: "\u2696\uFE0F", yours: '"Rare-species advantage"', formal: "Stabilizing Differences", color: "#1a6a4a", bg: "#eaf8f4", brd: "#b8e0d0", delay: "0.3s" },
              { icon: "\uD83C\uDFC6", yours: '"Who\'s better on average"', formal: "Fitness Differences", color: "#8a5010", bg: "#fdf4ea", brd: "#e0c890", delay: "0.45s" },
            ].map((c, i) => (
              <div key={i} className="hw-lift" style={{ padding: 14, background: c.bg, border: `1.5px solid ${c.brd}`, borderRadius: 12, textAlign: "center", animation: `dropIn 0.4s ease ${c.delay} both` }}>
                <div style={{ fontSize: 46, marginBottom: 8 }}>{c.icon}</div>
                <div style={{ fontFamily: F.sans, fontSize: 18, fontWeight: 700, color: C.textLight, letterSpacing: 2, marginBottom: 4 }}>YOU CALLED IT</div>
                <div style={{ fontFamily: F.sans, fontSize: 19, color: C.textMid, fontStyle: "italic", marginBottom: 10 }}>{c.yours}</div>
                <div style={{ fontFamily: F.sans, fontSize: 18, fontWeight: 700, color: c.color, letterSpacing: 2, marginBottom: 4 }}>FORMAL NAME</div>
                <div style={{ fontFamily: F.serif, fontSize: 23, color: c.color }}>{c.formal}</div>
              </div>
            ))}
          </div>
          <div style={{ padding: 14, background: C.accentLight, border: `1.5px solid ${C.accent}35`, borderRadius: 14, textAlign: "center", animation: "fadeUp 0.4s ease 0.6s both" }}>
            <div style={{ fontFamily: F.serif, fontSize: 24, color: C.text, lineHeight: 1.5, marginBottom: 10 }}>
              The math you'll learn next is just a precise summary<br />of what you already understand.
            </div>
            <div style={{ fontFamily: F.sans, fontSize: 20, color: C.textMid, lineHeight: 1.5, maxWidth: 500, margin: "0 auto" }}>
              Grassland seed banks, coral territories, protozoa in fluctuating temperatures,
              prairie grasses across decades — <strong style={{ color: C.text }}>they all follow this same abstract logic.</strong>
            </div>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginTop: 6 }}>
            <div style={{ padding: 14, background: C.dangerBg, border: `1px solid ${C.danger}25`, borderRadius: 12, animation: "slideR 0.4s ease 0.8s both" }}>
              <div style={{ fontFamily: F.sans, fontSize: 18, fontWeight: 700, color: C.danger, marginBottom: 5 }}>{"\uD83D\uDCA5"} World A — Why it collapsed</div>
              <div style={{ fontFamily: F.sans, fontSize: 19, color: C.text, lineHeight: 1.45 }}>
                Fertilization <strong style={{ color: C.danger }}>destroyed stabilizing differences</strong> (nitrogen niche gone) while increasing fitness differences. Stabilizing &lt; Fitness Δ → Exclusion.
              </div>
            </div>
            <div style={{ padding: 14, background: C.successBg, border: `1px solid ${C.success}25`, borderRadius: 12, animation: "slideR 0.4s ease 0.95s both" }}>
              <div style={{ fontFamily: F.sans, fontSize: 18, fontWeight: 700, color: C.success, marginBottom: 5 }}>{"\u2728"} World B — Why it persisted</div>
              <div style={{ fontFamily: F.sans, fontSize: 19, color: C.text, lineHeight: 1.45 }}>
                Predator removal <strong style={{ color: C.success }}>changed fitness differences</strong> but left stabilizing mechanisms intact. Stabilizing &gt; Fitness Δ → Coexistence.
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ═══════ STEPS CONFIG ═══════ */
const STEPS = [
  { id: "intro", title: "The Mystery", component: StepIntro },
  { id: "worlds", title: "Two Worlds", component: StepWorlds },
  { id: "invasion", title: "Invasion", component: StepInvasion },
  { id: "experiment", title: "Experiment", component: StepExperiment },
  { id: "twist", title: "The Twist", component: StepTwist },
  { id: "synthesis", title: "Synthesis", component: StepSynthesis },
  { id: "reveal", title: "The Reveal", component: StepReveal },
];

/* ═══════ ROOT ═══════ */
export default function App() {
  const [step, setStep] = useState(0);
  const Comp = STEPS[step].component;

  return (
    <div style={{ minHeight: "100vh", background: C.bg, padding: "10px 16px", fontFamily: F.sans, color: C.text, maxWidth: 960, margin: "0 auto" }}>
      {/* Header */}
      <div style={{ marginBottom: 8, borderBottom: `1.5px solid ${C.border}`, paddingBottom: 6 }}>
        <div style={{ fontSize: 18, fontWeight: 700, color: C.textLight, letterSpacing: 3, marginBottom: 2, textTransform: "uppercase" }}>
          Modern Coexistence Theory · Interactive Investigation
        </div>
        <h1 style={{ fontFamily: F.serif, fontSize: 42, color: C.text, margin: 0, fontWeight: 400 }}>
          Two Worlds — The Coexistence Mystery
        </h1>
      </div>
      {/* Progress */}
      <div style={{ display: "flex", gap: 3, marginBottom: 10 }}>
        {STEPS.map((s, i) => (
          <div key={i} onClick={() => i <= step && setStep(i)}
            style={{ flex: 1, cursor: i <= step ? "pointer" : "default", textAlign: "center" }}>
            <div style={{ height: 5, borderRadius: 3, background: i < step ? C.accent : i === step ? C.accent + "60" : "#e0ddd5", transition: "all 0.3s", marginBottom: 4 }} />
            <span style={{ fontSize: 18, fontWeight: 600, letterSpacing: 0.5, color: i === step ? C.accent : i < step ? C.textLight : "#d0ccc0", transition: "color 0.3s" }}>{s.title}</span>
          </div>
        ))}
      </div>
      {/* Content */}
      <div key={step} style={{ minHeight: 300, animation: "fadeUp 0.35s ease" }}>
        <Comp />
      </div>
      {/* Nav */}
      <div style={{ display: "flex", justifyContent: "space-between", marginTop: 8, paddingTop: 8, borderTop: `1.5px solid ${C.border}` }}>
        <button onClick={() => setStep(s => Math.max(0, s - 1))} disabled={step === 0} className={step > 0 ? "hw-lift" : ""}
          style={{ fontFamily: F.sans, fontSize: 19, fontWeight: 600, padding: "8px 20px", border: `1.5px solid ${step === 0 ? "#e0ddd5" : C.border}`, borderRadius: 8, background: "#fff", color: step === 0 ? "#d0ccc0" : C.textMid, cursor: step === 0 ? "default" : "pointer" }}>
          {"\u2190"} Back
        </button>
        <span style={{ fontSize: 18, color: C.textLight, alignSelf: "center", fontWeight: 500 }}>{step + 1} / {STEPS.length}</span>
        <button onClick={() => setStep(s => Math.min(STEPS.length - 1, s + 1))} disabled={step === STEPS.length - 1} className={step < STEPS.length - 1 ? "hw-lift" : ""}
          style={{ fontFamily: F.sans, fontSize: 19, fontWeight: 600, padding: "8px 20px", border: `1.5px solid ${step === STEPS.length - 1 ? "#e0ddd5" : C.accent}`, borderRadius: 8, background: step === STEPS.length - 1 ? "#fff" : C.accentLight, color: step === STEPS.length - 1 ? "#d0ccc0" : C.accent, cursor: step === STEPS.length - 1 ? "default" : "pointer" }}>
          Next {"\u2192"}
        </button>
      </div>
      <div style={{ marginTop: 6, textAlign: "center" }}>
        <span style={{ fontSize: 18, color: "#c8c4b8", letterSpacing: 2, fontWeight: 500 }}>CHESSON (2000) · SEIFAN LAB</span>
      </div>
    </div>
  );
}
