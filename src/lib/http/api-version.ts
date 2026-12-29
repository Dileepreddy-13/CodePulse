export const DEFAULT_API_VERSION = 'v1';
export const SUPPORTED_API_VERSIONS = ['v1', 'v2'] as const;
export type SupportedApiVersion = (typeof SUPPORTED_API_VERSIONS)[number];

export interface DeprecatedVersionMeta {
  deprecatedAt: string; // RFC 8594 or ISO date string
  sunsetAt?: string; // HTTP-date / ISO date string
  successor?: string;
}

export interface VersionNegotiationResult {
  ok: boolean;
  version?: SupportedApiVersion;
  statusCode: 200 | 400;
  error?: string;
  headers: Record<string, string>;
}

const DEFAULT_DEPRECATIONS: Partial<Record<SupportedApiVersion, DeprecatedVersionMeta>> = {};

/**
 * Extracts requested API version from URL path (`/api/v2/...`) or header
 * (`X-API-Version` / `Accept-Version`), defaulting to `v1`.
 */
export function resolveApiVersion(input: {
  pathname?: string | null;
  headerVersion?: string | null;
  deprecatedVersions?: Partial<Record<SupportedApiVersion, DeprecatedVersionMeta>>;
}): VersionNegotiationResult {
  const pathMatch = input.pathname?.match(/\/api\/(v\d+)(?:\/|$)/i);
  const rawVersion = (
    pathMatch?.[1] ??
    input.headerVersion?.trim() ??
    DEFAULT_API_VERSION
  ).toLowerCase();

  const normalized = /^\d+$/.test(rawVersion) ? `v${rawVersion}` : rawVersion;

  if (!SUPPORTED_API_VERSIONS.includes(normalized as SupportedApiVersion)) {
    return {
      ok: false,
      statusCode: 400,
      error: `Unsupported API version "${rawVersion}". Supported versions: ${SUPPORTED_API_VERSIONS.join(', ')}`,
      headers: {
        'X-API-Supported-Versions': SUPPORTED_API_VERSIONS.join(', '),
      },
    };
  }

  const version = normalized as SupportedApiVersion;
  const headers: Record<string, string> = {
    'X-API-Version': version,
  };

  const deprecations = input.deprecatedVersions ?? DEFAULT_DEPRECATIONS;
  const meta = deprecations[version];
  if (meta) {
    headers.Deprecation = meta.deprecatedAt;
    if (meta.sunsetAt) {
      headers.Sunset = meta.sunsetAt;
    }
    if (meta.successor) {
      headers.Link = `<${meta.successor}>; rel="successor-version"`;
    }
  }

  return {
    ok: true,
    version,
    statusCode: 200,
    headers,
  };
}
