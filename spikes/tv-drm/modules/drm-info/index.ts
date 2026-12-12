import { requireNativeModule } from "expo";

export interface WidevineInfo {
  supported: boolean;
  securityLevel?: string | null;
  version?: string | null;
  systemId?: string | null;
  hdcpLevel?: string | null;
  maxHdcpLevel?: string | null;
}

export interface DeviceInfo {
  manufacturer: string;
  model: string;
  sdk: number;
  abis: string;
  totalMemMb: number;
  availMemMb: number;
}

const DrmInfo = requireNativeModule<{
  getWidevineInfo(): WidevineInfo;
  getDeviceInfo(): DeviceInfo;
}>("DrmInfo");

export default DrmInfo;
