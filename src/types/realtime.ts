export interface VehiclePositionEvent {
  vehicleId: string;
  lat: number;
  lng: number;
  speedKmh: number | null;
  heading: number | null;
  recordedAt: string;
}

export interface GeofenceAlertEvent {
  vehicleId: string;
  geofenceId: string;
  geofenceName: string;
  type: "ENTER" | "EXIT";
  occurredAt: string;
}

export type RealtimeEnvelope =
  | { event: "vehicle:position"; payload: VehiclePositionEvent }
  | { event: "geofence:event"; payload: GeofenceAlertEvent };
