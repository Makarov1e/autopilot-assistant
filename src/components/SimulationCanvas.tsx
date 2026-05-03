import { useEffect, useRef, useCallback } from 'react';
import { useSimStore } from '../useSimStore';
import { ovalPoint, TRACK, stepVehicle, generateAlerts, resetAlertCooldowns, _pendingLaneChangeAlert } from '../simulationEngine';

const W = 600, H = 500;
const SAMPLE_INTERVAL = 1000; // ms

let _lastSample = 0;
let _sampleT = 0;

function drawTrack(ctx: CanvasRenderingContext2D) {
  // Road background
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, W, H);

  // Draw outer lane (lane 1) border
  for (let lane = 0; lane <= 2; lane++) {
    const laneOffset = (lane - 0.5) * TRACK.laneWidth;
    const rx = TRACK.rx - laneOffset;
    const ry = TRACK.ry - laneOffset;
    ctx.beginPath();
    ctx.ellipse(TRACK.cx, TRACK.cy, rx, ry, 0, 0, Math.PI * 2);
    if (lane === 0 || lane === 2) {
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 3;
    } else {
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([12, 10]);
    }
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Centre dot
  ctx.beginPath();
  ctx.arc(TRACK.cx, TRACK.cy, 4, 0, Math.PI * 2);
  ctx.fillStyle = '#334155';
  ctx.fill();
}

function drawCar(
  ctx: CanvasRenderingContext2D,
  x: number, y: number,
  heading: number,
  color: string,
  isPlayer: boolean,
  laneChangeDir: 0 | 1 | -1 = 0, // -1 = moving inward (lane 1→0), +1 = outward (lane 0→1)
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((heading * Math.PI) / 180);
  const w = isPlayer ? 16 : 13;
  const h = isPlayer ? 26 : 22;

  // Glow during lane change
  if (isPlayer && laneChangeDir !== 0) {
    ctx.shadowColor = '#facc15';
    ctx.shadowBlur = 14;
  }

  // Body
  ctx.beginPath();
  ctx.roundRect(-w / 2, -h / 2, w, h, 4);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.shadowBlur = 0;

  // Windshield
  ctx.fillStyle = isPlayer ? '#7dd3fc' : '#93c5fd80';
  ctx.fillRect(-w / 2 + 2, -h / 2 + 3, w - 4, h * 0.3);

  // Headlights
  if (isPlayer) {
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(-w / 2 + 1, -h / 2, 4, 4);
    ctx.fillRect(w / 2 - 5, -h / 2, 4, 4);
  }

  // Lane-change arrow indicator (drawn in car-local space, right side = outward)
  if (isPlayer && laneChangeDir !== 0) {
    const arrowX = laneChangeDir * (w / 2 + 7);
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(laneChangeDir > 0 ? '▶' : '◀', arrowX, 0);
  }

  ctx.restore();
}

export default function SimulationCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animRef = useRef<number>(0);

  const vehicle = useSimStore((s) => s.vehicle);
  const running = useSimStore((s) => s.running);
  const setVehicle = useSimStore((s) => s.setVehicle);
  const pushAlert = useSimStore((s) => s.pushAlert);
  const pushSpeedSample = useSimStore((s) => s.pushSpeedSample);
  const addDistance = useSimStore((s) => s.addDistance);

  const vehicleRef = useRef(vehicle);
  vehicleRef.current = vehicle;
  const runningRef = useRef(running);
  runningRef.current = running;

  const tick = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Physics
    if (runningRef.current) {
      const prev = vehicleRef.current;
      const next = stepVehicle(prev);

      // Alerts
      const now = Date.now();
      const newAlerts = generateAlerts(next, now, _pendingLaneChangeAlert);
      newAlerts.forEach(pushAlert);

      // Speed sample every second
      if (now - _lastSample > SAMPLE_INTERVAL) {
        _sampleT += SAMPLE_INTERVAL / 1000;
        pushSpeedSample({ t: _sampleT, speed: next.speed });
        addDistance(next.speed / 3600); // very rough: km per 1s
        _lastSample = now;
      }

      setVehicle(next);
      vehicleRef.current = next;
    }

    const v = vehicleRef.current;

    // Draw
    drawTrack(ctx);

    // NPC cars
    v.npcs.forEach((npc) => {
      const pos = ovalPoint(npc.t, npc.lane);
      drawCar(ctx, pos.x, pos.y, pos.heading, npc.color, false);
    });

    // Player car — use visualLane for smooth rendering
    const playerPos = ovalPoint(v.t, v.visualLane ?? v.lane);
    const laneChangeDir = v.isChangingLane
      ? ((v.lane > (v.visualLane ?? v.lane) ? 1 : -1) as 1 | -1)
      : 0;
    drawCar(ctx, playerPos.x, playerPos.y, playerPos.heading, '#3b82f6', true, laneChangeDir);

    // Radar range circle (subtle)
    ctx.beginPath();
    ctx.arc(playerPos.x, playerPos.y, 60, 0, Math.PI * 2);
    ctx.strokeStyle = '#3b82f620';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Speed overlay
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 14px monospace';
    ctx.fillText(`${v.speed.toFixed(0)} km/h`, 12, 22);
    ctx.font = '11px monospace';
    ctx.fillStyle = v.mode === 'autopilot' ? '#4ade80' : v.mode === 'assist' ? '#facc15' : '#94a3b8';
    ctx.fillText(v.mode.toUpperCase(), 12, 38);

    animRef.current = requestAnimationFrame(tick);
  }, [setVehicle, pushAlert, pushSpeedSample, addDistance]);

  useEffect(() => {
    _lastSample = Date.now();
    _sampleT = 0;
    resetAlertCooldowns();
    animRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animRef.current);
  }, [tick]);

  return (
    <canvas
      ref={canvasRef}
      width={W}
      height={H}
      style={{ borderRadius: 12, display: 'block', width: '100%' }}
    />
  );
}
