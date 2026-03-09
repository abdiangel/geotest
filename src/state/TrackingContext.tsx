import React, { createContext, useContext, useReducer, ReactNode } from "react"
import {
  trackingReducer,
  initialState,
} from "./trackingReducer"
import { TrackingState, TrackingAction } from "./trackingTypes"

interface TrackingContextValue {
  state: TrackingState
  dispatch: React.Dispatch<TrackingAction>
}

const TrackingContext = createContext<TrackingContextValue | undefined>(
  undefined,
)

export function TrackingProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(trackingReducer, initialState)

  return (
    <TrackingContext.Provider value={{ state, dispatch }}>
      {children}
    </TrackingContext.Provider>
  )
}

export function useTracking() {
  const context = useContext(TrackingContext)
  if (context === undefined) {
    throw new Error("useTracking must be used within a TrackingProvider")
  }
  return context
}

