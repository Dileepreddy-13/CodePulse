import type {
    ConceptCategory,
    DeveloperTelemetryPayload,
    EnterpriseJobRequisition,
} from '@/types/skillGraph';

export interface StoredConceptNode {
    conceptId: string;
    conceptName: string;
    category: ConceptCategory;
}

export interface MasteryEdge {
    developerId: string;
    conceptId: string;
    masteryWeight: number; // Composite empirical mastery 0.0 -> 1.0
    battleWinRate: number;
    battlesPlayed: number;
    avgSolveTimeSec: number;
}

export interface ConceptAffinityEdge {
    sourceConceptId: string;
    targetConceptId: string;
    affinityWeight: number;
}

export interface PropertyGraphSnapshot {
    backend: 'neo4j' | 'in_memory_fallback';
    developers: DeveloperTelemetryPayload[];
    concepts: StoredConceptNode[];
    masteryEdges: MasteryEdge[];
    conceptAffinityEdges: ConceptAffinityEdge[];
    requisitions: EnterpriseJobRequisition[];
}

// Seeded concept ontology & default telemetry store for immediate GNN inference
const memoryDevelopers = new Map<string, DeveloperTelemetryPayload>();
const memoryConcepts = new Map<string, StoredConceptNode>([
    ['dijkstra_graphs', { conceptId: 'dijkstra_graphs', conceptName: 'Shortest Path & Flow Graphs', category: 'graphs_trees' }],
    ['segment_trees', { conceptId: 'segment_trees', conceptName: 'Segment Trees & Fenwick BIT', category: 'graphs_trees' }],
    ['dp_state_compression', { conceptId: 'dp_state_compression', conceptName: 'Bitmask & Tree DP', category: 'dynamic_programming' }],
    ['lockfree_concurrency', { conceptId: 'lockfree_concurrency', conceptName: 'Lock-Free Ring Buffers & Atomics', category: 'concurrency_distributed' }],
    ['raft_consensus', { conceptId: 'raft_consensus', conceptName: 'Raft Consensus & Replication', category: 'concurrency_distributed' }],
    ['wasm_linear_memory', { conceptId: 'wasm_linear_memory', conceptName: 'Zero-Copy Linear Memory & SIMD', category: 'systems_memory' }],
    ['ast_static_analysis', { conceptId: 'ast_static_analysis', conceptName: 'AST/CST Compilers & Symbolic Exec', category: 'api_architecture' }],
    ['homomorphic_crypto', { conceptId: 'homomorphic_crypto', conceptName: 'Homomorphic Rings & Zero-Knowledge Proofs', category: 'security_cryptography' }],
]);

const CONCEPT_AFFINITY_EDGES: ConceptAffinityEdge[] = [
    { sourceConceptId: 'dijkstra_graphs', targetConceptId: 'segment_trees', affinityWeight: 0.78 },
    { sourceConceptId: 'segment_trees', targetConceptId: 'dp_state_compression', affinityWeight: 0.72 },
    { sourceConceptId: 'lockfree_concurrency', targetConceptId: 'raft_consensus', affinityWeight: 0.85 },
    { sourceConceptId: 'lockfree_concurrency', targetConceptId: 'wasm_linear_memory', affinityWeight: 0.74 },
    { sourceConceptId: 'ast_static_analysis', targetConceptId: 'wasm_linear_memory', affinityWeight: 0.69 },
    { sourceConceptId: 'ast_static_analysis', targetConceptId: 'homomorphic_crypto', affinityWeight: 0.66 },
];

const DEFAULT_REQUISITIONS: EnterpriseJobRequisition[] = [
    {
        requisitionId: 'req_staff_distributed_01',
        companyName: 'VortexCloud Systems',
        roleTitle: 'Staff Distributed Systems & Consensus Engineer',
        requiredConcepts: [
            { conceptId: 'raft_consensus', weight: 0.45, minWinRate: 0.75 },
            { conceptId: 'lockfree_concurrency', weight: 0.35, minWinRate: 0.72 },
            { conceptId: 'dijkstra_graphs', weight: 0.2, minWinRate: 0.65 },
        ],
        minPrThoroughness: 0.78,
        minDebuggingVelocity: 0.75,
    },
    {
        requisitionId: 'req_compiler_security_02',
        companyName: 'Aegis Runtime Labs',
        roleTitle: 'Senior Compiler & Runtime Security Engineer',
        requiredConcepts: [
            { conceptId: 'ast_static_analysis', weight: 0.45, minWinRate: 0.74 },
            { conceptId: 'wasm_linear_memory', weight: 0.3, minWinRate: 0.68 },
            { conceptId: 'homomorphic_crypto', weight: 0.25, minWinRate: 0.62 },
        ],
        minPrThoroughness: 0.8,
        minDebuggingVelocity: 0.72,
    },
    {
        requisitionId: 'req_algo_core_03',
        companyName: 'QuantPulse Trading',
        roleTitle: 'Low-Latency Core Algorithms Engineer',
        requiredConcepts: [
            { conceptId: 'segment_trees', weight: 0.4, minWinRate: 0.78 },
            { conceptId: 'dp_state_compression', weight: 0.35, minWinRate: 0.75 },
            { conceptId: 'wasm_linear_memory', weight: 0.25, minWinRate: 0.7 },
        ],
        minPrThoroughness: 0.7,
        minDebuggingVelocity: 0.82,
    },
];

function seedInitialCohortIfEmpty(): void {
    if (memoryDevelopers.size > 0) return;

    const seedCohort: DeveloperTelemetryPayload[] = [
        {
            developerId: 'dev_abhi_01',
            handle: 'code-with-abhi',
            fullName: 'Abhi Sharma',
            roleTitle: 'Full-Stack & Systems Builder',
            prReviewThoroughness: 0.88,
            commitCadencePerWeek: 34,
            debuggingVelocityScore: 0.86,
            conceptTelemetry: [
                { conceptId: 'dijkstra_graphs', conceptName: 'Shortest Path & Flow Graphs', category: 'graphs_trees', battleWinRate: 0.89, battlesPlayed: 28, avgSolveTimeSec: 410 },
                { conceptId: 'segment_trees', conceptName: 'Segment Trees & Fenwick BIT', category: 'graphs_trees', battleWinRate: 0.82, battlesPlayed: 19, avgSolveTimeSec: 520 },
                { conceptId: 'ast_static_analysis', conceptName: 'AST/CST Compilers & Symbolic Exec', category: 'api_architecture', battleWinRate: 0.91, battlesPlayed: 22, avgSolveTimeSec: 390 },
                { conceptId: 'wasm_linear_memory', conceptName: 'Zero-Copy Linear Memory & SIMD', category: 'systems_memory', battleWinRate: 0.79, battlesPlayed: 14, avgSolveTimeSec: 610 },
                { conceptId: 'lockfree_concurrency', conceptName: 'Lock-Free Ring Buffers & Atomics', category: 'concurrency_distributed', battleWinRate: 0.44, battlesPlayed: 9, avgSolveTimeSec: 940 },
            ],
        },
        {
            developerId: 'dev_meera_02',
            handle: 'meera_kernel',
            fullName: 'Meera Kulkarni',
            roleTitle: 'Distributed Runtime Architect',
            prReviewThoroughness: 0.92,
            commitCadencePerWeek: 26,
            debuggingVelocityScore: 0.91,
            conceptTelemetry: [
                { conceptId: 'lockfree_concurrency', conceptName: 'Lock-Free Ring Buffers & Atomics', category: 'concurrency_distributed', battleWinRate: 0.94, battlesPlayed: 31, avgSolveTimeSec: 360 },
                { conceptId: 'raft_consensus', conceptName: 'Raft Consensus & Replication', category: 'concurrency_distributed', battleWinRate: 0.9, battlesPlayed: 24, avgSolveTimeSec: 480 },
                { conceptId: 'wasm_linear_memory', conceptName: 'Zero-Copy Linear Memory & SIMD', category: 'systems_memory', battleWinRate: 0.86, battlesPlayed: 18, avgSolveTimeSec: 440 },
                { conceptId: 'dijkstra_graphs', conceptName: 'Shortest Path & Flow Graphs', category: 'graphs_trees', battleWinRate: 0.68, battlesPlayed: 12, avgSolveTimeSec: 690 },
            ],
        },
        {
            developerId: 'dev_rohan_03',
            handle: 'rohan_dp',
            fullName: 'Rohan Deshmukh',
            roleTitle: 'Algorithmic Optimization Lead',
            prReviewThoroughness: 0.81,
            commitCadencePerWeek: 41,
            debuggingVelocityScore: 0.84,
            conceptTelemetry: [
                { conceptId: 'dp_state_compression', conceptName: 'Bitmask & Tree DP', category: 'dynamic_programming', battleWinRate: 0.93, battlesPlayed: 37, avgSolveTimeSec: 340 },
                { conceptId: 'segment_trees', conceptName: 'Segment Trees & Fenwick BIT', category: 'graphs_trees', battleWinRate: 0.91, battlesPlayed: 29, avgSolveTimeSec: 380 },
                { conceptId: 'homomorphic_crypto', conceptName: 'Homomorphic Rings & Zero-Knowledge Proofs', category: 'security_cryptography', battleWinRate: 0.84, battlesPlayed: 15, avgSolveTimeSec: 530 },
                { conceptId: 'ast_static_analysis', conceptName: 'AST/CST Compilers & Symbolic Exec', category: 'api_architecture', battleWinRate: 0.52, battlesPlayed: 8, avgSolveTimeSec: 880 },
            ],
        },
    ];

    for (const dev of seedCohort) {
        memoryDevelopers.set(dev.developerId, dev);
    }
}

/**
 * Execute transactional Cypher statements against Neo4j HTTP Query API v2 / legacy
 * transactional endpoint when `NEO4J_URI` is configured.
 */
async function executeNeo4jCypher(
    statements: Array<{ statement: string; parameters?: Record<string, unknown> }>
): Promise<boolean> {
    const uri = process.env.NEO4J_URI;
    const user = process.env.NEO4J_USER || 'neo4j';
    const password = process.env.NEO4J_PASSWORD;

    if (!uri || !password) return false;

    try {
        const httpBase = uri
            .replace(/^neo4j\+s:\/\//, 'https://')
            .replace(/^bolt\+s:\/\//, 'https://')
            .replace(/^neo4j:\/\//, 'http://')
            .replace(/^bolt:\/\//, 'http://');

        const endpoint = `${httpBase.replace(/\/$/, '')}/db/neo4j/tx/commit`;
        const authToken = Buffer.from(`${user}:${password}`).toString('base64');

        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 10_000);
        try {
            const response = await fetch(endpoint, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Basic ${authToken}`,
                },
                body: JSON.stringify({ statements }),
                signal: controller.signal,
            });

            return response.ok;
        } finally {
            clearTimeout(timer);
        }
    } catch {
        return false;
    }
}

/**
 * Compute empirical mastery edge weight from win rate, sample confidence, and solve speed.
 */
export function computeEmpiricalMasteryWeight(
    winRate: number,
    battlesPlayed: number,
    avgSolveTimeSec: number
): number {
    const confidenceFactor = Math.min(1, 0.55 + Math.log10(Math.max(1, battlesPlayed)) * 0.32);
    const speedBonus = avgSolveTimeSec <= 420 ? 1.06 : avgSolveTimeSec >= 900 ? 0.9 : 1.0;
    return Number(Math.min(1, Math.max(0.05, winRate * confidenceFactor * speedBonus)).toFixed(4));
}

/**
 * Ingest developer battle win rates, PR review thoroughness, commit cadence,
 * and debugging velocity into the persistent Neo4j property graph.
 */
export async function ingestDeveloperTelemetry(
    payload: DeveloperTelemetryPayload
): Promise<{ persistedToNeo4j: boolean; edgesUpserted: number }> {
    seedInitialCohortIfEmpty();

    // 1. Update local property graph mirror
    memoryDevelopers.set(payload.developerId, payload);
    for (const c of payload.conceptTelemetry) {
        memoryConcepts.set(c.conceptId, {
            conceptId: c.conceptId,
            conceptName: c.conceptName,
            category: c.category,
        });
    }

    // 2. Build parameterized Cypher MERGE statements for Neo4j persistence
    const statements: Array<{ statement: string; parameters?: Record<string, unknown> }> = [
        {
            statement: `
        MERGE (d:Developer {developerId: $developerId})
        SET d.handle = $handle,
            d.fullName = $fullName,
            d.roleTitle = $roleTitle,
            d.prReviewThoroughness = $prReviewThoroughness,
            d.commitCadencePerWeek = $commitCadencePerWeek,
            d.debuggingVelocityScore = $debuggingVelocityScore,
            d.updatedAt = datetime()
      `,
            parameters: {
                developerId: payload.developerId,
                handle: payload.handle,
                fullName: payload.fullName,
                roleTitle: payload.roleTitle,
                prReviewThoroughness: payload.prReviewThoroughness,
                commitCadencePerWeek: payload.commitCadencePerWeek,
                debuggingVelocityScore: payload.debuggingVelocityScore,
            },
        },
    ];

    for (const item of payload.conceptTelemetry) {
        const masteryWeight = computeEmpiricalMasteryWeight(
            item.battleWinRate,
            item.battlesPlayed,
            item.avgSolveTimeSec
        );

        statements.push({
            statement: `
        MERGE (c:Concept {conceptId: $conceptId})
        SET c.conceptName = $conceptName,
            c.category = $category
        WITH c
        MATCH (d:Developer {developerId: $developerId})
        MERGE (d)-[r:DEMONSTRATED_MASTERY]->(c)
        SET r.masteryWeight = $masteryWeight,
            r.battleWinRate = $battleWinRate,
            r.battlesPlayed = $battlesPlayed,
            r.avgSolveTimeSec = $avgSolveTimeSec,
            r.updatedAt = datetime()
      `,
            parameters: {
                developerId: payload.developerId,
                conceptId: item.conceptId,
                conceptName: item.conceptName,
                category: item.category,
                masteryWeight,
                battleWinRate: item.battleWinRate,
                battlesPlayed: item.battlesPlayed,
                avgSolveTimeSec: item.avgSolveTimeSec,
            },
        });
    }

    // Persist concept affinity topology edges
    for (const aff of CONCEPT_AFFINITY_EDGES) {
        statements.push({
            statement: `
        MERGE (c1:Concept {conceptId: $src})
        MERGE (c2:Concept {conceptId: $tgt})
        MERGE (c1)-[r:RELATED_CONCEPT]->(c2)
        SET r.affinityWeight = $weight
      `,
            parameters: {
                src: aff.sourceConceptId,
                tgt: aff.targetConceptId,
                weight: aff.affinityWeight,
            },
        });
    }

    const persistedToNeo4j = await executeNeo4jCypher(statements);
    return {
        persistedToNeo4j,
        edgesUpserted: payload.conceptTelemetry.length,
    };
}

export function loadPropertyGraphSnapshot(): PropertyGraphSnapshot {
    seedInitialCohortIfEmpty();

    const developers = [...memoryDevelopers.values()];
    const concepts = [...memoryConcepts.values()];
    const masteryEdges: MasteryEdge[] = [];

    for (const dev of developers) {
        for (const c of dev.conceptTelemetry) {
            masteryEdges.push({
                developerId: dev.developerId,
                conceptId: c.conceptId,
                masteryWeight: computeEmpiricalMasteryWeight(
                    c.battleWinRate,
                    c.battlesPlayed,
                    c.avgSolveTimeSec
                ),
                battleWinRate: c.battleWinRate,
                battlesPlayed: c.battlesPlayed,
                avgSolveTimeSec: c.avgSolveTimeSec,
            });
        }
    }

    return {
        backend: process.env.NEO4J_URI ? 'neo4j' : 'in_memory_fallback',
        developers,
        concepts,
        masteryEdges,
        conceptAffinityEdges: CONCEPT_AFFINITY_EDGES,
        requisitions: DEFAULT_REQUISITIONS,
    };
}