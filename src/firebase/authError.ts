export function authErrorMessage(code: string, context?: 'account'): string {
  if (context === 'account') {
    switch (code) {
      case 'auth/invalid-credential':
      case 'auth/wrong-password': return '当前密码不正确。';
      case 'auth/email-already-in-use': return '这个邮箱已被使用。';
      case 'auth/password-does-not-meet-requirements':
      case 'auth/weak-password': return '密码强度不足，请使用更复杂的密码。';
      case 'auth/operation-not-allowed': return '暂时无法修改，请联系管理员。';
      case 'auth/unauthorized-continue-uri': return '验证链接配置有误，请联系管理员。';
    }
  }
  switch (code) {
    case 'auth/requires-recent-login': return '请重新登录后再试。';
    case 'auth/invalid-email': return '请输入有效的邮箱地址。';
    case 'auth/invalid-credential':
    case 'auth/user-not-found':
    case 'auth/wrong-password': return '邮箱或密码不正确，请重新输入。';
    case 'auth/email-already-in-use': return '这个邮箱已注册，请直接登录。';
    case 'auth/weak-password': return '密码至少需要 6 个字符。';
    case 'auth/user-disabled': return '此账号已停用，请联系管理员。';
    case 'auth/too-many-requests': return '尝试次数过多，请稍后再试。';
    case 'auth/network-request-failed': return '网络连接失败，请检查网络后重试。';
    case 'auth/popup-closed-by-user': return '登录窗口已关闭，请重新登录。';
    case 'auth/unauthorized-domain':
    case 'auth/operation-not-allowed': return '暂时无法使用此登录方式，请联系管理员。';
    default: return '操作失败，请稍后重试。';
  }
}
