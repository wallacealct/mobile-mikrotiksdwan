import { ApiError } from '@/api/client';

import { loginErrorKey } from '../AuthContext';

// O AuthContext importa o registro de push, que puxa o AsyncStorage nativo (indisponível no jest).
jest.mock('@/push/register', () => ({
  registerForPush: jest.fn(),
  unregisterPush: jest.fn(),
}));
import { QrInvalidError, QrWrongServerError } from '../qr';
import { MonitorAccessError } from '../session';

describe('loginErrorKey', () => {
  it('maps QR errors', () => {
    expect(loginErrorKey(new QrInvalidError())).toBe('auth.qrInvalid');
    expect(loginErrorKey(new QrWrongServerError())).toBe('auth.qrWrongServer');
  });

  it('maps access and API errors', () => {
    expect(loginErrorKey(new MonitorAccessError())).toBe('auth.profileNotAllowed');
    expect(loginErrorKey(new ApiError(403, null))).toBe('auth.profileNotAllowed');
    expect(loginErrorKey(new ApiError(429, null))).toBe('auth.tooManyAttempts');
    expect(loginErrorKey(new ApiError(422, null))).toBe('auth.qrInvalid');
    expect(loginErrorKey(new ApiError(401, null))).toBe('auth.qrInvalid');
  });

  it('falls back to a generic message', () => {
    expect(loginErrorKey(new ApiError(500, null))).toBe('auth.loginFailed');
    expect(loginErrorKey(new Error('boom'))).toBe('auth.loginFailed');
  });
});
