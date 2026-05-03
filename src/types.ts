export type DriveMode = 'manual' | 'assist' | 'autopilot';

export type AlertPriority = 'info' | 'warning' | 'danger';

export type AlertType =
  | 'obstacle_close'
  | 'lane_departure'
  | 'speed_limit'
  | 'collision_warning'
  | 'mode_change';

export interface Vec2 {
  x: number;
  y: number;
}

export interface RadarObject {
  id: string;
  angle: number;   // degrees, 0 = ahead
  distance: number; // meters (simulated)
  type: 'car' | 'obstacle';
}

export interface SensorData {
  radar: RadarObject[];
  frontDistance: number;   // metres to closest forward object
  laneDeviation: number;   // -1..1, 0 = centred
  speedLimit: number;      // km/h
}

export interface NPC {
  id: string;
  t: number;       // 0..1 progress along the oval path
  speed: number;   // units/frame
  lane: number;    // 0 = inner, 1 = outer
  color: string;
}

export interface VehicleState {
  t: number;           // 0..1 oval progress
  speed: number;       // km/h
  targetSpeed: number; // km/h
  lane: number;        // 0 | 1  (logical lane — used for physics & sensors)
  visualLane: number;  // fractional lane for smooth rendering (animates toward lane)
  heading: number;     // degrees (visual only)
  mode: DriveMode;
  sensors: SensorData;
  npcs: NPC[];
  isChangingLane: boolean; // true while lane-change animation is in progress
}

export interface TripAlert {
  id: string;
  timestamp: number;
  type: AlertType;
  priority: AlertPriority;
  message: string;
}

export interface SpeedSample {
  t: number;    // seconds since trip start
  speed: number;
}

export interface TripLog {
  startTime: number;
  alerts: TripAlert[];
  speedHistory: SpeedSample[];
  distanceTravelled: number; // simulated km
  safetyScore: number;       // 0..100
}
