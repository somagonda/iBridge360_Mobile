import React, { useEffect, useMemo, useRef } from 'react';
import { AppState, AppStateStatus, StatusBar, useColorScheme, useWindowDimensions } from 'react-native';
import { OrientationLocker, PORTRAIT, UNLOCK } from 'react-native-orientation-locker';
import { Provider } from 'react-redux';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ErrorBoundary } from '../components/common/ErrorBoundary';
import { store } from './store';
import { setGlobalDispatch } from './storeRef';
import { AppNavigator } from '../navigation/AppNavigator';
import { bootstrapAuth, fetchCurrentUser } from '../features/auth/authSlice';

/** Shortest side in dp (Android) / pt (iOS) — matches common tablet / sw600dp breakpoint */
const TABLET_MIN_SHORT_SIDE = 600;

// Register the store dispatch globally so HTTP interceptors can trigger logout on 401.
setGlobalDispatch(store.dispatch);

function BootstrappedApp() {
  const appState = useRef<AppStateStatus>(AppState.currentState);
  const { width, height } = useWindowDimensions();
  const orientationLock = useMemo(() => {
    const shortSide = Math.min(width, height);
    const isTablet = shortSide >= TABLET_MIN_SHORT_SIDE;
    return isTablet ? UNLOCK : PORTRAIT;
  }, [width, height]);

  useEffect(() => {
    // Restore session from local storage, then immediately verify with the
    // server. If the account was disabled from the web while the app was
    // closed, fetchCurrentUser will detect the 400 and call logoutLocal.
    store.dispatch(bootstrapAuth()).then(() => {
      const { isAuthenticated } = store.getState().auth;
      if (isAuthenticated) {
        store.dispatch(fetchCurrentUser());
      }
    });
  }, []);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      // When app comes to foreground, check if the account is still active.
      // If it was disabled from the web, fetchCurrentUser will detect the 400
      // response and call logoutLocal automatically.
      if (appState.current.match(/inactive|background/) && nextState === 'active') {
        const { isAuthenticated } = store.getState().auth;
        if (isAuthenticated) {
          store.dispatch(fetchCurrentUser());
        }
      }
      appState.current = nextState;
    });

    return () => subscription.remove();
  }, []);

  return (
    <>
      <OrientationLocker orientation={orientationLock} />
      <AppNavigator />
    </>
  );
}

export function AppRoot(): React.JSX.Element {
  const isDark = useColorScheme() === 'dark';

  return (
    <ErrorBoundary>
      <Provider store={store}>
        <SafeAreaProvider>
          <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
          <BootstrappedApp />
        </SafeAreaProvider>
      </Provider>
    </ErrorBoundary>
  );
}
