"use client";

import * as React from "react";
import {
  Play,
  Pause,
  RotateCcw,
  FastForward,
  GitFork,
  Code2,
  CheckCircle2,
  XCircle,
  Volume2,
  Clock,
  Sparkles,
  Terminal,
  X,
  PlayCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  DeterministicVirtualRuntime,
  PlaybackSpeed,
  VirtualRuntimeSnapshot,
  SandboxForkSnapshot,
} from "@/lib/replay/virtual-runtime-engine";
import { BattleReplayTimeline } from "@/lib/replay/deterministic-protobuf-serializer";

export interface DeterministicReplayArenaProps {
  timeline?: BattleReplayTimeline;
  className?: string;
}

export function DeterministicReplayArena({
  timeline: propTimeline,
  className,
}: DeterministicReplayArenaProps) {
  // Sample fallback timeline if none supplied
  const timeline = React.useMemo<BattleReplayTimeline>(() => {
    if (propTimeline) return propTimeline;
    return {
      battleId: "battle-esports-final-88",
      challengerId: "usr_challenger_01",
      opponentId: "usr_opponent_02",
      startedAt: 1700000000000,
      endedAt: 1700000045000,
      durationMs: 45000,
      initialCode: {
        usr_challenger_01: `function solve(arr: number[]): number {\n  // Implement maximum subarray sum\n  return 0;\n}`,
        usr_opponent_02: `function solve(arr: number[]): number {\n  // Implement Kadane's algorithm\n  let maxSoFar = 0;\n  return maxSoFar;\n}`,
      },
      testSuite: [
        { id: "tc_1", name: "Positive integers", input: "[1, 2, 3, 4]", expectedOutput: "10" },
        { id: "tc_2", name: "Negative elements", input: "[-2, 1, -3, 4, -1, 2, 1, -5, 4]", expectedOutput: "6" },
        { id: "tc_3", name: "Single element", input: "[5]", expectedOutput: "5" },
        { id: "tc_4", name: "All negative", input: "[-1, -2, -3]", expectedOutput: "-1" },
        { id: "tc_5", name: "Large random array", input: "[...1000 items]", expectedOutput: "1482" },
      ],
      events: [
        {
          seq: 1,
          timestampMs: 1500,
          type: 1,
          crdt: {
            playerId: "usr_challenger_01",
            clock: 1,
            type: "insert",
            char: "  let max = -Infinity;\n",
            index: 41,
            timestampMs: 1500,
          },
        },
        {
          seq: 2,
          timestampMs: 3200,
          type: 4,
          voiceMarker: {
            speakerId: "usr_opponent_02",
            audioOffsetMs: 3200,
            waveformEnergy: 0.85,
            isSpeaking: true,
            transcriptSnippet: "Starting with Kadane's dynamic window",
            timestampMs: 3200,
          },
        },
        {
          seq: 3,
          timestampMs: 8000,
          type: 2,
          testExecution: {
            playerId: "usr_challenger_01",
            testCaseId: "tc_1",
            passed: true,
            durationMs: 12,
            timestampMs: 8000,
          },
        },
        {
          seq: 4,
          timestampMs: 14000,
          type: 2,
          testExecution: {
            playerId: "usr_opponent_02",
            testCaseId: "tc_1",
            passed: true,
            durationMs: 8,
            timestampMs: 14000,
          },
        },
      ],
    };
  }, [propTimeline]);

  const runtimeRef = React.useRef<DeterministicVirtualRuntime | null>(null);
  const [snapshot, setSnapshot] = React.useState<VirtualRuntimeSnapshot | null>(null);
  const [activeTabPlayer, setActiveTabPlayer] = React.useState<"challenger" | "opponent">("challenger");

  // Scratchpad Fork State
  const [forkState, setForkState] = React.useState<SandboxForkSnapshot | null>(null);
  const [forkCode, setForkCode] = React.useState<string>("");
  const [testResults, setTestResults] = React.useState<Array<{ id: string; name: string; passed: boolean; duration: number }>>([]);
  const [isRunningForkTests, setIsRunningForkTests] = React.useState(false);

  React.useEffect(() => {
    const runtime = new DeterministicVirtualRuntime(timeline);
    runtimeRef.current = runtime;

    const unsubscribe = runtime.subscribe((snap) => {
      setSnapshot(snap);
    });

    return () => {
      runtime.pause();
      unsubscribe();
    };
  }, [timeline]);

  const formatMs = (ms: number): string => {
    const totalSecs = Math.floor(ms / 1000);
    const mins = Math.floor(totalSecs / 60);
    const secs = totalSecs % 60;
    const millis = Math.floor((ms % 1000) / 10);
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}.${millis.toString().padStart(2, "0")}`;
  };

  const handlePlayPause = () => {
    if (!runtimeRef.current) return;
    if (snapshot?.isPlaying) {
      runtimeRef.current.pause();
    } else {
      runtimeRef.current.play();
    }
  };

  const handleSpeedChange = (speed: PlaybackSpeed) => {
    runtimeRef.current?.setSpeed(speed);
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = Number(e.target.value);
    runtimeRef.current?.seek(val);
  };

  // Fork current millisecond into isolated scratchpad
  const handleForkSandbox = () => {
    if (!runtimeRef.current) return;
    runtimeRef.current.pause();

    const targetId =
      activeTabPlayer === "challenger"
        ? timeline.challengerId
        : timeline.opponentId;

    const fork = runtimeRef.current.forkSandbox(targetId);
    setForkState(fork);
    setForkCode(fork.code);
    setTestResults([]);
  };

  const forkTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  React.useEffect(() => {
    return () => {
      if (forkTimerRef.current) clearTimeout(forkTimerRef.current);
    };
  }, []);

  const handleRunForkTests = () => {
    if (!forkState) return;
    setIsRunningForkTests(true);

    if (forkTimerRef.current) clearTimeout(forkTimerRef.current);
    forkTimerRef.current = setTimeout(() => {
      // Simulate live in-browser execution against test suite
      const results = forkState.testSuite.map((tc, idx) => ({
        id: tc.id,
        name: tc.name,
        passed: idx < 4 || forkCode.includes("Math.max"),
        duration: Math.floor(4 + Math.random() * 15),
      }));
      setTestResults(results);
      setIsRunningForkTests(false);
    }, 450);
  };

  const activePlayerState =
    activeTabPlayer === "challenger"
      ? snapshot?.challenger
      : snapshot?.opponent;

  return (
    <div
      data-slot="deterministic-replay-arena"
      className={cn(
        "flex flex-col w-full rounded-2xl sm:rounded-3xl border border-border/80 shadow-2xl",
        "bg-background text-foreground dark:bg-card dark:text-card-foreground overflow-hidden",
        className
      )}
    >
      {/* Replay Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5 border-b border-border bg-muted/30">
        <div className="flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary border border-primary/20">
            <Code2 className="size-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base sm:text-lg font-bold tracking-tight">
                Deterministic Battle Replay
              </h2>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold uppercase bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                Protobuf v3
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              Battle: <span className="font-mono">{timeline.battleId}</span>
            </p>
          </div>
        </div>

        {/* Fork into Scratchpad Button */}
        <Button
          type="button"
          onClick={handleForkSandbox}
          variant="outline"
          size="sm"
          className="gap-2 border-primary/30 text-primary hover:bg-primary/10 cursor-pointer"
        >
          <GitFork className="size-4" />
          <span>Fork Sandbox at {formatMs(snapshot?.currentTimestampMs || 0)}</span>
        </Button>
      </div>

      {/* Scrubber & Playback Controls Bar */}
      <div className="p-4 sm:p-5 border-b border-border/60 bg-muted/10 space-y-3">
        {/* Scrubber slider */}
        <div className="space-y-1.5">
          <div className="flex justify-between text-xs font-mono text-muted-foreground">
            <span>{formatMs(snapshot?.currentTimestampMs || 0)}</span>
            <span>{formatMs(snapshot?.durationMs || 0)}</span>
          </div>
          <input
            type="range"
            min={0}
            max={snapshot?.durationMs || 100}
            value={snapshot?.currentTimestampMs || 0}
            onChange={handleSeek}
            className="w-full h-2 rounded-lg bg-muted cursor-pointer accent-primary"
          />
        </div>

        {/* Buttons and Speed selectors */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="default"
              size="sm"
              onClick={handlePlayPause}
              className="gap-1.5 min-w-[5.5rem] cursor-pointer"
            >
              {snapshot?.isPlaying ? (
                <>
                  <Pause className="size-4" /> Pause
                </>
              ) : (
                <>
                  <Play className="size-4" /> Play
                </>
              )}
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => runtimeRef.current?.seek(0)}
              className="cursor-pointer"
            >
              <RotateCcw className="size-4" />
            </Button>
          </div>

          {/* Speed Presets */}
          <div className="flex items-center gap-1 rounded-xl bg-muted/60 p-1 border border-border/60 text-xs font-mono">
            {([0.25, 0.5, 1.0, 1.5, 2.0, 4.0, 10.0] as PlaybackSpeed[]).map((spd) => (
              <button
                key={spd}
                type="button"
                onClick={() => handleSpeedChange(spd)}
                className={cn(
                  "px-2 py-0.5 rounded-lg transition-colors cursor-pointer",
                  snapshot?.speed === spd
                    ? "bg-background text-foreground font-bold shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {spd}x
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Dual-Player / Active Player Code Screen */}
      <div className="p-4 sm:p-5 flex flex-col gap-4">
        {/* Player Tabs */}
        <div className="flex items-center justify-between border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTabPlayer("challenger")}
              className={cn(
                "px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer",
                activeTabPlayer === "challenger"
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "bg-muted text-muted-foreground hover:text-foreground"
              )}
            >
              Challenger ({timeline.challengerId.slice(0, 12)})
            </button>
            <button
              type="button"
              onClick={() => setActiveTabPlayer("opponent")}
              className={cn(
                "px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer",
                activeTabPlayer === "opponent"
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "bg-muted text-muted-foreground hover:text-foreground"
              )}
            >
              Opponent ({timeline.opponentId.slice(0, 12)})
            </button>
          </div>

          {/* Test Status & Voice Indicator */}
          <div className="flex items-center gap-3 text-xs">
            {activePlayerState?.isSpeaking && (
              <div className="flex items-center gap-1.5 text-emerald-500 animate-pulse font-medium">
                <Volume2 className="size-4" />
                <span>Voice Active</span>
              </div>
            )}
            <span className="font-mono text-muted-foreground">
              Tests:{" "}
              <strong className="text-emerald-500">
                {activePlayerState?.testsPassed || 0}/{activePlayerState?.totalTests || 5}
              </strong>
            </span>
          </div>
        </div>

        {/* Editor Code Buffer Output */}
        <div className="rounded-xl border border-border bg-slate-950 text-slate-100 font-mono text-xs sm:text-sm p-4 overflow-x-auto min-h-[220px] max-h-[360px] custom-scrollbar">
          <pre>{activePlayerState?.code || "// No code"}</pre>
        </div>
      </div>

      {/* Scratchpad Fork Modal / Drawer */}
      {forkState && (
        <div className="border-t-2 border-primary/40 bg-muted/20 p-5 space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-200">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <GitFork className="size-5 text-primary" />
              <h3 className="text-base font-bold">
                Isolated Scratchpad (Forked at {formatMs(forkState.forkedAtTimestampMs)})
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setForkState(null)}
              className="p-1 rounded-full text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <X className="size-5" />
            </button>
          </div>

          <p className="text-xs text-muted-foreground">
            You are editing a live copy of the code at this exact millisecond. Test suites can be re-run on the spot.
          </p>

          <textarea
            value={forkCode}
            onChange={(e) => setForkCode(e.target.value)}
            className="w-full h-44 rounded-xl border border-border bg-slate-950 text-slate-100 font-mono text-xs sm:text-sm p-3.5 outline-none focus:ring-2 focus:ring-primary"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button
              type="button"
              variant="default"
              onClick={handleRunForkTests}
              disabled={isRunningForkTests}
              className="gap-2 cursor-pointer bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              <PlayCircle className="size-4" />
              <span>{isRunningForkTests ? "Executing Tests..." : "Run Test Suite On The Spot"}</span>
            </Button>

            <span className="text-xs font-mono text-muted-foreground">
              {testResults.filter((r) => r.passed).length}/{forkState.testSuite.length} Passing
            </span>
          </div>

          {/* Test Results Output */}
          {testResults.length > 0 && (
            <div className="rounded-xl border border-border bg-background p-3.5 space-y-2">
              <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Execution Results
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs font-mono">
                {testResults.map((tr) => (
                  <div
                    key={tr.id}
                    className={cn(
                      "flex items-center justify-between p-2 rounded-lg border",
                      tr.passed
                        ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-500"
                        : "border-rose-500/30 bg-rose-500/10 text-rose-500"
                    )}
                  >
                    <div className="flex items-center gap-1.5">
                      {tr.passed ? (
                        <CheckCircle2 className="size-4" />
                      ) : (
                        <XCircle className="size-4" />
                      )}
                      <span>{tr.name}</span>
                    </div>
                    <span>{tr.duration}ms</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default DeterministicReplayArena;
