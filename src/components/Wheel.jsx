import { useCallback, useEffect, useRef, useState } from "react";
import { useTheme } from "../lib/theme.jsx";

const TAU = Math.PI * 2;
const PALETTE = [
  ["#bc7cff", "#090b0b"], ["#ff8067", "#090b0b"], ["#a4e8f2", "#090b0b"],
  ["#7511e2", "#ffffff"], ["#f08dff", "#090b0b"], ["#005c6a", "#ffffff"],
];
const colorFor = (i, n) => {
  let k = i % PALETTE.length;
  if (n > 1 && i === n - 1 && k === 0) k = 2; // avoid two equal neighbours where the wheel wraps
  return PALETTE[k];
};
function hash01(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return ((h >>> 0) % 10000) / 10000;
}
const easeOut = (t) => 1 - Math.pow(1 - t, 4);

let audio = null;
function tick() {
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    const o = audio.createOscillator(); const g = audio.createGain();
    o.type = "square"; o.frequency.value = 900;
    g.gain.setValueAtTime(0.05, audio.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + 0.03);
    o.connect(g).connect(audio.destination); o.start(); o.stop(audio.currentTime + 0.035);
  } catch {}
}

/**
 * names: [{id, name}] currently on the wheel.
 * spin: {id, entry_id, pool: [[id, name], ...]}. A new spin.id animates the wheel to land on entry_id.
 * Every viewer lands on the same spot (offset is derived from the spin id).
 */
export default function Wheel({ names, spin, onDone, hold = false, sound = false, onHubClick, hubLabel = "SPIN", hubDisabled = false, className = "" }) {
  const { theme } = useTheme();
  const wrapRef = useRef(null);
  const canvasRef = useRef(null);
  const rot = useRef(0);
  const list = useRef(names);
  const highlight = useRef(null);
  const [width, setWidth] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setWidth(Math.floor(e.contentRect.width)));
    ro.observe(wrapRef.current);
    return () => ro.disconnect();
  }, []);

  const draw = useCallback(() => {
    const c = canvasRef.current;
    if (!c || !width) return;
    const dpr = window.devicePixelRatio || 1;
    if (c.width !== width * dpr) { c.width = width * dpr; c.height = width * dpr; }
    const ctx = c.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, width);
    const dark = theme === "dark";
    const fg = dark ? "#ffffff" : "#090b0b";
    const bg = dark ? "#090b0b" : "#ffffff";
    const cx = width / 2, cy = width / 2 + 6, R = width / 2 - 16;
    const items = list.current;
    const n = items.length;
    ctx.beginPath(); ctx.arc(cx, cy, R + 6, 0, TAU); ctx.fillStyle = dark ? "#232227" : "#efe7e6"; ctx.fill();
    if (!n) {
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.fillStyle = dark ? "#18171a" : "#f8f2f1"; ctx.fill();
      ctx.fillStyle = dark ? "rgba(255,255,255,.5)" : "rgba(9,11,11,.5)";
      ctx.font = `500 ${Math.max(13, R * 0.07)}px "Geist Variable", sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("Add names to spin", cx, cy + R * 0.35);
    }
    const seg = TAU / Math.max(n, 1);
    const fs = Math.max(9, Math.min(R * 0.075, seg * R * 0.42, 26));
    for (let i = 0; i < n; i++) {
      const a0 = rot.current + i * seg;
      const [fill, ink] = colorFor(i, n);
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, R, a0, a0 + seg); ctx.closePath();
      ctx.fillStyle = fill; ctx.fill();
      if (n < 90) { ctx.strokeStyle = bg; ctx.lineWidth = n > 40 ? 1 : 2; ctx.stroke(); }
      if (highlight.current && items[i].id === highlight.current) {
        ctx.fillStyle = "rgba(255,255,255,0.35)"; ctx.fill();
        ctx.strokeStyle = fg; ctx.lineWidth = 4; ctx.stroke();
      }
      if (n <= 160) {
        ctx.save(); ctx.translate(cx, cy); ctx.rotate(a0 + seg / 2);
        ctx.fillStyle = ink; ctx.textAlign = "right"; ctx.textBaseline = "middle";
        ctx.font = `600 ${fs}px "Geist Variable", sans-serif`;
        let t = items[i].name; const maxW = R * 0.66;
        if (ctx.measureText(t).width > maxW) { while (t.length > 1 && ctx.measureText(t + "…").width > maxW) t = t.slice(0, -1); t += "…"; }
        ctx.fillText(t, R - 14, 1);
        ctx.restore();
      }
    }
    // hub
    const hr = Math.max(26, R * 0.17);
    ctx.beginPath(); ctx.arc(cx, cy, hr, 0, TAU); ctx.fillStyle = bg; ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = dark ? "#2f2d33" : "#efe7e6"; ctx.stroke();
    if (hubLabel) {
      ctx.fillStyle = onHubClick && !hubDisabled ? fg : dark ? "rgba(255,255,255,.45)" : "rgba(9,11,11,.45)";
      ctx.font = `600 ${Math.max(11, hr * 0.36)}px "Geist Mono Variable", monospace`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(hubLabel, cx, cy + 1);
    }
    // pointer
    const pw = Math.max(14, R * 0.07);
    ctx.beginPath(); ctx.moveTo(cx - pw, cy - R - 14); ctx.lineTo(cx + pw, cy - R - 14); ctx.lineTo(cx, cy - R + pw * 1.4); ctx.closePath();
    ctx.shadowColor = "rgba(0,0,0,.35)"; ctx.shadowBlur = 8; ctx.fillStyle = fg; ctx.fill(); ctx.shadowBlur = 0;
    ctx.strokeStyle = bg; ctx.lineWidth = 2; ctx.stroke();
  }, [width, theme, hubLabel, onHubClick, hubDisabled]);

  // Static redraw when names change (not mid-spin).
  useEffect(() => {
    if (spinning || hold) return;
    const ids = names.map((x) => x.id).join();
    if (ids !== list.current.map((x) => x.id).join()) highlight.current = null;
    list.current = names;
    draw();
  }, [names, draw, spinning, hold]);

  // Animate a new spin.
  const lastSpin = useRef(null);
  useEffect(() => {
    if (!spin || spin.id === lastSpin.current) return;
    lastSpin.current = spin.id;
    const pool = spin.pool.map(([id, name]) => ({ id, name }));
    const idx = pool.findIndex((x) => x.id === spin.entry_id);
    if (idx < 0) return;
    const n = pool.length, seg = TAU / n;
    const jitter = (hash01(spin.id) - 0.5) * 0.7 * seg;
    const desired = -Math.PI / 2 - (idx + 0.5) * seg + jitter;
    const from = rot.current;
    const delta = (((desired - from) % TAU) + TAU) % TAU;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const to = from + (reduce ? 0 : TAU * (n > 1 ? 7 : 3)) + delta;
    const dur = reduce ? 600 : 6500;
    list.current = pool; highlight.current = null; setSpinning(true);
    let raf; const t0 = performance.now();
    let lastSeg = Math.floor((-Math.PI / 2 - from) / seg);
    const step = (t) => {
      const k = Math.min(1, (t - t0) / dur);
      rot.current = from + (to - from) * easeOut(k);
      const s = Math.floor((-Math.PI / 2 - rot.current) / seg);
      if (sound && s !== lastSeg) tick();
      lastSeg = s;
      draw();
      if (k < 1) raf = requestAnimationFrame(step);
      else {
        rot.current = ((to % TAU) + TAU) % TAU;
        highlight.current = pool[idx].id; draw();
        setSpinning(false);
        onDoneRef.current?.(pool[idx], spin);
      }
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spin?.id]);

  const onClick = (e) => {
    if (!onHubClick || hubDisabled || spinning) return;
    const r = canvasRef.current.getBoundingClientRect();
    const R = width / 2 - 16;
    const dx = e.clientX - r.left - width / 2, dy = e.clientY - r.top - (width / 2 + 6);
    if (Math.hypot(dx, dy) <= Math.max(26, R * 0.17) + 4) onHubClick();
  };

  return (
    <div ref={wrapRef} className={`wheel ${spinning ? "spinning" : ""} ${className}`}>
      <canvas ref={canvasRef} style={{ width, height: width }} onClick={onClick} className={onHubClick && !hubDisabled ? "clickable" : ""} role="img" aria-label={`Prize wheel with ${names.length} names`} />
    </div>
  );
}
