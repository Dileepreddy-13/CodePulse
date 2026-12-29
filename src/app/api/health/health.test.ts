import { afterEach, describe, expect, it } from 'vitest';
import { GET as getLive } from './live/route';
import { GET as getReady } from './ready/route';

const ORIG_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const ORIG_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

afterEach(() => {
  if (ORIG_URL === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  else process.env.NEXT_PUBLIC_SUPABASE_URL = ORIG_URL;

  if (ORIG_KEY === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  else process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = ORIG_KEY;
});

describe('Health check routes', () => {
  it('/api/health/live returns 200 without external dependencies', async () => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    const res = await getLive();
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toContain('no-store');
    const json = await res.json();
    expect(json.status).toBe('ok');
    expect(json.check).toBe('liveness');
  });

  it('/api/health/ready returns 200 when Supabase config is valid', async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'test-anon-key';

    const res = await getReady();
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.status).toBe('ready');
    expect(json.checks.supabaseConfig.ok).toBe(true);
  });

  it('/api/health/ready returns 503 when required config is missing', async () => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    const res = await getReady();
    expect(res.status).toBe(503);
    const json = await res.json();
    expect(json.status).toBe('not_ready');
    expect(json.checks.supabaseConfig.ok).toBe(false);
  });

  it('/api/health/ready returns 503 when Supabase URL is malformed', async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'not-a-valid-url';
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'test-anon-key';

    const res = await getReady();
    expect(res.status).toBe(503);
    const json = await res.json();
    expect(json.checks.supabaseConfig.ok).toBe(false);
  });
});
