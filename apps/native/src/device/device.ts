import * as Device from "expo-device";
import { Dimensions, Platform, useWindowDimensions } from "react-native";
import { deviceInfo, type FormFactor, formFactor } from "./form-factor";

export const isTV = Platform.isTV;

export function useFormFactor(): FormFactor {
  const { width, height } = useWindowDimensions();
  return formFactor(isTV, width, height);
}

/** Sent at sign-in, so the account's device list says "UnionTV" or "Pixel 8". */
export function currentDevice() {
  const { width, height } = Dimensions.get("window");
  return deviceInfo({
    os: Platform.OS,
    isTV,
    formFactor: formFactor(isTV, width, height),
    deviceName: Device.deviceName,
    modelName: Device.modelName,
  });
}
