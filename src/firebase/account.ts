export function accountCapabilities(providerIds: readonly string[]) {
  const googleOnly = providerIds.includes('google.com') && !providerIds.includes('password');
  return { canChangeName: true, canChangeEmail: !googleOnly, canChangePassword: !googleOnly };
}

export type AccountChange =
  | { kind: 'name'; displayName: string }
  | { kind: 'email'; newEmail: string; currentPassword: string }
  | { kind: 'password'; password: string; currentPassword: string };
