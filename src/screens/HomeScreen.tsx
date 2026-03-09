import React, { useEffect } from "react"
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Linking,
  Platform,
} from "react-native"
import { useNavigation } from "@react-navigation/native"
import { NativeStackNavigationProp } from "@react-navigation/native-stack"
import { useTracking } from "../state/TrackingContext"
import {
  requestLocationPermission,
  checkLocationPermission,
} from "../location/locationService"
import { RootStackParamList } from "../navigation/types"

type HomeScreenNavigationProp = NativeStackNavigationProp<
  RootStackParamList,
  "Home"
>

export function HomeScreen() {
  const navigation = useNavigation<HomeScreenNavigationProp>()
  const { dispatch } = useTracking()

  // Request permission on mount to ensure app appears in Settings
  // This is necessary because iOS only shows apps in Settings after they've requested permission at least once
  useEffect(() => {
    const requestPermissionOnMount = async () => {
      if (Platform.OS === "ios") {
        const permissionStatus = await checkLocationPermission()
        // If permission hasn't been granted, request it to register the app in Settings
        // This makes the app appear in Settings > Privacy & Security > Location Services
        if (permissionStatus === "denied") {
          await requestLocationPermission()
        }
      }
    }

    requestPermissionOnMount()
  }, [])

  const handleStart = async () => {
    // First check if permission is already granted
    let permissionResult = await checkLocationPermission()

    // If not granted, request it
    if (permissionResult === "denied") {
      permissionResult = await requestLocationPermission()
    }

    if (permissionResult === "denied") {
      Alert.alert(
        "Permission Required",
        "Location permission is required to start tracking. Would you like to open settings to enable it?",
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
      return
    }

    dispatch({ type: "START" })
    navigation.navigate("Map")
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Tracking Session</Text>
      <Text style={styles.description}>
        Press Start to begin tracking your location and navigate to the
        destination.
      </Text>
      <TouchableOpacity style={styles.button} onPress={handleStart}>
        <Text style={styles.buttonText}>Start</Text>
      </TouchableOpacity>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
    backgroundColor: "#fff",
  },
  title: {
    fontSize: 24,
    fontWeight: "bold",
    marginBottom: 16,
    color: "#333",
  },
  description: {
    fontSize: 16,
    textAlign: "center",
    marginBottom: 32,
    color: "#666",
    lineHeight: 24,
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
})

