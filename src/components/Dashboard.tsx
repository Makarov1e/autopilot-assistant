import { useSimStore } from '../useSimStore';
import type { DriveMode } from '../types';
import { Car, Gauge, Shield, Zap, Play, Square, RotateCcw } from 'lucide-react';

const MODES: { value: DriveMode; label: string; color: string }[] = [
  { value: 'manual', label: 'Ручной', color: '#94a3b8' },
  { value: 'assist', label: 'Ассистент', color: '#facc15' },
  { value: 'autopilot', label: 'Автопилот', color: '#4ade80' },
];

export default function Dashboard() {
  const vehicle = useSimStore((s) => s.vehicle);
  const running = useSimStore((s) => s.running);
  const trip = useSimStore((s) => s.trip);
  const setMode = useSimStore((s) => s.setMode);
  const setTargetSpeed = useSimStore((s) => s.setTargetSpeed);
  const setLane = useSimStore((s) => s.setLane);
  const setRunning = useSimStore((s) => s.setRunning);
  const resetTrip = useSimStore((s) => s.resetTrip);

  const { speed, targetSpeed, lane, mode, sensors } = vehicle;
  const speedPct = Math.min(speed / 180, 1);

  const scoreColor =
    trip.safetyScore > 75 ? '#4ade80' : trip.safetyScore > 50 ? '#facc15' : '#f87171';

  return (
    <div className="dashboard">
      {/* Header */}
      <div className="dash-header">
        <Car size={20} />
        <span>AutoPilot Assistant</span>
        <span className="badge" style={{ background: MODES.find((m) => m.value === mode)?.color }}>
          {mode.toUpperCase()}
        </span>
      </div>

      {/* Speedometer */}
      <div className="card">
        <div className="card-title">
          <Gauge size={14} /> Спидометр
        </div>
        <div className="speed-display">
          <span className="speed-value">{speed.toFixed(0)}</span>
          <span className="speed-unit">км/ч</span>
        </div>
        <div className="speed-bar-bg">
          <div
            className="speed-bar-fill"
            style={{
              width: `${speedPct * 100}%`,
              background: speedPct > 0.75 ? '#f87171' : speedPct > 0.5 ? '#facc15' : '#3b82f6',
            }}
          />
        </div>
        <div className="speed-labels">
          <span>0</span>
          <span>Цель: {targetSpeed} км/ч</span>
          <span>180</span>
        </div>

        {/* Target speed slider */}
        <label className="slider-label">
          Целевая скорость
          <input
            type="range"
            min={20}
            max={140}
            step={5}
            value={targetSpeed}
            disabled={mode === 'autopilot'}
            onChange={(e) => setTargetSpeed(Number(e.target.value))}
          />
        </label>
      </div>

      {/* Sensors */}
      <div className="card">
        <div className="card-title">
          <Shield size={14} /> Сенсоры
        </div>
        <div className="sensor-row">
          <span>Дистанция впереди</span>
          <span
            style={{
              color:
                sensors.frontDistance < 15
                  ? '#f87171'
                  : sensors.frontDistance < 30
                  ? '#facc15'
                  : '#4ade80',
            }}
          >
            {sensors.frontDistance.toFixed(1)} м
          </span>
        </div>
        <div className="sensor-row">
          <span>Отклонение полосы</span>
          <span>{(sensors.laneDeviation * 100).toFixed(1)}%</span>
        </div>
        <div className="sensor-row">
          <span>Ограничение скорости</span>
          <span>{sensors.speedLimit} км/ч</span>
        </div>
        <div className="sensor-row">
          <span>Полоса движения</span>
          <div className="lane-buttons">
            {[0, 1].map((l) => (
              <button
                key={l}
                className={`lane-btn ${lane === l ? 'active' : ''}`}
                onClick={() => setLane(l)}
                disabled={mode === 'autopilot'}
              >
                {l === 0 ? 'Внутренняя' : 'Внешняя'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Drive mode */}
      <div className="card">
        <div className="card-title">
          <Zap size={14} /> Режим вождения
        </div>
        <div className="mode-buttons">
          {MODES.map((m) => (
            <button
              key={m.value}
              className={`mode-btn ${mode === m.value ? 'active' : ''}`}
              style={mode === m.value ? { borderColor: m.color, color: m.color } : {}}
              onClick={() => setMode(m.value)}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {/* Safety score */}
      <div className="card">
        <div className="card-title">Оценка безопасности</div>
        <div className="safety-score" style={{ color: scoreColor }}>
          {trip.safetyScore}
          <span className="safety-max">/100</span>
        </div>
        <div className="sensor-row">
          <span>Пройдено</span>
          <span>{trip.distanceTravelled.toFixed(2)} км</span>
        </div>
        <div className="sensor-row">
          <span>Событий</span>
          <span>{trip.alerts.length}</span>
        </div>
      </div>

      {/* Controls */}
      <div className="controls">
        <button
          className={`ctrl-btn ${running ? 'stop' : 'start'}`}
          onClick={() => setRunning(!running)}
        >
          {running ? <><Square size={14} /> Пауза</> : <><Play size={14} /> Старт</>}
        </button>
        <button className="ctrl-btn reset" onClick={resetTrip}>
          <RotateCcw size={14} /> Сброс
        </button>
      </div>
    </div>
  );
}
