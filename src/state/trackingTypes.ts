export type TrackingStatus = "idle" | "tracking" | "arrived" | "error" | "stopped"

export interface Location {
  latitude: number
  longitude: number
  accuracy?: number
  timestamp?: number
}

export interface TrackingState {
  status: TrackingStatus
  currentLocation?: Location
  destination: { latitude: number; longitude: number }
  distanceToDestination?: number
  errorMessage?: string
}

export type TrackingAction =
  | { type: "START" }
  | { type: "LOCATION_UPDATE"; payload: Location }
  | { type: "ARRIVED" }
  | { type: "STOP" }
  | { type: "RESET" }
  | { type: "ERROR"; payload: string }

