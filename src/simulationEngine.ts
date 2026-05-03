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

// Cooldown for lane changes (ms)
const LANE_CHANGE_COOLDOWN = 3500;
// How fast visualLane animates toward logical lane (per frame, 0..1 scale)
const VISUAL_LANE_SPEED = 0.028; // ~36 frames ≈ 0.6 s at 60 fps

let _lastLaneChange = 0;
export let _pendingLaneChangeAlert = false;

/**
 * Check whether the target lane is clear enough to merge into.
 * Checks ahead AND behind the player to avoid side collisions.
 */
function isLaneClear(t: number, targetLane: number, npcs: NPC[]): boolean {
  for (const npc of npcs) {
    if (npc.lane !== targetLane) continue;
    const ahead  = ((npc.t - t + 1) % 1);
    const behind = ((t - npc.t + 1) % 1);
    // Wider safety window for adjacent lane merging
    if (ahead < 0.14 || behind < 0.08) return false;
  }
  return true;
}

export function stepVehicle(prev: VehicleState): VehicleState {
  let { speed, targetSpeed, t, lane, visualLane, mode, isChangingLane } = prev;
  _pendingLaneChangeAlert = false;

  // ── Autopilot decision ────────────────────────────────────────────────────
  if (mode === 'autopilot') {
    const fd = prev.sensors.frontDistance;
    const now = Date.now();
    const cooldownElapsed = now - _lastLaneChange > LANE_CHANGE_COOLDOWN;

    if (fd < 40 && !isChangingLane) {
      // Obstacle within 40 m — try to change lane
      const otherLane = 1 - lane;

      if (cooldownElapsed && isLaneClear(t, otherLane, prev.npcs)) {
        // ✅ Lane clear — commit to lane change
        lane = otherLane;
        isChangingLane = true;
        _lastLaneChange = now;
        _pendingLaneChangeAlert = true;
        // Maintain speed during overtake
        targetSpeed = prev.sensors.speedLimit;
      } else {
        // ⛔ Can't change — brake proportionally to proximity
        if (fd < 12) {
          targetSpeed = Math.max(15, speed - 15);
        } else if (fd < 25) {
          targetSpeed = Math.max(25, speed - 8);
        } else {
          targetSpeed = Math.max(35, speed - 3);
        }
      }
    } else if (fd > 55 && targetSpeed < prev.sensors.speedLimit) {
      // Road ahead clear — accelerate back to limit
      targetSpeed = Math.min(prev.sensors.speedLimit, targetSpeed + 5);
    }
  }

  // ── Smooth visual lane animation ──────────────────────────────────────────
  if (visualLane < lane) {
    visualLane = Math.min(lane, visualLane + VISUAL_LANE_SPEED);
  } else if (visualLane > lane) {
    visualLane = Math.max(lane, visualLane - VISUAL_LANE_SPEED);
  }
  // Mark animation complete when visual catches up to logical lane
  if (Math.abs(visualLane - lane) < 0.01) {
    visualLane = lane;
    isChangingLane = false;
  }

  // ── Accelerate / decelerate toward target ─────────────────────────────────
  if (speed < targetSpeed) speed = Math.min(targetSpeed, speed + ACCEL);
  else if (speed > targetSpeed) speed = Math.max(targetSpeed, speed - DECEL);
  speed = Math.max(0, Math.min(180, speed));

  // ── Advance along oval ────────────────────────────────────────────────────
  t = (t + speed * SPEED_TO_T) % 1;

  // Use visualLane for heading calculation so it turns smoothly with the animation
  const pos = ovalPoint(t, visualLane);

  const sensors = computeSensors({ t, lane, speed }, prev.npcs);

  // Step NPCs
  const npcs = prev.npcs.map(npc => ({ ...npc, t: (npc.t + npc.speed) % 1 }));

  return {
    ...prev,
    t,
    speed,
    targetSpeed,
    lane,
    visualLane,
    isChangingLane,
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

export function generateAlerts(state: VehicleState, now: number, laneChanged = false): TripAlert[] {
  const alerts: TripAlert[] = [];
  const push = (type: AlertType, priority: AlertPriority, message: string, cooldown = 4000) => {
    if (now - (_alertCooldown[type] ?? 0) < cooldown) return;
    _alertCooldown[type] = now;
    alerts.push({ id: `${type}-${now}`, timestamp: now, type, priority, message });
  };

  // Lane change notification (instant, no cooldown check needed — engine throttles it)
  if (laneChanged) {
    const laneLabel = state.lane === 0 ? 'внутреннюю' : 'внешнюю';
    alerts.push({
      id: `lane_change-${now}`,
      timestamp: now,
      type: 'mode_change',
      priority: 'info',
      message: `Автопилот: перестроение → ${laneLabel} полосу`,
    });
  }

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
