import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { VehicleState, TripAlert, TripLog, DriveMode, SpeedSample } from './types';
import { createNPCs, computeSensors } from './simulationEngine';

function makeInitialVehicle(): VehicleState {
  const npcs = createNPCs();
  return {
    t: 0,
    speed: 0,
    targetSpeed: 60,
    lane: 0,
    visualLane: 0,
    isChangingLane: false,
    heading: 0,
    mode: 'manual',
    sensors: computeSensors({ t: 0, lane: 0, speed: 0 }, npcs),
    npcs,
  };
}

function makeFreshTrip(): TripLog {
  return {
    startTime: Date.now(),
    alerts: [],
    speedHistory: [],
    distanceTravelled: 0,
    safetyScore: 100,
  };
}

interface SimStore {
  vehicle: VehicleState;
  running: boolean;
  activeAlerts: TripAlert[];
  trip: TripLog;

  // Actions
  setVehicle: (v: VehicleState) => void;
  setRunning: (r: boolean) => void;
  setMode: (m: DriveMode) => void;
  setTargetSpeed: (s: number) => void;
  setLane: (l: number) => void;
  pushAlert: (a: TripAlert) => void;
  dismissAlert: (id: string) => void;
  pushSpeedSample: (s: SpeedSample) => void;
  addDistance: (d: number) => void;
  setSafetyScore: (score: number) => void;
  resetTrip: () => void;
}

export const useSimStore = create<SimStore>()(
  persist(
    (set) => ({
      vehicle: makeInitialVehicle(),
      running: false,
      activeAlerts: [],
      trip: makeFreshTrip(),

      setVehicle: (vehicle) => set({ vehicle }),
      setRunning: (running) => set({ running }),
      setMode: (mode) =>
        set((s) => ({ vehicle: { ...s.vehicle, mode } })),
      setTargetSpeed: (targetSpeed) =>
        set((s) => ({ vehicle: { ...s.vehicle, targetSpeed } })),
      setLane: (lane) =>
        set((s) => ({ vehicle: { ...s.vehicle, lane } })),

      pushAlert: (a) =>
        set((s) => ({
          activeAlerts: [a, ...s.activeAlerts].slice(0, 10),
          trip: {
            ...s.trip,
            alerts: [...s.trip.alerts, a],
            safetyScore: Math.max(0, s.trip.safetyScore - (a.priority === 'danger' ? 10 : a.priority === 'warning' ? 3 : 1)),
          },
        })),

      dismissAlert: (id) =>
        set((s) => ({ activeAlerts: s.activeAlerts.filter((a) => a.id !== id) })),

      pushSpeedSample: (sample) =>
        set((s) => ({
          trip: {
            ...s.trip,
            speedHistory: [...s.trip.speedHistory, sample].slice(-300),
          },
        })),

      addDistance: (d) =>
        set((s) => ({
          trip: { ...s.trip, distanceTravelled: s.trip.distanceTravelled + d },
        })),

      setSafetyScore: (safetyScore) =>
        set((s) => ({ trip: { ...s.trip, safetyScore } })),

      resetTrip: () =>
        set({
          vehicle: makeInitialVehicle(),
          activeAlerts: [],
          trip: makeFreshTrip(),
          running: false,
        }),
    }),
    {
      name: 'autopilot-trip',
      partialize: (s) => ({ trip: s.trip }),
    },
  ),
);
