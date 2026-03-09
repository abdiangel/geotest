import { TrackingState, TrackingAction } from "./trackingTypes"
import { DEFAULT_DESTINATION } from "./trackingDefaults"

export const initialState: TrackingState = {
  status: "idle",
  destination: DEFAULT_DESTINATION,
}

export function trackingReducer(
  state: TrackingState,
  action: TrackingAction,
): TrackingState {
  switch (action.type) {
    case "START":
      return {
        ...state,
        status: "tracking",
        errorMessage: undefined,
      }

    case "LOCATION_UPDATE":
      return {
        ...state,
        currentLocation: action.payload,
        status: state.status === "error" ? "tracking" : state.status,
      }

    case "ARRIVED":
      return {
        ...state,
        status: "arrived",
      }

    case "STOP":
      return {
        ...state,
        status: "stopped",
      }

    case "RESET":
      return {
        ...initialState,
        destination: state.destination, // Keep destination
      }

    case "ERROR":
      return {
        ...state,
        status: "error",
        errorMessage: action.payload,
      }

    default:
      return state
  }
}

