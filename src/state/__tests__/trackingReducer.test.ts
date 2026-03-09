import { trackingReducer, initialState } from "../trackingReducer"
import { TrackingState } from "../trackingTypes"
import { DEFAULT_DESTINATION } from "../trackingDefaults"

describe("trackingReducer", () => {
  it("should handle START action", () => {
    const state = trackingReducer(initialState, { type: "START" })

    expect(state.status).toBe("tracking")
    expect(state.errorMessage).toBeUndefined()
  })

  it("should handle LOCATION_UPDATE action", () => {
    const location = {
      latitude: -12.0464,
      longitude: -77.0428,
      accuracy: 10,
      timestamp: Date.now(),
    }

    const state = trackingReducer(
      { ...initialState, status: "tracking" },
      { type: "LOCATION_UPDATE", payload: location },
    )

    expect(state.currentLocation).toEqual(location)
    expect(state.status).toBe("tracking")
  })

  it("should transition from error to tracking on LOCATION_UPDATE", () => {
    const errorState: TrackingState = {
      ...initialState,
      status: "error",
      errorMessage: "Some error",
    }

    const location = {
      latitude: -12.0464,
      longitude: -77.0428,
    }

    const state = trackingReducer(errorState, {
      type: "LOCATION_UPDATE",
      payload: location,
    })

    expect(state.status).toBe("tracking")
    expect(state.currentLocation).toEqual(location)
  })

  it("should handle ARRIVED action", () => {
    const trackingState: TrackingState = {
      ...initialState,
      status: "tracking",
      currentLocation: {
        latitude: -12.121,
        longitude: -77.0306,
      },
    }

    const state = trackingReducer(trackingState, { type: "ARRIVED" })

    expect(state.status).toBe("arrived")
  })

  it("should handle STOP action", () => {
    const trackingState: TrackingState = {
      ...initialState,
      status: "tracking",
    }

    const state = trackingReducer(trackingState, { type: "STOP" })

    expect(state.status).toBe("stopped")
  })

  it("should handle RESET action", () => {
    const stateWithData: TrackingState = {
      status: "arrived",
      currentLocation: {
        latitude: -12.121,
        longitude: -77.0306,
      },
      destination: DEFAULT_DESTINATION,
      distanceToDestination: 10,
      errorMessage: "Some error",
    }

    const state = trackingReducer(stateWithData, { type: "RESET" })

    expect(state.status).toBe("idle")
    expect(state.currentLocation).toBeUndefined()
    expect(state.distanceToDestination).toBeUndefined()
    expect(state.errorMessage).toBeUndefined()
    expect(state.destination).toEqual(DEFAULT_DESTINATION)
  })

  it("should handle ERROR action", () => {
    const errorMessage = "Permission denied"

    const state = trackingReducer(initialState, {
      type: "ERROR",
      payload: errorMessage,
    })

    expect(state.status).toBe("error")
    expect(state.errorMessage).toBe(errorMessage)
  })

  it("should return state unchanged for unknown action", () => {
    const state = trackingReducer(initialState, {
      type: "UNKNOWN" as any,
    })

    expect(state).toEqual(initialState)
  })
})

