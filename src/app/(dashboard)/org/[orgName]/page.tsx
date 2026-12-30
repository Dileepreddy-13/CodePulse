'use client';

import React, { useEffect, useState } from 'react';
import {
  Users,
  GitFork,
  GitCommit,
  Trophy,
  Star,
  ShieldCheck,
  Loader2,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import { OrgMetricCard } from '@/components/cards/org-metric-card';

export interface OrgRepoSummary {
  name: string;
  stars: number;
  forks: number;
  velocity: number;
  lang: string;
}

export interface OrgContributorSummary {
  rank: number;
  name: string;
  username: string;
  score: number;
  commits: number;
}

export interface OrgAnalyticsData {
  name: string;
  members: number;
  repositories: number;
  monthlyCommits: number;
  velocityScore: number;
  topRepos: OrgRepoSummary[];
  podium: OrgContributorSummary[];
}

export default function OrgAnalyticsPage({
  params,
}: {
  params: Promise<{ orgName: string }>;
}) {
  const unwrappedParams = React.use(params);
  const orgName = unwrappedParams.orgName?.trim() || 'nexus-org';

  const [orgData, setOrgData] = useState<OrgAnalyticsData | null>(null);
  const [loadedOrg, setLoadedOrg] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [retryTick, setRetryTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);

    async function fetchOrgAnalytics() {
      try {
        const res = await fetch(`/api/org/${encodeURIComponent(orgName)}`, {
          signal: controller.signal,
        });
        if (!res.ok) {
          throw new Error(`Failed to fetch organization analytics (HTTP ${res.status})`);
        }
        const json = (await res.json()) as OrgAnalyticsData;
        if (!cancelled) {
          setOrgData(json);
          setErrorMsg(null);
          setLoadedOrg(orgName);
        }
      } catch (err: unknown) {
        if (!cancelled) {
          setOrgData(null);
          setErrorMsg(
            err instanceof Error
              ? err.message
              : 'Unable to load organization metrics.',
          );
          setLoadedOrg(orgName);
        }
      }
    }

    void fetchOrgAnalytics().finally(() => clearTimeout(timeoutId));
    return () => {
      cancelled = true;
      clearTimeout(timeoutId);
      controller.abort();
    };
  }, [orgName, retryTick]);

  const isLoading = loadedOrg !== orgName;

  return (
    <div className="container mx-auto py-8 px-4 max-w-6xl space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border pb-6">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-primary to-purple-600 flex items-center justify-center text-primary-foreground font-black text-2xl shadow-lg">
            {orgName.substring(0, 2).toUpperCase()}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl md:text-3xl font-extrabold text-foreground">
                {orgData?.name || orgName}
              </h1>
              <span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary text-xs font-semibold border border-primary/20">
                GitHub Organization Telemetry
              </span>
            </div>
            <p className="text-sm text-muted-foreground mt-1">
              Cross-team engineering velocity and collaborative repository leaderboard
            </p>
          </div>
        </div>
      </div>

      {isLoading ? (
        <div
          role="status"
          data-testid="org-loading"
          className="flex items-center justify-center gap-2 rounded-xl border border-border bg-card p-10 text-sm text-muted-foreground"
        >
          <Loader2 className="h-4 w-4 animate-spin text-primary" />
          <span>Fetching live metrics for @{orgName}...</span>
        </div>
      ) : errorMsg || !orgData ? (
        <div
          role="alert"
          data-testid="org-error"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
            {errorMsg || `Organization '${orgName}' could not be loaded.`}
          </span>
          <button
            type="button"
            onClick={() => {
              setLoadedOrg('');
              setErrorMsg(null);
              setRetryTick((n) => n + 1);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-400/30 px-2.5 py-1 font-medium text-rose-100 hover:bg-rose-500/20"
          >
            <RefreshCw className="h-3 w-3" /> Retry
          </button>
        </div>
      ) : (
        <>
          {/* KPI Stats */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <OrgMetricCard
              title="Engineers & Contributors"
              value={orgData.members}
              icon={Users}
              badge="Live Org Roster"
              badgeColor="emerald"
            />
            <OrgMetricCard
              title="Active Repositories"
              value={orgData.repositories}
              icon={GitFork}
            />
            <OrgMetricCard
              title="Monthly Commits"
              value={orgData.monthlyCommits}
              icon={GitCommit}
              badge="Active Telemetry"
              badgeColor="primary"
            />
            <OrgMetricCard
              title="Team Velocity Index"
              value={`${orgData.velocityScore} / 100`}
              icon={ShieldCheck}
              badge={orgData.velocityScore >= 80 ? 'High Velocity' : 'Steady Velocity'}
              badgeColor="emerald"
            />
          </div>

          {/* 2-Column Split: Top Repos & Internal Leaderboard */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Top Repositories */}
            <div className="rounded-xl border border-border bg-card p-6 space-y-4">
              <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
                <Star className="h-5 w-5 text-amber-400" />
                High Velocity Repositories
              </h2>
              {orgData.topRepos.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No public repositories reported for {orgData.name}.
                </p>
              ) : (
                <div className="space-y-3">
                  {orgData.topRepos.map((repo) => (
                    <div
                      key={repo.name}
                      className="p-4 rounded-lg bg-background/50 border border-border/60 flex items-center justify-between"
                    >
                      <div>
                        <div className="font-semibold text-foreground text-sm flex items-center gap-2">
                          {repo.name}
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground font-mono">
                            {repo.lang}
                          </span>
                        </div>
                        <div className="text-xs text-muted-foreground mt-1 flex items-center gap-3">
                          <span>★ {repo.stars} stars</span>
                          <span>⑂ {repo.forks} forks</span>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-xs font-mono font-bold text-emerald-400">
                          {repo.velocity} Velocity
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Internal Leaderboard Podium */}
            <div className="rounded-xl border border-border bg-card p-6 space-y-4">
              <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
                <Trophy className="h-5 w-5 text-primary" />
                Internal Contributor Podium
              </h2>
              {orgData.podium.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No public organization contributors available.
                </p>
              ) : (
                <div className="space-y-3">
                  {orgData.podium.map((contributor) => (
                    <div
                      key={contributor.username}
                      className="p-4 rounded-lg bg-background/50 border border-border/60 flex items-center justify-between"
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-7 h-7 rounded-full flex items-center justify-center font-bold text-xs ${
                            contributor.rank === 1
                              ? 'bg-amber-400 text-slate-950'
                              : contributor.rank === 2
                              ? 'bg-slate-300 text-slate-950'
                              : 'bg-amber-700 text-white'
                          }`}
                        >
                          #{contributor.rank}
                        </div>
                        <div>
                          <div className="font-semibold text-foreground text-sm">
                            {contributor.name}
                          </div>
                          <div className="text-xs font-mono text-muted-foreground">
                            @{contributor.username}
                          </div>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-sm font-bold text-foreground">
                          {contributor.score} XP
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          {contributor.commits} commits
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
