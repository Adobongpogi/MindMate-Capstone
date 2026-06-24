import React, { useEffect } from 'react';
import { subscribeAppSettings } from './src/services/settingsService';
import { NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { ThemeProvider } from './src/context/ThemeContext';
import { LanguageProvider } from './src/context/LanguageContext';
import RootNavigator from './src/navigation/RootNavigator';

// Inner component so it can access AuthContext and only subscribe after auth resolves
function AppContent() {
  const { loading } = useAuth();

  useEffect(() => {
    // Wait until Firebase auth has resolved before subscribing to Firestore
    if (loading) return;

    const unsub = subscribeAppSettings(
      (config) => {
        global.mindMateConfig = config;
      },
      (err) => {
        // Permission errors are expected when user is not logged in — use defaults silently
        if (err?.code !== 'permission-denied') {
          console.error('App settings sync failed:', err);
        }
      }
    );
    return unsub;
  }, [loading]);

  return (
    <SafeAreaProvider>
      <NavigationContainer>
        <RootNavigator />
      </NavigationContainer>
    </SafeAreaProvider>
  );
}

export default function App() {
  return (
    <LanguageProvider>
      <ThemeProvider>
        <AuthProvider>
          <AppContent />
        </AuthProvider>
      </ThemeProvider>
    </LanguageProvider>
  );
}
