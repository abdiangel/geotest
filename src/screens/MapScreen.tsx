import React, { useEffect, useRef, useState, useCallback } from "react"
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Linking,
  Platform,
  AppState,
  AppStateStatus,
} from "react-native"
import MapView, { Marker, PROVIDER_DEFAULT } from "react-native-maps"
import { useNavigation } from "@react-navigation/native"
import { NativeStackNavigationProp } from "@react-navigation/native-stack"
import { useTracking } from "../state/TrackingContext"
import {
  startWatchingLocation,
  stopWatchingLocation,
  checkLocationPermission,
  getCurrentPosition,
} from "../location/locationService"
import { calculateDistance } from "../utils/distance"
import { ARRIVAL_THRESHOLD_METERS } from "../state/trackingDefaults"
import { RootStackParamList } from "../navigation/types"
import { Location } from "../state/trackingTypes"

type MapScreenNavigationProp = NativeStackNavigationProp<
  RootStackParamList,
  "Map"
>

export function MapScreen() {
  const navigation = useNavigation<MapScreenNavigationProp>()
  const { state, dispatch } = useTracking()
  const mapRef = useRef<MapView>(null)
  const watchIdRef = useRef<number | null>(null)
  const statusRef = useRef(state.status)
  const [hasPermission, setHasPermission] = useState<boolean | null>(null)

  // Function to fetch and update location
  const fetchAndUpdateLocation = useCallback(async () => {
    if (!hasPermission) return

    try {
      console.log("🔄 Fetching location (app opened/foreground)...")
      const location = await getCurrentPosition()
      dispatch({ type: "LOCATION_UPDATE", payload: location })
      console.log("✅ Location updated:", {
        lat: location.latitude,
        lng: location.longitude,
      })
    } catch (error) {
      console.warn("Failed to fetch location:", error)
    }
  }, [hasPermission, dispatch])

  // Check permissions on mount and get initial location
  useEffect(() => {
    const checkPermissionAndGetLocation = async () => {
      const permissionResult = await checkLocationPermission()
      const granted = permissionResult === "granted"
      setHasPermission(granted)

      if (!granted) {
        Alert.alert(
          "Permission Required",
          "Location permission is required to track your position. Would you like to open settings to enable it?",
          [
            { text: "Cancel", style: "cancel" },
            {
              text: "Open Settings",
              onPress: () => {
                if (Platform.OS === "ios") {
                  Linking.openURL("app-settings:")
                } else {
                  Linking.openSettings()
                }
              },
            },
          ],
        )
        // Navigate back to home if no permission
        navigation.navigate("Home")
        return
      }

      // Get initial location immediately when permission is granted
      await fetchAndUpdateLocation()
    }

    checkPermissionAndGetLocation()
  }, [navigation, dispatch, fetchAndUpdateLocation])

  // Listen for app state changes (foreground/background)
  useEffect(() => {
    const subscription = AppState.addEventListener(
      "change",
      (nextAppState: AppStateStatus) => {
        if (nextAppState === "active" && hasPermission) {
          // App came to foreground - fetch fresh location
          console.log("📱 App came to foreground, fetching location...")
          fetchAndUpdateLocation()
        }
      },
    )

    return () => {
      subscription.remove()
    }
  }, [hasPermission, fetchAndUpdateLocation])

  // Keep status ref in sync
  useEffect(() => {
    statusRef.current = state.status
  }, [state.status])

  useEffect(() => {
    // Guard: Don't start watching if no permission
    if (hasPermission === false) {
      return
    }

    if (state.status === "tracking" && !watchIdRef.current && hasPermission) {
      watchIdRef.current = startWatchingLocation(
        (location: Location) => {
          dispatch({ type: "LOCATION_UPDATE", payload: location })

          // Calculate distance
          const distance = calculateDistance(
            location.latitude,
            location.longitude,
            state.destination.latitude,
            state.destination.longitude,
          )

          // Check if arrived (only dispatch once when status is still tracking)
          if (
            distance <= ARRIVAL_THRESHOLD_METERS &&
            statusRef.current === "tracking"
          ) {
            dispatch({ type: "ARRIVED" })
          }
        },
        (error) => {
          // Filter network errors - they're common in simulator and not critical
          const isNetworkError = 
            error.message?.toLowerCase().includes('network') ||
            error.code === 2
          
          if (!isNetworkError) {
            dispatch({
              type: "ERROR",
              payload: `Location error: ${error.message}`,
            })
          } else {
            console.warn('⚠️ Network location unavailable (simulator), GPS should still work')
            // Don't show error to user - GPS coordinates from simulator work fine
          }
        },
      )
    }

    return () => {
      if (watchIdRef.current !== null) {
        stopWatchingLocation(watchIdRef.current)
        watchIdRef.current = null
      }
    }
  }, [state.status, dispatch, state.destination, hasPermission])

  // Periodic location refresh for simulator testing
  // This polls for location changes every 2 seconds to detect manual simulator location changes
  useEffect(() => {
    if (state.status === "tracking" && hasPermission) {
      const refreshInterval = setInterval(async () => {
        try {
          const location = await getCurrentPosition()
          // Always update to ensure we catch simulator location changes
          // The reducer/state will handle deduplication if needed
          console.log('🔄 Location refreshed (simulator polling):', {
            lat: location.latitude,
            lng: location.longitude,
          })
          dispatch({ type: "LOCATION_UPDATE", payload: location })
        } catch (error) {
          console.warn("Failed to refresh location:", error)
        }
      }, 2000) // Poll every 2 seconds

      return () => clearInterval(refreshInterval)
    }
  }, [state.status, hasPermission, dispatch])

  // Check for arrival whenever currentLocation changes
  // This ensures arrival is detected even if watchPosition doesn't fire updates
  useEffect(() => {
    // Check for arrival whenever currentLocation changes
    if (
      state.currentLocation &&
      state.status === "tracking"
    ) {
      const distance = calculateDistance(
        state.currentLocation.latitude,
        state.currentLocation.longitude,
        state.destination.latitude,
        state.destination.longitude,
      )

      console.log('📍 Distance check:', {
        distance: Math.round(distance),
        threshold: ARRIVAL_THRESHOLD_METERS,
        status: state.status,
      })

      if (distance <= ARRIVAL_THRESHOLD_METERS) {
        console.log('✅ Arrived! Dispatching ARRIVED action')
        dispatch({ type: "ARRIVED" })
      }
    }
  }, [state.currentLocation, state.destination, state.status, dispatch])

  // Fit map to show both user and destination
  useEffect(() => {
    // Guard: Don't fit map if no permission or map not ready
    if (hasPermission === false || !mapRef.current) {
      return
    }

    // Fit map to show both locations
    // If we have current location, fit to both. Otherwise, just show destination initially
    const coordinates: Array<{ latitude: number; longitude: number }> = []
    
    if (state.currentLocation) {
      coordinates.push({
        latitude: state.currentLocation.latitude,
        longitude: state.currentLocation.longitude,
      })
    }
    
    coordinates.push({
      latitude: state.destination.latitude,
      longitude: state.destination.longitude,
    })

    // Use a small timeout to ensure map is fully rendered
    const timeoutId = setTimeout(() => {
      if (mapRef.current) {
        mapRef.current.fitToCoordinates(coordinates, {
          edgePadding: { top: 100, right: 50, bottom: 200, left: 50 },
          animated: true,
        })
      }
    }, 100)

    return () => clearTimeout(timeoutId)
  }, [state.currentLocation, state.destination, hasPermission])

  const handleStopTracker = () => {
    if (watchIdRef.current !== null) {
      stopWatchingLocation(watchIdRef.current)
      watchIdRef.current = null
    }
    dispatch({ type: "STOP" })
    dispatch({ type: "RESET" })
    navigation.navigate("Home")
  }

  const distance =
    state.currentLocation &&
    calculateDistance(
      state.currentLocation.latitude,
      state.currentLocation.longitude,
      state.destination.latitude,
      state.destination.longitude,
    )

  const isStopButtonEnabled = state.status === "arrived"

  // Guard: Don't render map functionality if no permission
  if (hasPermission === false) {
    return (
      <View style={styles.container}>
        <View style={styles.permissionContainer}>
          <Text style={styles.permissionText}>
            Location permission is required to use this screen.
          </Text>
          <TouchableOpacity
            style={styles.button}
            onPress={() => navigation.navigate("Home")}
          >
            <Text style={styles.buttonText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </View>
    )
  }

  // Show loading state while checking permissions
  if (hasPermission === null) {
    return (
      <View style={styles.container}>
        <View style={styles.permissionContainer}>
          <Text style={styles.permissionText}>Checking permissions...</Text>
        </View>
      </View>
    )
  }

  return (
    <View style={styles.container}>
      <MapView
        ref={mapRef}
        style={styles.map}
        provider={PROVIDER_DEFAULT}
        initialRegion={{
          // Calculate center point between current location and destination
          latitude: state.currentLocation
            ? (state.currentLocation.latitude + state.destination.latitude) / 2
            : state.destination.latitude,
          longitude: state.currentLocation
            ? (state.currentLocation.longitude + state.destination.longitude) / 2
            : state.destination.longitude,
          // Use larger delta to ensure both locations are visible
          latitudeDelta: state.currentLocation ? 0.02 : 0.01,
          longitudeDelta: state.currentLocation ? 0.02 : 0.01,
        }}
        showsUserLocation={hasPermission}
        showsMyLocationButton={false}
        followsUserLocation={false}
        onMapReady={() => {
          // Fit map when map is ready
          if (mapRef.current) {
            const coordinates: Array<{ latitude: number; longitude: number }> = []
            if (state.currentLocation) {
              coordinates.push({
                latitude: state.currentLocation.latitude,
                longitude: state.currentLocation.longitude,
              })
            }
            coordinates.push({
              latitude: state.destination.latitude,
              longitude: state.destination.longitude,
            })
            
            setTimeout(() => {
              if (mapRef.current) {
                mapRef.current.fitToCoordinates(coordinates, {
                  edgePadding: { top: 100, right: 50, bottom: 200, left: 50 },
                  animated: true,
                })
              }
            }, 300)
          }
        }}
      >
        {state.currentLocation && (
          <Marker
            coordinate={{
              latitude: state.currentLocation.latitude,
              longitude: state.currentLocation.longitude,
            }}
            title="Your Location"
            pinColor="blue"
          />
        )}
        <Marker
          coordinate={{
            latitude: state.destination.latitude,
            longitude: state.destination.longitude,
          }}
          title="Destination"
          pinColor="red"
        />
      </MapView>

      <View style={styles.overlay}>
        <View style={styles.infoContainer}>
          {state.status === "error" && (
            <Text style={styles.errorText}>{state.errorMessage}</Text>
          )}
          {state.status === "tracking" && (
            <Text style={styles.statusText}>
              Tracking... get closer to enable Stop.
            </Text>
          )}
          {state.status === "arrived" && (
            <Text style={styles.arrivedText}>
              Arrived! You can stop tracking now.
            </Text>
          )}
          {distance !== undefined && (
            <Text style={styles.distanceText}>
              Distance: {Math.round(distance)} m
            </Text>
          )}
          {/* Debug: Show actual coordinates */}
          {state.currentLocation && (
            <Text style={styles.debugText}>
              Your Location: {state.currentLocation.latitude.toFixed(6)}, {state.currentLocation.longitude.toFixed(6)}
              {state.currentLocation.accuracy && ` (Accuracy: ${Math.round(state.currentLocation.accuracy)}m)`}
            </Text>
          )}
        </View>

        <TouchableOpacity
          style={[
            styles.stopButton,
            !isStopButtonEnabled && styles.stopButtonDisabled,
          ]}
          onPress={handleStopTracker}
          disabled={!isStopButtonEnabled}
        >
          <Text
            style={[
              styles.stopButtonText,
              !isStopButtonEnabled && styles.stopButtonTextDisabled,
            ]}
          >
            Stop tracker
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  map: {
    flex: 1,
  },
  overlay: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: "rgba(255, 255, 255, 0.95)",
    padding: 16,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
  },
  infoContainer: {
    marginBottom: 16,
  },
  statusText: {
    fontSize: 16,
    color: "#666",
    textAlign: "center",
    marginBottom: 8,
  },
  arrivedText: {
    fontSize: 16,
    color: "#28a745",
    fontWeight: "600",
    textAlign: "center",
    marginBottom: 8,
  },
  errorText: {
    fontSize: 16,
    color: "#dc3545",
    textAlign: "center",
    marginBottom: 8,
  },
  distanceText: {
    fontSize: 18,
    fontWeight: "600",
    color: "#333",
    textAlign: "center",
  },
  stopButton: {
    backgroundColor: "#dc3545",
    paddingVertical: 14,
    borderRadius: 8,
  },
  stopButtonDisabled: {
    backgroundColor: "#ccc",
  },
  stopButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
    textAlign: "center",
  },
  stopButtonTextDisabled: {
    color: "#999",
  },
  permissionContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  permissionText: {
    fontSize: 16,
    color: "#666",
    textAlign: "center",
    marginBottom: 24,
  },
  button: {
    backgroundColor: "#007AFF",
    paddingHorizontal: 32,
    paddingVertical: 16,
    borderRadius: 8,
    minWidth: 120,
  },
  buttonText: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "600",
    textAlign: "center",
  },
  debugText: {
    fontSize: 12,
    color: "#999",
    textAlign: "center",
    marginTop: 8,
    fontFamily: Platform.OS === "ios" ? "Courier" : "monospace",
  },
})

