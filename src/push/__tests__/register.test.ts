const mockStore: Record<string, string> = {};
jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async (k: string) => (k in mockStore ? mockStore[k] : null)),
    setItem: jest.fn(async (k: string, v: string) => {
      mockStore[k] = v;
    }),
    removeItem: jest.fn(async (k: string) => {
      delete mockStore[k];
    }),
  },
}));

const mockDevice = { isDevice: true };
jest.mock('expo-device', () => ({
  __esModule: true,
  get isDevice() {
    return mockDevice.isDevice;
  },
}));

const mockExtra: { eas?: { projectId?: string } } = { eas: { projectId: 'proj-1' } };
jest.mock('expo-constants', () => ({
  __esModule: true,
  default: {
    get expoConfig() {
      return { version: '1.0.0', extra: mockExtra };
    },
    easConfig: undefined,
  },
}));

jest.mock('expo-notifications', () => ({
  __esModule: true,
  AndroidImportance: { HIGH: 6 },
  setNotificationChannelAsync: jest.fn(async () => null),
  getPermissionsAsync: jest.fn(async () => ({ status: 'granted' })),
  requestPermissionsAsync: jest.fn(async () => ({ status: 'granted' })),
  getExpoPushTokenAsync: jest.fn(async () => ({ data: 'ExponentPushToken[abc]' })),
}));
// eslint-disable-next-line @typescript-eslint/no-require-imports
const mockNotifications = require('expo-notifications') as Record<string, jest.Mock>;

jest.mock('react-native', () => ({ Platform: { OS: 'android' } }));

const mockRegister = jest.fn(async () => undefined);
const mockUnregister = jest.fn(async () => undefined);
jest.mock('@/api/endpoints', () => ({
  registerPushDevice: (...args: unknown[]) => mockRegister(...(args as [])),
  unregisterPushDevice: (...args: unknown[]) => mockUnregister(...(args as [])),
}));

jest.mock('@/i18n', () => ({
  __esModule: true,
  default: { t: (k: string) => (k === 'push.channelName' ? 'Alertas' : k) },
  getSystemLanguage: () => 'en',
}));

import { registerForPush, setPushEnabled, unregisterPush } from '../register';

beforeEach(() => {
  jest.clearAllMocks();
  for (const k of Object.keys(mockStore)) delete mockStore[k];
  mockDevice.isDevice = true;
  mockExtra.eas = { projectId: 'proj-1' };
  mockNotifications.getPermissionsAsync.mockResolvedValue({ status: 'granted' });
  mockNotifications.requestPermissionsAsync.mockResolvedValue({ status: 'granted' });
  mockNotifications.getExpoPushTokenAsync.mockResolvedValue({ data: 'ExponentPushToken[abc]' });
});

describe('registerForPush', () => {
  it('registers the token once with platform, locale and version', async () => {
    mockStore['pref:language'] = 'pt-BR';
    const token = await registerForPush();
    expect(token).toBe('ExponentPushToken[abc]');
    expect(mockRegister).toHaveBeenCalledTimes(1);
    expect(mockRegister).toHaveBeenCalledWith({
      token: 'ExponentPushToken[abc]',
      platform: 'android',
      locale: 'pt-BR',
      appVersion: '1.0.0',
      enabled: true,
    });
    expect(mockNotifications.setNotificationChannelAsync).toHaveBeenCalledWith(
      'alerts',
      expect.objectContaining({ name: 'Alertas' }),
    );
  });

  it('does nothing without projectId', async () => {
    mockExtra.eas = { projectId: '' };
    expect(await registerForPush()).toBeNull();
    expect(mockRegister).not.toHaveBeenCalled();
  });

  it('does nothing on a simulator', async () => {
    mockDevice.isDevice = false;
    expect(await registerForPush()).toBeNull();
    expect(mockRegister).not.toHaveBeenCalled();
  });

  it('does nothing when permission is denied', async () => {
    mockNotifications.getPermissionsAsync.mockResolvedValue({ status: 'denied' });
    mockNotifications.requestPermissionsAsync.mockResolvedValue({ status: 'denied' });
    expect(await registerForPush()).toBeNull();
    expect(mockRegister).not.toHaveBeenCalled();
  });

  it('does not throw when getting the token fails (e.g. Expo Go)', async () => {
    mockNotifications.getExpoPushTokenAsync.mockRejectedValue(new Error('unavailable'));
    await expect(registerForPush()).resolves.toBeNull();
    expect(mockRegister).not.toHaveBeenCalled();
  });

  it('does not throw when the API fails', async () => {
    mockRegister.mockRejectedValueOnce(new Error('500'));
    await expect(registerForPush()).resolves.toBeNull();
  });
});

describe('locale and toggle', () => {
  it('falls back to the system language when the preference is unset', async () => {
    await registerForPush();
    expect(mockRegister).toHaveBeenCalledWith(expect.objectContaining({ locale: 'en' }));
  });

  it('disabling without a stored token does not ask permission nor call the API', async () => {
    await setPushEnabled(false);
    expect(mockNotifications.requestPermissionsAsync).not.toHaveBeenCalled();
    expect(mockRegister).not.toHaveBeenCalled();
  });

  it('disabling with a stored token upserts enabled:false without permission prompts', async () => {
    await registerForPush();
    jest.clearAllMocks();
    await setPushEnabled(false);
    expect(mockNotifications.requestPermissionsAsync).not.toHaveBeenCalled();
    expect(mockRegister).toHaveBeenCalledWith(
      expect.objectContaining({ token: 'ExponentPushToken[abc]', enabled: false }),
    );
  });
});

describe('push disabled', () => {
  it('registerForPush never asks permission nor gets a token when disabled', async () => {
    mockStore['pref:pushEnabled'] = 'off';
    mockNotifications.getPermissionsAsync.mockResolvedValue({ status: 'denied' });
    expect(await registerForPush()).toBeNull();
    expect(mockNotifications.requestPermissionsAsync).not.toHaveBeenCalled();
    expect(mockNotifications.getExpoPushTokenAsync).not.toHaveBeenCalled();
    expect(mockRegister).not.toHaveBeenCalled();
  });
});

describe('unregisterPush', () => {
  it('deletes the stored token and clears it', async () => {
    await registerForPush();
    await unregisterPush();
    expect(mockUnregister).toHaveBeenCalledWith('ExponentPushToken[abc]');
    await unregisterPush();
    expect(mockUnregister).toHaveBeenCalledTimes(1);
  });

  it('is a no-op without a stored token', async () => {
    await unregisterPush();
    expect(mockUnregister).not.toHaveBeenCalled();
  });
});
