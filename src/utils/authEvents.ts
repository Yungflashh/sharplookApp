// Tiny pub/sub so RootNavigator re-checks auth when stored tokens/user change,
// instead of polling AsyncStorage. Call notifyAuthChanged() after any write to
// accessToken / userData / isAuthenticated / emailVerificationPending.
type Listener = () => void;

const listeners = new Set<Listener>();

export const onAuthChanged = (listener: Listener): (() => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const notifyAuthChanged = (): void => {
  listeners.forEach((listener) => listener());
};
