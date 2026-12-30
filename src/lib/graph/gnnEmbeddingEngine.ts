import {
    loadPropertyGraphSnapshot,
    type PropertyGraphSnapshot,
} from './neo4jPropertyGraph';
import type {
    ConceptCategory,
    DeveloperIntelligenceReport,
    DeveloperTelemetryPayload,
    EmpiricalJobMatch,
    EnterpriseJobRequisition,
    LatentKnowledgeGap,
    MentorPairingRecommendation,
    RadarSkillAxis,
} from '@/types/skillGraph';

const EMBEDDING_DIM = 16;

const CATEGORY_BASIS_INDEX: Record<ConceptCategory, number> = {
    graphs_trees: 0,
    dynamic_programming: 2,
    concurrency_distributed: 4,
    systems_memory: 6,
    api_architecture: 8,
    security_cryptography: 10,
};

const CATEGORY_LABELS: Record<ConceptCategory, string> = {
    graphs_trees: 'Graphs & Trees',
    dynamic_programming: 'Dynamic Programming',
    concurrency_distributed: 'Concurrency & Distributed',
    systems_memory: 'Systems & Memory',
    api_architecture: 'Compilers & API Arch',
    security_cryptography: 'Security & Crypto',
};

function l2Normalize(vec: number[]): number[] {
    const norm = Math.sqrt(vec.reduce((acc, v) => acc + v * v, 0));
    if (norm < 1e-9) return vec.map(() => 0);
    return vec.map((v) => Number((v / norm).toFixed(5)));
}

export function cosineSimilarity(a: number[], b: number[]): number {
    let dot = 0;
    let normA = 0;
    let normB = 0;
    for (let i = 0; i < Math.min(a.length, b.length); i++) {
        dot += a[i] * b[i];
        normA += a[i] * a[i];
        normB += b[i] * b[i];
    }
    const denom = Math.sqrt(normA) * Math.sqrt(normB);
    return denom < 1e-9 ? 0 : Number((dot / denom).toFixed(4));
}

function relu(x: number): number {
    return x > 0 ? x : 0.05 * x; // LeakyReLU for smooth gradient propagation
}

/**
 * Deterministic orthogonal projection matrix W^(l) for 2-layer GraphSAGE message passing.
 */
function applyLayerProjection(inputVec: number[], layerSeed: number): number[] {
    const out = new Array<number>(EMBEDDING_DIM).fill(0);
    for (let i = 0; i < EMBEDDING_DIM; i++) {
        let sum = 0;
        for (let j = 0; j < EMBEDDING_DIM; j++) {
            const weight = Math.sin((i + 1) * (j + 2) * (layerSeed + 1.37)) * 0.42;
            sum += inputVec[j] * weight;
        }
        out[i] = relu(sum + inputVec[i] * 0.65); // Residual skip connection
    }
    return out;
}

export interface GnnEmbeddingSpace {
    developerEmbeddings: Map<string, number[]>;
    conceptEmbeddings: Map<string, number[]>;
    inferredConceptScores: Map<string, Map<string, number>>; // devId -> (conceptId -> 0..1)
}

/**
 * Execute 2-layer GraphSAGE neighborhood aggregation over the bipartite
 * Developer <-> Concept property graph and Concept <-> Concept affinity graph.
 */
export function computeGnnEmbeddings(snapshot: PropertyGraphSnapshot): GnnEmbeddingSpace {
    const conceptInit = new Map<string, number[]>();
    const devInit = new Map<string, number[]>();

    // Layer 0: Initialize concept feature vectors from ontology category basis
    for (const concept of snapshot.concepts) {
        const vec = new Array<number>(EMBEDDING_DIM).fill(0.05);
        const basisIdx = CATEGORY_BASIS_INDEX[concept.category];
        vec[basisIdx] = 1.0;
        vec[basisIdx + 1] = 0.75;
        conceptInit.set(concept.conceptId, l2Normalize(vec));
    }

    // Layer 0: Initialize developer feature vectors from behavioral telemetry
    for (const dev of snapshot.developers) {
        const vec = new Array<number>(EMBEDDING_DIM).fill(0.05);
        vec[12] = dev.prReviewThoroughness;
        vec[13] = Math.min(1, dev.commitCadencePerWeek / 45);
        vec[14] = dev.debuggingVelocityScore;
        vec[15] = Math.min(1, dev.conceptTelemetry.length / 8);
        devInit.set(dev.developerId, l2Normalize(vec));
    }

    // Layer 1 Message Passing: Aggregate neighbor embeddings weighted by mastery & affinity
    const conceptLayer1 = new Map<string, number[]>();
    for (const concept of snapshot.concepts) {
        const selfVec = conceptInit.get(concept.conceptId)!;
        const agg = new Array<number>(EMBEDDING_DIM).fill(0);
        let weightSum = 0;

        for (const edge of snapshot.conceptAffinityEdges) {
            const neighborId =
                edge.sourceConceptId === concept.conceptId
                    ? edge.targetConceptId
                    : edge.targetConceptId === concept.conceptId
                        ? edge.sourceConceptId
                        : null;
            if (!neighborId || !conceptInit.has(neighborId)) continue;
            const nVec = conceptInit.get(neighborId)!;
            for (let d = 0; d < EMBEDDING_DIM; d++) {
                agg[d] += nVec[d] * edge.affinityWeight;
            }
            weightSum += edge.affinityWeight;
        }

        for (const mEdge of snapshot.masteryEdges) {
            if (mEdge.conceptId !== concept.conceptId) continue;
            const dVec = devInit.get(mEdge.developerId);
            if (!dVec) continue;
            for (let d = 0; d < EMBEDDING_DIM; d++) {
                agg[d] += dVec[d] * mEdge.masteryWeight * 0.5;
            }
            weightSum += mEdge.masteryWeight * 0.5;
        }

        const combined = selfVec.map((v, d) => v + (weightSum > 0 ? agg[d] / weightSum : 0));
        conceptLayer1.set(concept.conceptId, l2Normalize(applyLayerProjection(combined, 1)));
    }

    const devLayer1 = new Map<string, number[]>();
    for (const dev of snapshot.developers) {
        const selfVec = devInit.get(dev.developerId)!;
        const agg = new Array<number>(EMBEDDING_DIM).fill(0);
        let weightSum = 0;

        for (const mEdge of snapshot.masteryEdges) {
            if (mEdge.developerId !== dev.developerId) continue;
            const cVec = conceptInit.get(mEdge.conceptId);
            if (!cVec) continue;
            for (let d = 0; d < EMBEDDING_DIM; d++) {
                agg[d] += cVec[d] * mEdge.masteryWeight;
            }
            weightSum += mEdge.masteryWeight;
        }

        const combined = selfVec.map((v, d) => v + (weightSum > 0 ? agg[d] / weightSum : 0));
        devLayer1.set(dev.developerId, l2Normalize(applyLayerProjection(combined, 2)));
    }

    // Layer 2 Message Passing: 2-hop structural neighborhood refinement
    const devLayer2 = new Map<string, number[]>();
    for (const dev of snapshot.developers) {
        const selfVec = devLayer1.get(dev.developerId)!;
        const agg = new Array<number>(EMBEDDING_DIM).fill(0);
        let weightSum = 0;

        for (const mEdge of snapshot.masteryEdges) {
            if (mEdge.developerId !== dev.developerId) continue;
            const cVec = conceptLayer1.get(mEdge.conceptId);
            if (!cVec) continue;
            for (let d = 0; d < EMBEDDING_DIM; d++) {
                agg[d] += cVec[d] * mEdge.masteryWeight;
            }
            weightSum += mEdge.masteryWeight;
        }

        const combined = selfVec.map((v, d) => v + (weightSum > 0 ? agg[d] / weightSum : 0));
        devLayer2.set(dev.developerId, l2Normalize(applyLayerProjection(combined, 3)));
    }

    // Compute GNN-inferred mastery score for every (developer, concept) pair
    const inferredConceptScores = new Map<string, Map<string, number>>();
    for (const dev of snapshot.developers) {
        const dVec = devLayer2.get(dev.developerId)!;
        const directMap = new Map(
            snapshot.masteryEdges
                .filter((e) => e.developerId === dev.developerId)
                .map((e) => [e.conceptId, e.masteryWeight])
        );

        const scoreMap = new Map<string, number>();
        for (const concept of snapshot.concepts) {
            const cVec = conceptLayer1.get(concept.conceptId)!;
            const latentAffinity = Math.max(0, cosineSimilarity(dVec, cVec));
            const direct = directMap.get(concept.conceptId);

            // Blend empirical direct edge weight with 2-hop GNN neighborhood inference
            const inferred =
                direct !== undefined
                    ? direct * 0.72 + latentAffinity * 0.28
                    : latentAffinity * 0.85;

            scoreMap.set(concept.conceptId, Number(Math.min(1, inferred).toFixed(4)));
        }
        inferredConceptScores.set(dev.developerId, scoreMap);
    }

    return {
        developerEmbeddings: devLayer2,
        conceptEmbeddings: conceptLayer1,
        inferredConceptScores,
    };
}

/**
 * Project a requisition into the 16D GNN latent space using weighted concept embeddings
 * plus behavioral telemetry thresholds.
 */
function embedJobRequisition(
    req: EnterpriseJobRequisition,
    conceptEmbeddings: Map<string, number[]>
): number[] {
    const vec = new Array<number>(EMBEDDING_DIM).fill(0);
    for (const item of req.requiredConcepts) {
        const cVec = conceptEmbeddings.get(item.conceptId);
        if (!cVec) continue;
        for (let d = 0; d < EMBEDDING_DIM; d++) {
            vec[d] += cVec[d] * item.weight;
        }
    }
    vec[12] = req.minPrThoroughness;
    vec[14] = req.minDebuggingVelocity;
    return l2Normalize(vec);
}

/**
 * Generate full GNN intelligence report: dynamic radar axes, latent knowledge gaps,
 * complementary mentor-mentee pairings, and empirical enterprise job matches.
 */
export function buildDeveloperIntelligenceReport(
    developerId: string,
    snapshot: PropertyGraphSnapshot = loadPropertyGraphSnapshot()
): DeveloperIntelligenceReport {
    const targetDev =
        snapshot.developers.find((d) => d.developerId === developerId) || snapshot.developers[0];

    if (!targetDev) {
        throw new Error('No developer telemetry records available in property graph.');
    }

    const gnn = computeGnnEmbeddings(snapshot);
    const devEmbedding = gnn.developerEmbeddings.get(targetDev.developerId)!;
    const devInferred = gnn.inferredConceptScores.get(targetDev.developerId)!;
    const directTelemetryMap = new Map(
        targetDev.conceptTelemetry.map((c) => [c.conceptId, c])
    );

    // 1. Dynamic 6-Axis Radar Skill Graph (Empirical vs GNN-Inferred)
    const categories = Object.keys(CATEGORY_LABELS) as ConceptCategory[];
    const radarAxes: RadarSkillAxis[] = categories.map((category) => {
        const matchingConcepts = snapshot.concepts.filter((c) => c.category === category);
        const directItems = targetDev.conceptTelemetry.filter((c) => c.category === category);

        const empiricalAvg =
            directItems.length > 0
                ? directItems.reduce((acc, c) => acc + c.battleWinRate, 0) / directItems.length
                : 0.25;

        const gnnAvg =
            matchingConcepts.length > 0
                ? matchingConcepts.reduce((acc, c) => acc + (devInferred.get(c.conceptId) ?? 0.3), 0) /
                matchingConcepts.length
                : empiricalAvg;

        return {
            category,
            label: CATEGORY_LABELS[category],
            empiricalScore: Math.round(empiricalAvg * 100),
            gnnInferredScore: Math.round(gnnAvg * 100),
        };
    });

    // 2. Latent Knowledge Gap Detection via 2-Hop Concept Affinity Neighborhood
    const latentGaps: LatentKnowledgeGap[] = [];
    for (const concept of snapshot.concepts) {
        const direct = directTelemetryMap.get(concept.conceptId);
        const currentScore = direct ? direct.battleWinRate : 0.2;

        // Expected mastery inferred from adjacent high-affinity concepts the developer already mastered
        let neighborWeightedSum = 0;
        let neighborWeightTotal = 0;
        for (const aff of snapshot.conceptAffinityEdges) {
            const adjId =
                aff.sourceConceptId === concept.conceptId
                    ? aff.targetConceptId
                    : aff.targetConceptId === concept.conceptId
                        ? aff.sourceConceptId
                        : null;
            if (!adjId) continue;
            const adjMastery = directTelemetryMap.get(adjId)?.battleWinRate;
            if (adjMastery !== undefined) {
                neighborWeightedSum += adjMastery * aff.affinityWeight;
                neighborWeightTotal += aff.affinityWeight;
            }
        }

        const neighborhoodExpected =
            neighborWeightTotal > 0
                ? neighborWeightedSum / neighborWeightTotal
                : devInferred.get(concept.conceptId) ?? 0.5;

        const gapDelta = neighborhoodExpected - currentScore;
        if (gapDelta >= 0.14) {
            latentGaps.push({
                conceptId: concept.conceptId,
                conceptName: concept.conceptName,
                category: concept.category,
                currentScore: Math.round(currentScore * 100),
                neighborhoodExpectedScore: Math.round(neighborhoodExpected * 100),
                gapSeverity: Math.min(100, Math.round(gapDelta * 135)),
                rationale: direct
                    ? `Win rate (${Math.round(currentScore * 100)}%) lags ${Math.round(gapDelta * 100)}% behind adjacent mastered concepts in your graph neighborhood.`
                    : `Unexplored high-leverage concept strongly coupled (${Math.round(neighborhoodExpected * 100)}% GNN affinity) to your existing strengths.`,
            });
        }
    }
    const sortedLatentGaps = [...latentGaps].sort((a, b) => b.gapSeverity - a.gapSeverity);

    // 3. Automated Hyper-Compatible Mentor-Mentee Pairing
    const mentorPairings: MentorPairingRecommendation[] = [];
    for (const candidateMentor of snapshot.developers) {
        if (candidateMentor.developerId === targetDev.developerId) continue;

        const mentorEmbedding = gnn.developerEmbeddings.get(candidateMentor.developerId)!;
        const mentorInferred = gnn.inferredConceptScores.get(candidateMentor.developerId)!;
        const cosineAlign = cosineSimilarity(devEmbedding, mentorEmbedding);

        const strengths: MentorPairingRecommendation['complementaryStrengths'] = [];
        let upliftSum = 0;

        for (const concept of snapshot.concepts) {
            const menteeScore = devInferred.get(concept.conceptId) ?? 0;
            const mentorScore = mentorInferred.get(concept.conceptId) ?? 0;
            const delta = mentorScore - menteeScore;

            // Boost weight if this concept is one of the mentee's latent knowledge gaps
            const isGap = latentGaps.some((g) => g.conceptId === concept.conceptId);
            if (delta >= 0.15 && mentorScore >= 0.72) {
                const weightedUplift = delta * (isGap ? 1.45 : 1.0);
                upliftSum += weightedUplift;
                strengths.push({
                    conceptName: concept.conceptName,
                    mentorMastery: Math.round(mentorScore * 100),
                    menteeMastery: Math.round(menteeScore * 100),
                    upliftDelta: Math.round(delta * 100),
                });
            }
        }

        strengths.sort((a, b) => b.upliftDelta - a.upliftDelta);
        const compatibilityScore = Math.min(
            99,
            Math.round(
                Math.min(1, upliftSum / 1.35) * 68 +
                Math.max(0, cosineAlign) * 20 +
                candidateMentor.prReviewThoroughness * 12
            )
        );

        mentorPairings.push({
            mentorId: candidateMentor.developerId,
            mentorHandle: candidateMentor.handle,
            mentorName: candidateMentor.fullName,
            compatibilityScore,
            complementaryStrengths: strengths.slice(0, 3),
            cosineAlignment: cosineAlign,
        });
    }
    mentorPairings.sort((a, b) => b.compatibilityScore - a.compatibilityScore);

    // 4. Empirical Enterprise Job Requisition Matching (Zero Static Resume Bias)
    const jobMatches: EmpiricalJobMatch[] = snapshot.requisitions.map((req) => {
        const reqEmbedding = embedJobRequisition(req, gnn.conceptEmbeddings);
        const sim = Math.max(0, cosineSimilarity(devEmbedding, reqEmbedding));

        let weightedConceptPass = 0;
        const met: string[] = [];
        const gaps: string[] = [];

        for (const rc of req.requiredConcepts) {
            const conceptMeta = snapshot.concepts.find((c) => c.conceptId === rc.conceptId);
            const label = conceptMeta?.conceptName || rc.conceptId;
            const actual =
                directTelemetryMap.get(rc.conceptId)?.battleWinRate ??
                (devInferred.get(rc.conceptId) ?? 0) * 0.85;

            const ratio = Math.min(1.1, actual / Math.max(0.1, rc.minWinRate));
            weightedConceptPass += Math.min(1, ratio) * rc.weight;

            if (actual >= rc.minWinRate) {
                met.push(`${label} (${Math.round(actual * 100)}% vs ${Math.round(rc.minWinRate * 100)}% req)`);
            } else {
                gaps.push(`${label} (${Math.round(actual * 100)}% vs ${Math.round(rc.minWinRate * 100)}% req)`);
            }
        }

        const prBonus = targetDev.prReviewThoroughness >= req.minPrThoroughness ? 1 : 0.78;
        const debugBonus = targetDev.debuggingVelocityScore >= req.minDebuggingVelocity ? 1 : 0.82;

        if (targetDev.prReviewThoroughness >= req.minPrThoroughness) {
            met.push(`PR Review Thoroughness (${Math.round(targetDev.prReviewThoroughness * 100)}%)`);
        }
        if (targetDev.debuggingVelocityScore >= req.minDebuggingVelocity) {
            met.push(`Debugging Velocity (${Math.round(targetDev.debuggingVelocityScore * 100)}%)`);
        }

        const rawScore = (weightedConceptPass * 0.68 + sim * 0.32) * prBonus * debugBonus;
        const matchScore = Math.min(99, Math.round(rawScore * 100));

        return {
            requisitionId: req.requisitionId,
            companyName: req.companyName,
            roleTitle: req.roleTitle,
            matchScore,
            gnnEmbeddingSimilarity: sim,
            empiricalCriteriaMet: met,
            empiricalGaps: gaps,
        };
    });
    jobMatches.sort((a, b) => b.matchScore - a.matchScore);

    return {
        developerId: targetDev.developerId,
        handle: targetDev.handle,
        fullName: targetDev.fullName,
        embedding16d: devEmbedding,
        radarAxes,
        latentGaps: sortedLatentGaps,
        mentorPairings,
        jobMatches,
        graphBackend: snapshot.backend,
    };
}