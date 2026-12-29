'use client';

import React, { useMemo, useState } from 'react';
import ReactECharts from 'echarts-for-react';
import { useQuery } from '@tanstack/react-query';
import {
    AlertCircle,
    Briefcase,
    Database,
    GitBranch,
    Network,
    Users,
} from 'lucide-react';
import type { DeveloperIntelligenceReport } from '@/types/skillGraph';

interface SkillGraphApiResponse {
    report: DeveloperIntelligenceReport;
    cohort: Array<{
        developerId: string;
        handle: string;
        fullName: string;
        roleTitle: string;
    }>;
}

export default function DeveloperSkillGraphDashboard() {
    const [selectedDevId, setSelectedDevId] = useState<string>('dev_abhi_01');

    const { data, isLoading, error } = useQuery<SkillGraphApiResponse>({
        queryKey: ['skill-graph', selectedDevId],
        queryFn: async () => {
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), 10_000);
            try {
                const res = await fetch(
                    `/api/skill-graph?developerId=${encodeURIComponent(selectedDevId)}`,
                    { signal: controller.signal }
                );
                if (!res.ok) throw new Error(`Skill Graph API failed (${res.status})`);
                return res.json();
            } finally {
                clearTimeout(timer);
            }
        },
    });

    const radarOption = useMemo(() => {
        const axes = data?.report.radarAxes || [];
        return {
            backgroundColor: 'transparent',
            tooltip: { trigger: 'item' },
            legend: {
                bottom: 0,
                textStyle: { color: '#94a3b8', fontSize: 11 },
                data: ['Empirical Battle Telemetry', 'GNN 2-Hop Latent Projection'],
            },
            radar: {
                radius: '64%',
                indicator: axes.map((a) => ({ name: a.label, max: 100 })),
                splitArea: { areaStyle: { color: ['rgba(15,23,42,0.7)', 'rgba(30,41,59,0.45)'] } },
                axisLine: { lineStyle: { color: '#334155' } },
                splitLine: { lineStyle: { color: '#1e293b' } },
                axisName: { color: '#cbd5e1', fontSize: 11 },
            },
            series: [
                {
                    type: 'radar',
                    data: [
                        {
                            value: axes.map((a) => a.empiricalScore),
                            name: 'Empirical Battle Telemetry',
                            lineStyle: { color: '#22d3ee', width: 2 },
                            itemStyle: { color: '#22d3ee' },
                            areaStyle: { color: 'rgba(34, 211, 238, 0.22)' },
                        },
                        {
                            value: axes.map((a) => a.gnnInferredScore),
                            name: 'GNN 2-Hop Latent Projection',
                            lineStyle: { color: '#e879f9', width: 2, type: 'dashed' },
                            itemStyle: { color: '#e879f9' },
                            areaStyle: { color: 'rgba(232, 121, 249, 0.14)' },
                        },
                    ],
                },
            ],
        };
    }, [data]);

    if (isLoading) {
        return (
            <div className="rounded-xl border border-slate-800 bg-slate-950 p-6 text-xs text-cyan-400">
                Running 2-layer GraphSAGE neighborhood aggregation over Neo4j property graph...
            </div>
        );
    }

    if (error || !data) {
        return (
            <div className="rounded-xl border border-rose-500/40 bg-rose-950/30 p-4 text-xs text-rose-300">
                {(error as Error)?.message || 'Failed to load developer skill graph'}
            </div>
        );
    }

    const { report, cohort } = data;

    return (
        <div className="space-y-5 rounded-xl border border-slate-800 bg-slate-950 p-5 text-slate-100">
            {/* Header & Developer Switcher */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
                <div className="flex items-center gap-2.5">
                    <Network className="h-5 w-5 text-cyan-400" />
                    <div>
                        <h2 className="text-sm font-semibold text-slate-100">
                            GNN Developer Skill Graph & Empirical Talent Engine
                        </h2>
                        <p className="flex items-center gap-1.5 text-xs text-slate-400">
                            <Database className="h-3 w-3 text-emerald-400" />
                            Property Graph Backend: <span className="font-mono text-emerald-300">{report.graphBackend}</span> • 16D Latent Vector Space
                        </p>
                    </div>
                </div>

                <select
                    aria-label="Select Developer"
                    value={selectedDevId}
                    onChange={(e) => setSelectedDevId(e.target.value)}
                    className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-200"
                >
                    {cohort.map((dev) => (
                        <option key={dev.developerId} value={dev.developerId}>
                            {dev.fullName} (@{dev.handle})
                        </option>
                    ))}
                </select>
            </div>

            {/* Top Grid: ECharts Radar + Latent Knowledge Gaps */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
                    <div className="mb-1 flex items-center justify-between text-xs">
                        <span className="font-semibold text-cyan-300">
                            Multi-Dimensional Radar Skill Topology
                        </span>
                        <span className="font-mono text-[10px] text-slate-400">
                            L2 Norm: [{report.embedding16d.slice(0, 3).join(', ')}...]
                        </span>
                    </div>
                    <ReactECharts option={radarOption} style={{ height: '300px', width: '100%' }} />
                </div>

                {/* Latent Knowledge Gaps */}
                <div className="space-y-2.5 rounded-xl border border-slate-800 bg-slate-900/60 p-4 text-xs">
                    <div className="flex items-center gap-1.5 font-semibold text-amber-300">
                        <AlertCircle className="h-4 w-4" />
                        <span>GNN-Detected Latent Knowledge Gaps ({report.latentGaps.length})</span>
                    </div>

                    {report.latentGaps.length === 0 ? (
                        <p className="text-slate-400">
                            No high-severity neighborhood mastery gaps detected across active concept clusters.
                        </p>
                    ) : (
                        <div className="space-y-2">
                            {report.latentGaps.map((gap) => (
                                <div
                                    key={gap.conceptId}
                                    className="rounded-lg border border-amber-500/30 bg-slate-950/90 p-3"
                                >
                                    <div className="flex items-center justify-between font-semibold">
                                        <span className="text-slate-100">{gap.conceptName}</span>
                                        <span className="rounded bg-amber-500/20 px-2 py-0.5 font-mono text-[10px] text-amber-300">
                                            Gap Severity: {gap.gapSeverity}%
                                        </span>
                                    </div>
                                    <p className="mt-1 text-[11px] text-slate-300">{gap.rationale}</p>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            {/* Bottom Grid: Hyper-Compatible Mentor Pairing & Empirical Enterprise Job Matching */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {/* Mentor-Mentee Pairing */}
                <div className="space-y-2.5 rounded-xl border border-slate-800 bg-slate-900/60 p-4 text-xs">
                    <div className="flex items-center gap-1.5 font-semibold text-fuchsia-300">
                        <Users className="h-4 w-4" />
                        <span>Hyper-Compatible Complementary Mentor Pairings</span>
                    </div>

                    <div className="space-y-2.5">
                        {report.mentorPairings.map((mentor) => (
                            <div
                                key={mentor.mentorId}
                                className="rounded-lg border border-slate-800 bg-slate-950/90 p-3"
                            >
                                <div className="flex items-center justify-between">
                                    <div>
                                        <span className="font-semibold text-slate-100">{mentor.mentorName}</span>{' '}
                                        <span className="font-mono text-[11px] text-slate-400">
                                            (@{mentor.mentorHandle})
                                        </span>
                                    </div>
                                    <span className="rounded bg-fuchsia-500/20 px-2 py-0.5 font-mono text-[11px] font-semibold text-fuchsia-300">
                                        {mentor.compatibilityScore}% Synergy
                                    </span>
                                </div>

                                {mentor.complementaryStrengths.length > 0 && (
                                    <div className="mt-2 space-y-1 text-[11px] text-slate-300">
                                        {mentor.complementaryStrengths.map((s) => (
                                            <div key={s.conceptName} className="flex items-center justify-between">
                                                <span className="flex items-center gap-1">
                                                    <GitBranch className="h-3 w-3 text-cyan-400" /> {s.conceptName}
                                                </span>
                                                <span className="font-mono text-emerald-400">
                                                    +{s.upliftDelta}% uplift ({s.menteeMastery}% → {s.mentorMastery}%)
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                </div>

                {/* Empirical Enterprise Job Requisitions */}
                <div className="space-y-2.5 rounded-xl border border-slate-800 bg-slate-900/60 p-4 text-xs">
                    <div className="flex items-center gap-1.5 font-semibold text-emerald-300">
                        <Briefcase className="h-4 w-4" />
                        <span>Empirical Enterprise Job Requisition Matches</span>
                    </div>

                    <div className="space-y-2.5">
                        {report.jobMatches.map((job) => (
                            <div
                                key={job.requisitionId}
                                className="rounded-lg border border-slate-800 bg-slate-950/90 p-3"
                            >
                                <div className="flex items-center justify-between gap-2">
                                    <div>
                                        <div className="font-semibold text-slate-100">{job.roleTitle}</div>
                                        <div className="text-[11px] text-slate-400">{job.companyName}</div>
                                    </div>
                                    <span className="rounded bg-emerald-500/20 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-300">
                                        {job.matchScore}% Empirical Fit
                                    </span>
                                </div>

                                <div className="mt-2 flex flex-wrap gap-1.5 text-[10px]">
                                    {job.empiricalCriteriaMet.map((crit) => (
                                        <span
                                            key={crit}
                                            className="rounded border border-emerald-500/30 bg-emerald-950/30 px-2 py-0.5 text-emerald-200"
                                        >
                                            ✓ {crit}
                                        </span>
                                    ))}
                                    {job.empiricalGaps.map((gap) => (
                                        <span
                                            key={gap}
                                            className="rounded border border-slate-700 bg-slate-900 px-2 py-0.5 text-slate-400"
                                        >
                                            △ {gap}
                                        </span>
                                    ))}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
}