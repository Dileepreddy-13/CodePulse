/**
 * HTTPS Webhook URL Protocol & Private-Host Guard (Issue #8476)
 */

function isPrivateOrLocalHost(hostname: string): boolean {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (h === 'localhost' || h === '::1' || h === '0.0.0.0') return true;
  if (/^127\./.test(h) || /^10\./.test(h) || /^192\.168\./.test(h)) return true;
  if (/^169\.254\./.test(h)) return true;
  const m172 = /^172\.(\d+)\./.exec(h);
  if (m172 && Number(m172[1]) >= 16 && Number(m172[1]) <= 31) return true;
  return false;
}

export function validateWebhookTargetUrl(rawUrl: string): {
  valid: boolean;
  statusCode: 200 | 400;
  url?: string;
  error?: string;
} {
  let parsed: URL;
  try {
    parsed = new URL((rawUrl ?? '').trim());
  } catch {
    return { valid: false, statusCode: 400, error: 'Invalid webhook URL' };
  }

  if (parsed.protocol !== 'https:') {
    return { valid: false, statusCode: 400, error: 'Webhook URL must use https:// protocol' };
  }
  if (isPrivateOrLocalHost(parsed.hostname)) {
    return { valid: false, statusCode: 400, error: 'Webhook URL cannot target localhost or private IP ranges' };
  }

  return { valid: true, statusCode: 200, url: parsed.toString() };
}
