import type { VehicleState, NPC, SensorData, RadarObject } from './types';

// ─── Oval track geometry ──────────────────────────────────────────────────────
export const TRACK = {
  cx: 300, cy: 250,
  rx: 220, ry: 160,
  laneWidth: 36,   // px per lane
};

/** Convert t (0..1) to pixel position on oval centre-line of given lane */
export function ovalPoint(t: number, lane: number): { x: number; y: number; heading: number } {
  const angle = t * Math.PI * 2;
  const laneOffset = (lane - 0.5) * TRACK.laneWidth;
  const rx = TRACK.rx - laneOffset;
  const ry = TRACK.ry - laneOffset;
  const x = TRACK.cx + rx * Math.cos(angle);
  const y = TRACK.cy + ry * Math.sin(angle);
  // Heading: tangent direction
  const dx = -rx * Math.sin(angle);
  const dy = ry * Math.cos(angle);
  const heading = Math.atan2(dy, dx) * (180 / Math.PI);
  return { x, y, heading };
}

// ─── NPC speed constants ──────────────────────────────────────────────────────
const NPC_SPEED_RANGE = [0.0008, 0.0016]; // t units per frame

/** Build initial NPC cars */
export function createNPCs(): NPC[] {
  const colors = ['#f97316', '#8b5cf6', '#ec4899', '#14b8a6', '#f59e0b'];
  return Array.from({ length: 5 }, (_, i) => ({
    id: `npc-${i}`,
    t: i * 0.2,
    speed: NPC_SPEED_RANGE[0] + Math.random() * (NPC_SPEED_RANGE[1] - NPC_SPEED_RANGE[0]),
    lane: i % 2,
    color: colors[i],
  }));
}

// ─── Sensor computation ───────────────────────────────────────────────────────
const RADAR_RANGE = 80; // simulated metres

export function computeSensors(
  vehicle: Pick<VehicleState, 't' | 'lane' | 'speed'>,
  npcs: NPC[],
): SensorData {
  const myPos = ovalPoint(vehicle.t, vehicle.lane);

  const radar: RadarObject[] = [];
  let frontDistance = RADAR_RANGE;

  for (const npc of npcs) {
    const npcPos = ovalPoint(npc.t, npc.lane);
    const dx = npcPos.x - myPos.x;
    const dy = npcPos.y - myPos.y;
    const dist = Math.sqrt(dx * dx + dy * dy);

    if (dist > RADAR_RANGE * 2.5) continue; // too far, ignore

    // Angle relative to our heading
    const worldAngle = Math.atan2(dy, dx) * (180 / Math.PI);
    const relAngle = ((worldAngle - myPos.heading + 540) % 360) - 180;
    const simMetres = dist * 0.4; // pixel → metres scale

    radar.push({
      id: npc.id,
      angle: relAngle,
      distance: Math.min(simMetres, RADAR_RANGE),
      type: 'car',
    });

    // Front distance: same lane, ahead of us
    if (npc.lane === vehicle.lane) {
      const tDiff = ((npc.t - vehicle.t + 1) % 1);
      if (tDiff < 0.25) {
        const ahead = tDiff * RADAR_RANGE * 4;
        if (ahead < frontDistance) frontDistance = ahead;
      }
    }
  }

  // Lane deviation: slight oscillation to simulate road noise
  const laneDeviation = Math.sin(Date.now() / 400) * 0.05;

  return {
    radar,
    frontDistance,
    laneDeviation,
    speedLimit: 90,
  };
}

// ─── Physics step ─────────────────────────────────────────────────────────────
const ACCEL = 2;   // km/h per frame
const DECEL = 4;
const SPEED_TO_T = 1 / 40000; // km/h → t-units/frame approx

export function stepVehicle(prev: VehicleState): VehicleState {
  let { speed, targetSpeed, t, lane, mode } = prev;

  // Autopilot: adapt target speed to keep safe distance
  if (mode === 'autopilot') {
    const fd = prev.sensors.frontDistance;
    if (fd < 15) {
      targetSpeed = Math.max(20, targetSpeed - 10);
    } else if (fd > 40 && targetSpeed < prev.sensors.speedLimit) {
      targetSpeed = Math.min(prev.sensors.speedLimit, targetSpeed + 5);
    }
  }

  // Accelerate / decelerate toward target
  if (speed < targetSpeed) speed = Math.min(targetSpeed, speed + ACCEL);
  else if (speed > targetSpeed) speed = Math.max(targetSpeed, speed - DECEL);

  speed = Math.max(0, Math.min(180, speed));

  // Advance along oval
  t = (t + speed * SPEED_TO_T) % 1;

  const pos = ovalPoint(t, lane);

  const sensors = computeSensors({ t, lane, speed }, prev.npcs);

  // Step NPCs
  const npcs = prev.npcs.map(npc => ({ ...npc, t: (npc.t + npc.speed) % 1 }));

  return {
    ...prev,
    t,
    speed,
    targetSpeed,
    lane,
    heading: pos.heading,
    sensors,
    npcs,
    mode,
  };
}

// ─── Alert generation ─────────────────────────────────────────────────────────
import type { TripAlert, AlertType, AlertPriority } from './types';

let _alertCooldown: Record<AlertType, number> = {
  obstacle_close: 0,
  collision_warning: 0,
  lane_departure: 0,
  speed_limit: 0,
  mode_change: 0,
};

export function generateAlerts(state: VehicleState, now: number): TripAlert[] {
  const alerts: TripAlert[] = [];
  const push = (type: AlertType, priority: AlertPriority, message: string, cooldown = 4000) => {
    if (now - (_alertCooldown[type] ?? 0) < cooldown) return;
    _alertCooldown[type] = now;
    alerts.push({ id: `${type}-${now}`, timestamp: now, type, priority, message });
  };

  const fd = state.sensors.frontDistance;
  if (fd < 10) push('collision_warning', 'danger', `Экстренное торможение! Дистанция ${fd.toFixed(0)} м`);
  else if (fd < 25) push('obstacle_close', 'warning', `Близкое препятствие: ${fd.toFixed(0)} м`, 2000);

  if (Math.abs(state.sensors.laneDeviation) > 0.6) push('lane_departure', 'warning', 'Выезд из полосы!');

  if (state.speed > state.sensors.speedLimit + 10)
    push('speed_limit', 'info', `Превышение скорости: ${state.speed.toFixed(0)} км/ч`, 6000);

  return alerts;
}

export function resetAlertCooldowns() {
  _alertCooldown = {
    obstacle_close: 0, collision_warning: 0,
    lane_departure: 0, speed_limit: 0, mode_change: 0,
  };
}
