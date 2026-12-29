/**
 * GitHub owner/repo Format Validator (Issue #8503)
 */

const GITHUB_OWNER_RE = /^[a-zA-Z0-9](?:[a-zA-Z0-9]|-(?=[a-zA-Z0-9])){0,38}$/;
const GITHUB_REPO_RE = /^[a-zA-Z0-9._-]{1,100}$/;

export function validateOwnerRepoSlug(slug: string): {
  valid: boolean;
  statusCode: 200 | 400;
  owner?: string;
  repo?: string;
  error?: string;
} {
  const parts = (slug ?? '').trim().split('/');
  if (parts.length !== 2) {
    return { valid: false, statusCode: 400, error: 'Repository must be in owner/repo format' };
  }
  const [owner, repo] = parts;
  if (!GITHUB_OWNER_RE.test(owner) || !GITHUB_REPO_RE.test(repo) || repo === '.' || repo === '..') {
    return { valid: false, statusCode: 400, error: 'Malformed GitHub owner or repository name' };
  }
  return { valid: true, statusCode: 200, owner, repo };
}
