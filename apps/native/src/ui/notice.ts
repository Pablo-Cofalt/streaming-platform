import { Alert, Platform, ToastAndroid } from "react-native";

/** Short native message; on Android it doesn't block the remote or the screen. */
export function notice(message: string) {
  if (Platform.OS === "android") ToastAndroid.show(message, ToastAndroid.SHORT);
  else Alert.alert(message);
}

/** Until the player arrives (#21). */
export const playComingSoon = () => notice("La reproducción llega muy pronto.");
