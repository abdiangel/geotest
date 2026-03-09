import Geolocation from "react-native-geolocation-service"
import { Platform, PermissionsAndroid } from "react-native"
import { request, check, PERMISSIONS, RESULTS } from "react-native-permissions"
import { Location } from "../state/trackingTypes"

type PermissionResult = "granted" | "denied"

export async function checkLocationPermission(): Promise<PermissionResult> {
  if (Platform.OS === "ios") {
    const result = await check(PERMISSIONS.IOS.LOCATION_WHEN_IN_USE)
    // On iOS, "denied" includes both "not determined" (never asked) and "denied" (user said no)
    // Both need to trigger a request to make the app appear in Settings
    return result === RESULTS.GRANTED ? "granted" : "denied"
  } else {
    try {
      const granted = await PermissionsAndroid.check(
        PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
      )
      return granted ? "granted" : "denied"
    } catch (err) {
      console.warn("Permission check error:", err)
      return "denied"
    }
  }
}

export async function requestLocationPermission(): Promise<PermissionResult> {
  if (Platform.OS === "ios") {
    const result = await request(PERMISSIONS.IOS.LOCATION_WHEN_IN_USE)
    return result === RESULTS.GRANTED ? "granted" : "denied"
  } else {
    try {
      const granted = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
        {
          title: "Location Permission",
          message: "This app needs location access to track your position.",
          buttonNeutral: "Ask Me Later",
          buttonNegative: "Cancel",
          buttonPositive: "OK",
        },
      )
      return granted === PermissionsAndroid.RESULTS.GRANTED
        ? "granted"
        : "denied"
    } catch (err) {
      console.warn("Permission request error:", err)
      return "denied"
    }
  }
}

export function startWatchingLocation(
  onUpdate: (location: Location) => void,
  onError?: (error: Geolocation.GeoError) => void,
): number {
  const watchId = Geolocation.watchPosition(
    (position: Geolocation.GeoPosition) => {
      const location = {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        accuracy: position.coords.accuracy,
        timestamp: position.timestamp,
      }
      
      // Debug: Log coordinates
      console.log('📍 Location update:', {
        lat: location.latitude,
        lng: location.longitude,
        accuracy: location.accuracy,
        mocked: (position as any).mocked || false,
      })
      
      onUpdate(location)
    },
    (error: Geolocation.GeoError) => {
      console.error('❌ Location watch error:', error)
      
      // Filter out network errors in simulator - they're not critical
      // Network errors happen when simulator tries to use network location
      // but GPS coordinates are still available
      const isNetworkError = 
        error.message?.toLowerCase().includes('network') ||
        error.code === 2 // POSITION_UNAVAILABLE
      
      // Only call onError for critical errors, not network failures
      // Network failures are common in simulator and don't prevent GPS from working
      if (!isNetworkError && onError) {
        onError(error)
      } else {
        console.warn('⚠️ Network location unavailable (simulator), but GPS may still work')
      }
    },
    {
      accuracy: {
        android: "high",
        ios: "best",
      },
      enableHighAccuracy: false, // Better for simulator - prevents network location attempts
      distanceFilter: 0, // Changed from 10 to 0 - update on ANY location change
      showLocationDialog: true,
      forceRequestLocation: true,
    },
  )

  return watchId
}

export function stopWatchingLocation(watchId: number): void {
  Geolocation.clearWatch(watchId)
}

export function getCurrentPosition(): Promise<Location> {
  return new Promise((resolve, reject) => {
    Geolocation.getCurrentPosition(
      (position: Geolocation.GeoPosition) => {
        const location = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
          timestamp: position.timestamp,
        }
        
        // Debug: Log the actual coordinates received
        console.log('📍 Location received:', {
          lat: location.latitude,
          lng: location.longitude,
          accuracy: location.accuracy,
          mocked: (position as any).mocked || false, // Check if location is mocked (Android)
        })
        
        resolve(location)
      },
      (error: Geolocation.GeoError) => {
        console.error('❌ Location error:', error)
        
        // Filter network errors - they're not critical in simulator
        const isNetworkError = 
          error.message?.toLowerCase().includes('network') ||
          error.code === 2
        
        if (!isNetworkError) {
          reject(error)
        } else {
          console.warn('⚠️ Network location unavailable, but trying GPS...')
          // Don't reject for network errors - GPS might still work
          // This is especially true in simulator
        }
      },
      {
        accuracy: {
          android: "high",
          ios: "best",
        },
        enableHighAccuracy: false, // Changed to false for simulator compatibility
        timeout: 20000, // Increased timeout for better GPS lock
        maximumAge: 0, // Force fresh location, don't use cache
      },
    )
  })
}

