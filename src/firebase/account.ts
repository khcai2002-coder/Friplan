export function accountCapabilities(providerIds: readonly string[], isAnonymous = false) {
  if (isAnonymous) {
    return { canChangeName: true, canChangeEmail: false, canChangePassword: false, canSave: true };
  }
  const googleOnly = providerIds.includes('google.com') && !providerIds.includes('password');
  return { canChangeName: true, canChangeEmail: !googleOnly, canChangePassword: !googleOnly, canSave: false };
}

export type AccountChange =
  | { kind: 'name'; displayName: string }
  | { kind: 'email'; newEmail: string; currentPassword: string }
  | { kind: 'password'; password: string; currentPassword: string }
  | { kind: 'saveGoogle' }
  | { kind: 'saveEmail'; email: string; password: string };
