import { useEffect, useRef } from 'react';
import { useSimStore } from '../useSimStore';

const SIZE = 160;
const CX = SIZE / 2;
const CY = SIZE / 2;
const R = SIZE / 2 - 8;
const MAX_DIST = 80;

export default function RadarView() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sensors = useSimStore((s) => s.vehicle.sensors);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Background
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, SIZE, SIZE);

    // Radar rings
    for (let i = 1; i <= 3; i++) {
      ctx.beginPath();
      ctx.arc(CX, CY, (R * i) / 3, 0, Math.PI * 2);
      ctx.strokeStyle = '#1e3a5f';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Cross-hairs
    ctx.strokeStyle = '#1e3a5f';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(CX, CY - R); ctx.lineTo(CX, CY + R);
    ctx.moveTo(CX - R, CY); ctx.lineTo(CX + R, CY);
    ctx.stroke();

    // Range labels
    ctx.fillStyle = '#334155';
    ctx.font = '9px monospace';
    ctx.fillText('80m', CX + 2, CY - R + 10);
    ctx.fillText('40m', CX + 2, CY - R / 1.5 + 8);

    // Sweep line (aesthetic, rotates slowly)
    const sweep = (Date.now() / 800) % (Math.PI * 2);
    const grad = ctx.createLinearGradient(
      CX, CY,
      CX + R * Math.cos(sweep),
      CY + R * Math.sin(sweep),
    );
    grad.addColorStop(0, '#22c55e40');
    grad.addColorStop(1, '#22c55e00');
    ctx.beginPath();
    ctx.moveTo(CX, CY);
    ctx.arc(CX, CY, R, sweep - 0.5, sweep);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    // Objects
    sensors.radar.forEach((obj) => {
      const angleRad = (obj.angle - 90) * (Math.PI / 180);
      const dist = Math.min(obj.distance, MAX_DIST);
      const px = CX + (dist / MAX_DIST) * R * Math.cos(angleRad);
      const py = CY + (dist / MAX_DIST) * R * Math.sin(angleRad);

      const color = obj.distance < 20 ? '#f87171' : obj.distance < 40 ? '#facc15' : '#4ade80';
      ctx.beginPath();
      ctx.arc(px, py, 5, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();

      // Glow
      ctx.beginPath();
      ctx.arc(px, py, 8, 0, Math.PI * 2);
      ctx.fillStyle = `${color}30`;
      ctx.fill();
    });

    // Self dot
    ctx.beginPath();
    ctx.arc(CX, CY, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#3b82f6';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(CX, CY, 9, 0, Math.PI * 2);
    ctx.fillStyle = '#3b82f630';
    ctx.fill();

    // Label
    ctx.fillStyle = '#64748b';
    ctx.font = '9px monospace';
    ctx.fillText('RADAR', 6, SIZE - 6);
  });

  // Animate with requestAnimationFrame via re-renders (parent already redraws via store)
  // We just re-run the effect whenever sensors change
  useEffect(() => {
    let id: number;
    const loop = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      id = requestAnimationFrame(loop);
    };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, []);

  return (
    <canvas
      ref={canvasRef}
      width={SIZE}
      height={SIZE}
      style={{ borderRadius: 8, display: 'block' }}
    />
  );
}
