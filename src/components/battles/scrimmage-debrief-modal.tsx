'use client';

import * as React from 'react';
import {
  Trophy,
  Zap,
  Clock,
  Code2,
  Bug,
  Brain,
  ArrowRight,
  Sparkles,
  ChevronRight,
  TrendingUp,
  Target,
  RefreshCw,
  X,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';
import type { ScrimmageDebriefReport } from '@/lib/battles/ai-ghost-scrimmage';

export interface ScrimmageDebriefModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  debriefReport: ScrimmageDebriefReport | null;
  onRematch?: () => void;
  onPracticeDrill?: (drillTitle: string) => void;
  className?: string;
}

export function ScrimmageDebriefModal({
  open,
  onOpenChange,
  debriefReport,
  onRematch,
  onPracticeDrill,
  className,
}: ScrimmageDebriefModalProps) {
  if (!debriefReport) return null;

  const {
    matchOutcome,
    playerElo,
    ghostElo,
    estimatedEloDelta,
    summaryVerdict,
    comparativeMetrics,
    coachingRecommendations,
    bracketReadinessScore,
  } = debriefReport;

  const isVictory = matchOutcome === 'VICTORY';
  const isDraw = matchOutcome === 'DRAW';

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        data-slot="scrimmage-debrief-modal"
        role="dialog"
        aria-modal="true"
        showCloseButton={false}
        className={cn(
          'w-full max-w-[calc(100%-2rem)] sm:max-w-2xl md:max-w-3xl lg:max-w-4xl',
          'max-h-[90vh] overflow-y-auto rounded-2xl sm:rounded-3xl p-5 sm:p-6 md:p-8',
          'bg-slate-950 text-slate-100 border border-slate-800 shadow-2xl',
          className,
        )}
      >
        {/* Header Section */}
        <DialogHeader className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="flex h-2.5 w-2.5 rounded-full bg-indigo-500 animate-pulse" />
              <span className="text-xs font-mono font-medium tracking-wider uppercase text-indigo-400">
                AI Ghost Scrimmage Debrief
              </span>
            </div>
            <button
              onClick={() => onOpenChange(false)}
              aria-label="Close dialog"
              className="rounded-lg p-1.5 text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Outcome Hero Banner */}
          <div
            className={cn(
              'relative overflow-hidden rounded-xl p-4 sm:p-6 border',
              isVictory
                ? 'bg-gradient-to-r from-emerald-950/60 via-slate-900 to-emerald-950/30 border-emerald-500/30 text-emerald-300'
                : isDraw
                  ? 'bg-gradient-to-r from-amber-950/60 via-slate-900 to-amber-950/30 border-amber-500/30 text-amber-300'
                  : 'bg-gradient-to-r from-rose-950/60 via-slate-900 to-rose-950/30 border-rose-500/30 text-rose-300',
            )}
          >
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2.5">
                  <Trophy className="w-6 h-6 shrink-0" />
                  <DialogTitle className="text-xl sm:text-2xl font-bold tracking-tight text-white">
                    {isVictory ? 'Scrimmage Victory!' : isDraw ? 'Match Draw!' : 'Scrimmage Defeat'}
                  </DialogTitle>
                </div>
                <DialogDescription className="text-sm text-slate-300 leading-relaxed max-w-xl">
                  {summaryVerdict}
                </DialogDescription>
              </div>

              {/* Projected ELO Delta Badge */}
              <div className="flex flex-col items-end shrink-0 bg-slate-900/80 px-4 py-2.5 rounded-xl border border-slate-800">
                <span className="text-[11px] font-mono text-slate-400 uppercase tracking-wider">
                  Projected ELO
                </span>
                <span
                  className={cn(
                    'text-lg font-bold font-mono',
                    estimatedEloDelta >= 0 ? 'text-emerald-400' : 'text-rose-400',
                  )}
                >
                  {estimatedEloDelta >= 0 ? `+${estimatedEloDelta}` : estimatedEloDelta} pts
                </span>
                <span className="text-[10px] text-slate-500 font-mono">
                  {playerElo} → {playerElo + estimatedEloDelta}
                </span>
              </div>
            </div>
          </div>
        </DialogHeader>

        {/* Head-to-Head Comparative Telemetry Grid */}
        <div className="mt-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold tracking-wide uppercase text-slate-400">
              Comparative Telemetry (You vs Ghost)
            </h3>
            <span className="text-xs text-indigo-400 font-mono">
              Ghost ELO: {ghostElo}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {/* Planning Phase Latency */}
            <div className="p-3.5 rounded-xl bg-slate-900/60 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span className="flex items-center gap-1.5 font-medium">
                  <Clock className="w-3.5 h-3.5 text-indigo-400" />
                  Planning Phase
                </span>
              </div>
              <div className="flex items-baseline justify-between font-mono">
                <div>
                  <span className="text-lg font-bold text-white">
                    {Math.round(comparativeMetrics.planningPhase.playerPlanningMs / 1000)}s
                  </span>
                  <span className="text-[11px] text-slate-500 ml-1">You</span>
                </div>
                <div>
                  <span className="text-sm font-semibold text-slate-400">
                    {Math.round(comparativeMetrics.planningPhase.ghostPlanningMs / 1000)}s
                  </span>
                  <span className="text-[11px] text-slate-500 ml-1">Ghost</span>
                </div>
              </div>
              <p className="text-[11px] text-slate-400 leading-normal line-clamp-2">
                {comparativeMetrics.planningPhase.verdict}
              </p>
            </div>

            {/* Typing Velocity (WPM) */}
            <div className="p-3.5 rounded-xl bg-slate-900/60 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span className="flex items-center gap-1.5 font-medium">
                  <Zap className="w-3.5 h-3.5 text-amber-400" />
                  Typing Velocity
                </span>
              </div>
              <div className="flex items-baseline justify-between font-mono">
                <div>
                  <span className="text-lg font-bold text-white">
                    {comparativeMetrics.typingVelocity.playerWpm}
                  </span>
                  <span className="text-[11px] text-slate-500 ml-1">WPM</span>
                </div>
                <div>
                  <span className="text-sm font-semibold text-slate-400">
                    {comparativeMetrics.typingVelocity.ghostWpm}
                  </span>
                  <span className="text-[11px] text-slate-500 ml-1">WPM</span>
                </div>
              </div>
              <p className="text-[11px] text-slate-400 leading-normal line-clamp-2">
                {comparativeMetrics.typingVelocity.verdict}
              </p>
            </div>

            {/* Error Recovery & Backspaces */}
            <div className="p-3.5 rounded-xl bg-slate-900/60 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span className="flex items-center gap-1.5 font-medium">
                  <Bug className="w-3.5 h-3.5 text-rose-400" />
                  Typo Backspaces
                </span>
              </div>
              <div className="flex items-baseline justify-between font-mono">
                <div>
                  <span className="text-lg font-bold text-white">
                    {comparativeMetrics.errorRecovery.playerBackspaces}
                  </span>
                  <span className="text-[11px] text-slate-500 ml-1">
                    ({comparativeMetrics.errorRecovery.backspaceRatio}%)
                  </span>
                </div>
                <div>
                  <span className="text-sm font-semibold text-slate-400">
                    {comparativeMetrics.errorRecovery.ghostBackspaces}
                  </span>
                  <span className="text-[11px] text-slate-500 ml-1">Ghost</span>
                </div>
              </div>
              <p className="text-[11px] text-slate-400 leading-normal line-clamp-2">
                {comparativeMetrics.errorRecovery.verdict}
              </p>
            </div>

            {/* Algorithmic Complexity Comparison */}
            <div className="p-3.5 rounded-xl bg-slate-900/60 border border-slate-800 space-y-2 sm:col-span-2 lg:col-span-3">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span className="flex items-center gap-1.5 font-medium">
                  <Code2 className="w-3.5 h-3.5 text-cyan-400" />
                  Algorithmic Complexity & Optimality
                </span>
                <span className="font-mono text-cyan-400">
                  Optimality: {comparativeMetrics.algorithmicComplexity.optimalityScore}/100
                </span>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs font-mono">
                <div className="flex items-center gap-2">
                  <span className="text-slate-400">Your Complexity:</span>
                  <Badge variant="outline" className="border-cyan-500/40 text-cyan-300">
                    {comparativeMetrics.algorithmicComplexity.playerEstimatedComplexity}
                  </Badge>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-slate-400">Ghost Target:</span>
                  <Badge variant="outline" className="border-slate-700 text-slate-300">
                    {comparativeMetrics.algorithmicComplexity.ghostComplexity}
                  </Badge>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ELO Bracket Readiness Bar */}
        <div className="mt-5 p-4 rounded-xl bg-slate-900/40 border border-slate-800 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 font-medium text-slate-300">
              <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
              Next ELO Bracket Readiness
            </span>
            <span className="font-mono font-bold text-emerald-400">
              {bracketReadinessScore}%
            </span>
          </div>
          <Progress value={bracketReadinessScore} className="h-2 bg-slate-800" />
        </div>

        {/* Actionable Coaching Recommendations */}
        <div className="mt-6 space-y-3">
          <div className="flex items-center gap-2">
            <Brain className="w-4 h-4 text-indigo-400" />
            <h3 className="text-sm font-semibold tracking-wide uppercase text-slate-400">
              Personalized Coaching Recommendations
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {coachingRecommendations.map((rec) => (
              <div
                key={`${rec.category}-${rec.title}`}
                className="p-4 rounded-xl bg-slate-900/80 border border-slate-800/80 hover:border-slate-700 transition space-y-2.5 flex flex-col justify-between"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-200">
                      {rec.title}
                    </span>
                    <Badge variant="secondary" className="text-[10px] font-mono uppercase">
                      {rec.category}
                    </Badge>
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    {rec.description}
                  </p>
                </div>

                <div className="pt-2 border-t border-slate-800/60 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1 text-[11px] text-indigo-300">
                    <Target className="w-3 h-3 shrink-0" />
                    <span className="truncate">{rec.actionableDrill}</span>
                  </div>
                  {onPracticeDrill && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => onPracticeDrill(rec.actionableDrill)}
                      className="h-6 px-2 text-[10px] text-indigo-400 hover:text-indigo-200 shrink-0"
                    >
                      <span>Drill</span>
                      <ChevronRight className="w-3 h-3 ml-0.5" />
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Modal Footer */}
        <DialogFooter className="mt-6 pt-4 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="w-full sm:w-auto border-slate-700 text-slate-300 hover:bg-slate-800"
          >
            Close Debrief
          </Button>

          {onRematch && (
            <Button
              onClick={onRematch}
              className="w-full sm:w-auto bg-indigo-600 hover:bg-indigo-500 text-white font-medium"
            >
              <RefreshCw className="w-4 h-4 mr-2" />
              <span>Rematch AI Ghost</span>
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
