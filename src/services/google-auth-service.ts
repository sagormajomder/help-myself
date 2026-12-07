import {
  GoogleSignin,
  isCancelledResponse,
  isNoSavedCredentialFoundResponse,
  isSuccessResponse,
  statusCodes,
  type User,
} from '@react-native-google-signin/google-signin';
import { Platform } from 'react-native';

import type { GoogleUserInfo } from '@/types/auth';

export const DRIVE_APPDATA_SCOPE = 'https://www.googleapis.com/auth/drive.appdata';

const IOS_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.trim() ?? '';

let configured = false;

export class GoogleAuthError extends Error {
  code: 'WEB_UNSUPPORTED' | 'CONFIG_MISSING' | 'PLAY_SERVICES' | 'AUTH_REQUIRED' | 'UNKNOWN';

  constructor(
    code: 'WEB_UNSUPPORTED' | 'CONFIG_MISSING' | 'PLAY_SERVICES' | 'AUTH_REQUIRED' | 'UNKNOWN',
    message: string
  ) {
    super(message);
    this.code = code;
  }
}

function isAuthRequiredNativeError(err: unknown): boolean {
  const maybeCode = (err as { code?: string })?.code;
  if (maybeCode === statusCodes.SIGN_IN_REQUIRED || maybeCode === 'getTokens') {
    return true;
  }
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
  return (
    msg.includes('sign_in_required') ||
    msg.includes('sign in required') ||
    msg.includes('requires a user to be signed in') ||
    msg.includes('failed authentication recovery') ||
    msg.includes('invalid_grant') ||
    msg.includes('needconsent')
  );
}

export function isGoogleAuthConfigured(): boolean {
  if (Platform.OS === 'web') return false;
  if (Platform.OS === 'ios') return IOS_CLIENT_ID.length > 0;
  // Android uses the native Android OAuth client (package + SHA-1) with offlineAccess: false,
  // so no webClientId or .env configuration is needed on Android.
  return true;
}

function formatNativeAuthError(err: unknown, fallback: string): string {
  const baseMessage = err instanceof Error && err.message ? err.message : fallback;
  const code = (err as { code?: string | number })?.code;
  if (code !== undefined && code !== null) {
    const codeStr = String(code).trim();
    if (codeStr && !baseMessage.includes(codeStr)) {
      return `${baseMessage} (code: ${codeStr})`;
    }
  }
  return baseMessage;
}

export function preconfigureGoogleAuth(): void {
  if (!isGoogleAuthConfigured()) return;
  try {
    ensureConfigured();
  } catch {
    // Ignore preconfiguration errors; interactive sign-in surfaces actionable errors
  }
}

function ensureConfigured(): void {
  if (Platform.OS === 'web') {
    throw new GoogleAuthError('WEB_UNSUPPORTED', 'Google Sign-In is only supported on native builds.');
  }
  if (Platform.OS === 'ios' && !IOS_CLIENT_ID) {
    throw new GoogleAuthError(
      'CONFIG_MISSING',
      'Missing EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID environment variable.'
    );
  }
  if (configured) return;

  GoogleSignin.configure({
    ...(Platform.OS === 'ios' && IOS_CLIENT_ID ? { iosClientId: IOS_CLIENT_ID } : {}),
    scopes: [DRIVE_APPDATA_SCOPE],
    offlineAccess: false,
  });
  configured = true;
}

function mapUser(data: User): GoogleUserInfo {
  return {
    id: data.user.id,
    email: data.user.email,
    name: data.user.name,
    photoUrl: data.user.photo,
  };
}

export async function signInWithGoogle(): Promise<
  { status: 'success'; user: GoogleUserInfo } | { status: 'cancelled' }
> {
  ensureConfigured();

  try {
    if (Platform.OS === 'android') {
      await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    }

    const response = await GoogleSignin.signIn();
    if (isCancelledResponse(response)) {
      return { status: 'cancelled' };
    }
    if (!isSuccessResponse(response)) {
      return { status: 'cancelled' };
    }

    let userData = response.data;
    const grantedScopes = userData.scopes ?? [];
    if (!grantedScopes.includes(DRIVE_APPDATA_SCOPE)) {
      const added = await GoogleSignin.addScopes({ scopes: [DRIVE_APPDATA_SCOPE] });
      if (!added || isCancelledResponse(added)) {
        return { status: 'cancelled' };
      }
      if (isSuccessResponse(added)) {
        userData = added.data;
      }
    }

    if (!(userData.scopes ?? []).includes(DRIVE_APPDATA_SCOPE)) {
      throw new GoogleAuthError(
        'AUTH_REQUIRED',
        'Google Drive AppData permission is required to sync backups.'
      );
    }

    return {
      status: 'success',
      user: mapUser(userData),
    };
  } catch (err: unknown) {
    if (err instanceof GoogleAuthError) {
      throw err;
    }
    const maybeCode = (err as { code?: string })?.code;
    if (maybeCode === statusCodes.SIGN_IN_CANCELLED) {
      return { status: 'cancelled' };
    }
    if (maybeCode === statusCodes.IN_PROGRESS) {
      return { status: 'cancelled' };
    }
    if (err instanceof Error && err.message.toLowerCase().includes('failed to add scopes')) {
      return { status: 'cancelled' };
    }
    if (maybeCode === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
      throw new GoogleAuthError('PLAY_SERVICES', 'Google Play Services are unavailable.');
    }
    if (isAuthRequiredNativeError(err)) {
      throw new GoogleAuthError(
        'AUTH_REQUIRED',
        formatNativeAuthError(err, 'Google Sign-In required.')
      );
    }
    throw new GoogleAuthError(
      'UNKNOWN',
      formatNativeAuthError(err, 'Google Sign-In failed.')
    );
  }
}

export async function restoreGoogleSessionSilently(): Promise<GoogleUserInfo | null> {
  if (!isGoogleAuthConfigured()) return null;
  try {
    ensureConfigured();
    const response = await GoogleSignin.signInSilently();
    if (isNoSavedCredentialFoundResponse(response)) {
      return null;
    }
    if (isSuccessResponse(response)) {
      return mapUser(response.data);
    }
    return null;
  } catch {
    return null;
  }
}

export async function getGoogleAccessToken(): Promise<string> {
  ensureConfigured();
  try {
    if (!GoogleSignin.getCurrentUser()) {
      if (!GoogleSignin.hasPreviousSignIn()) {
        throw new GoogleAuthError(
          'AUTH_REQUIRED',
          'Google session expired or disconnected. Please reconnect.'
        );
      }
      const silent = await GoogleSignin.signInSilently();
      if (isNoSavedCredentialFoundResponse(silent)) {
        throw new GoogleAuthError(
          'AUTH_REQUIRED',
          'Google session expired or disconnected. Please reconnect.'
        );
      }
    }

    const tokens = await GoogleSignin.getTokens();
    if (!tokens.accessToken) {
      throw new GoogleAuthError('AUTH_REQUIRED', 'Failed to obtain Google OAuth access token.');
    }
    return tokens.accessToken;
  } catch (err: unknown) {
    if (err instanceof GoogleAuthError) {
      throw err;
    }
    if (isAuthRequiredNativeError(err)) {
      throw new GoogleAuthError(
        'AUTH_REQUIRED',
        formatNativeAuthError(err, 'Google Sign-In required.')
      );
    }
    throw new GoogleAuthError(
      'UNKNOWN',
      formatNativeAuthError(err, 'Failed to obtain Google OAuth access token.')
    );
  }
}

export async function clearGoogleCachedToken(token: string): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    await GoogleSignin.clearCachedAccessToken(token);
  } catch {
    // Ignore cache clear failures
  }
}

export async function signOutGoogle(): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    if (isGoogleAuthConfigured()) {
      ensureConfigured();
      await GoogleSignin.signOut();
    }
  } catch {
    // Ignore sign-out errors when session is already cleared
  }
}

export async function revokeGoogleAccess(): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    if (isGoogleAuthConfigured()) {
      ensureConfigured();
      await GoogleSignin.revokeAccess();
    }
  } catch {
    await signOutGoogle();
  }
}
