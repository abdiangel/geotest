import React from "react"
import { StatusBar, useColorScheme } from "react-native"
import { SafeAreaProvider } from "react-native-safe-area-context"
import { TrackingProvider } from "./src/state/TrackingContext"
import { AppNavigator } from "./src/navigation/AppNavigator"

function App() {
  const isDarkMode = useColorScheme() === "dark"

  return (
    <SafeAreaProvider>
      <StatusBar barStyle={isDarkMode ? "light-content" : "dark-content"} />
      <TrackingProvider>
        <AppNavigator />
      </TrackingProvider>
    </SafeAreaProvider>
  )
}

export default App
