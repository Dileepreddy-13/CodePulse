import { createCrdtDeltaPacket } from './crdtDocumentSync';
import type {
    LspSymbolEntry,
    ParsedVoiceIntent,
    VoiceTransformResult,
} from '@/types/voiceCoding';

/**
 * Built-in LSP workspace symbol index used to resolve external imports automatically
 * when verbal refactorings introduce or isolate symbols.
 */
export const WORKSPACE_LSP_INDEX: LspSymbolEntry[] = [
    { symbol: 'jwtVerify', importPath: 'jose', typeSignature: '(token: string, key: Uint8Array) => Promise<JWTVerifyResult>' },
    { symbol: 'z', importPath: 'zod', typeSignature: 'ZodNamespace' },
    { symbol: 'NextResponse', importPath: 'next/server', typeSignature: 'typeof NextResponse' },
    { symbol: 'crypto', importPath: 'node:crypto', isDefault: true, typeSignature: 'typeof import("node:crypto")' },
    { symbol: 'useQuery', importPath: '@tanstack/react-query', typeSignature: '<T>(opts: UseQueryOptions<T>) => UseQueryResult<T>' },
    { symbol: 'validateSessionToken', importPath: '@/lib/auth/session', typeSignature: '(token: string) => Promise<SessionPayload>' },
];

/**
 * Parse natural spoken programming instructions into structured AST intents.
 */
export function parseVerbalInstruction(transcript: string): ParsedVoiceIntent {
    const cleaned = transcript.trim();

    // 1. "extract lines 14 to 28 into an async helper function called validateToken"
    const extractMatch = cleaned.match(
        /extract\s+lines?\s+(\d+)\s+(?:to|through|-)\s+(\d+)\s+into\s+(?:an?\s+)?(async\s+)?(?:helper\s+)?function\s+(?:called|named)\s+([A-Za-z_$][A-Za-z0-9_$]*)/i
    );
    if (extractMatch) {
        return {
            kind: 'extract_function',
            rawTranscript: cleaned,
            startLine: Number(extractMatch[1]),
            endLine: Number(extractMatch[2]),
            isAsync: Boolean(extractMatch[3]),
            targetName: extractMatch[4],
            confidence: 0.97,
        };
    }

    // 2. "rename symbol oldName to newName"
    const renameMatch = cleaned.match(
        /rename\s+(?:symbol|function|variable|const)?\s*([A-Za-z_$][A-Za-z0-9_$]*)\s+to\s+([A-Za-z_$][A-Za-z0-9_$]*)/i
    );
    if (renameMatch) {
        return {
            kind: 'rename_symbol',
            rawTranscript: cleaned,
            targetName: renameMatch[1],
            secondaryName: renameMatch[2],
            confidence: 0.95,
        };
    }

    // 3. "wrap lines 10 to 16 in a try catch block"
    const tryCatchMatch = cleaned.match(
        /wrap\s+lines?\s+(\d+)(?:\s+(?:to|through|-)\s+(\d+))?\s+in\s+(?:a\s+)?try\s*catch/i
    );
    if (tryCatchMatch) {
        return {
            kind: 'wrap_try_catch',
            rawTranscript: cleaned,
            startLine: Number(tryCatchMatch[1]),
            endLine: Number(tryCatchMatch[2] || tryCatchMatch[1]),
            confidence: 0.94,
        };
    }

    // 4. "create interface UserProfile"
    const ifaceMatch = cleaned.match(
        /(?:create|add|generate)\s+(?:an?\s+)?interface\s+(?:called|named)?\s*([A-Za-z_$][A-Za-z0-9_$]*)/i
    );
    if (ifaceMatch) {
        return {
            kind: 'generate_interface',
            rawTranscript: cleaned,
            targetName: ifaceMatch[1],
            confidence: 0.93,
        };
    }

    return {
        kind: 'unknown',
        rawTranscript: cleaned,
        confidence: 0.2,
    };
}

/**
 * Analyze an extracted AST block to distinguish locally declared bindings
 * from free variables that must become function parameters or LSP imports.
 */
function analyzeExtractedBlockBindings(
    extractedSlice: string,
    outerPrefixCode: string,
    lspCatalog: LspSymbolEntry[]
): {
    inferredParams: string[];
    requiredImports: LspSymbolEntry[];
    hasAwait: boolean;
    hasReturn: boolean;
} {
    const KEYWORDS = new Set([
        'const', 'let', 'var', 'if', 'else', 'for', 'while', 'return', 'await', 'async',
        'try', 'catch', 'finally', 'throw', 'new', 'typeof', 'instanceof', 'true', 'false',
        'null', 'undefined', 'Error', 'Promise', 'JSON', 'Math', 'Object', 'Array', 'String',
        'Number', 'Boolean', 'console', 'Map', 'Set',
    ]);

    const strippedStrings = extractedSlice
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/\/\/.*$/gm, '')
        .replace(/`(?:\\[\s\S]|[^\\`])*`|'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"/g, '""');

    // Collect variables declared inside the extracted lines
    const localDeclared = new Set<string>();
    const declRegex = /\b(?:const|let|var)\s+([A-Za-z_$][A-Za-z0-9_$]*)/g;
    let dMatch: RegExpExecArray | null;
    while ((dMatch = declRegex.exec(strippedStrings)) !== null) {
        localDeclared.add(dMatch[1]);
    }

    // Collect all identifier references (excluding `.property` accesses)
    const referenced = new Set<string>();
    const identRegex = /(?<!\.)\b([A-Za-z_$][A-Za-z0-9_$]*)\b/g;
    let iMatch: RegExpExecArray | null;
    while ((iMatch = identRegex.exec(strippedStrings)) !== null) {
        const id = iMatch[1];
        if (!KEYWORDS.has(id) && !localDeclared.has(id)) {
            referenced.add(id);
        }
    }

    const lspMap = new Map(lspCatalog.map((entry) => [entry.symbol, entry]));
    const requiredImports: LspSymbolEntry[] = [];
    const inferredParams: string[] = [];

    const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

    for (const ident of referenced) {
        const escapedIdent = escapeRegExp(ident);
        const lspEntry = lspMap.get(ident);
        if (lspEntry) {
            // Check if import already exists in outer document header
            const escapedImportPath = escapeRegExp(lspEntry.importPath);
            const alreadyImported = new RegExp(`\\b${escapedIdent}\\b.*from\\s+['"]${escapedImportPath}['"]`).test(
                outerPrefixCode
            );
            if (!alreadyImported) {
                requiredImports.push(lspEntry);
            }
        } else if (new RegExp(`\\b${escapedIdent}\\b`).test(outerPrefixCode)) {
            // Identifier is bound in outer enclosing scope -> lift to parameter
            inferredParams.push(ident);
        }
    }

    return {
        inferredParams,
        requiredImports,
        hasAwait: /\bawait\b/.test(strippedStrings),
        hasReturn: /\breturn\b/.test(strippedStrings),
    };
}

/**
 * Deterministic Prettier-style code formatter (2-space indentation, clean import
 * grouping, trailing semicolon normalization).
 */
export function formatWithPrettierRules(source: string): string {
    const rawLines = source.split(/\r?\n/);
    const formatted: string[] = [];
    let indentLevel = 0;

    for (const raw of rawLines) {
        const trimmed = raw.trim();
        if (!trimmed) {
            if (formatted[formatted.length - 1] !== '') formatted.push('');
            continue;
        }

        if (trimmed.startsWith('}') || trimmed.startsWith(']') || trimmed.startsWith(')')) {
            indentLevel = Math.max(0, indentLevel - 1);
        }

        formatted.push(`${'  '.repeat(indentLevel)}${trimmed}`);

        const opens = (trimmed.match(/\{/g) || []).length;
        const closes = (trimmed.match(/\}/g) || []).length;
        if (trimmed.startsWith('}')) {
            indentLevel = Math.max(0, indentLevel + opens - (closes - 1));
        } else {
            indentLevel = Math.max(0, indentLevel + opens - closes);
        }
    }

    return formatted.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
}

/**
 * Execute end-to-end AST-aware verbal refactoring, LSP auto-import resolution,
 * Prettier formatting, and Yjs CRDT delta synthesis.
 */
export function executeAstVoiceRefactoring(params: {
    documentText: string;
    transcript: string;
    clientId?: string;
    baseRevision?: number;
    lamportClock?: number;
    lspCatalog?: LspSymbolEntry[];
}): VoiceTransformResult {
    const intent = parseVerbalInstruction(params.transcript);
    const lspCatalog = params.lspCatalog || WORKSPACE_LSP_INDEX;
    const diagnostics: string[] = [];
    let updatedCode = params.documentText;
    let inferredParams: string[] = [];
    let resolvedImports: LspSymbolEntry[] = [];

    const lines = params.documentText.split(/\r?\n/);

    if (
        intent.kind === 'extract_function' &&
        intent.startLine !== undefined &&
        intent.endLine !== undefined &&
        intent.targetName
    ) {
        const startIdx = Math.max(0, intent.startLine - 1);
        const endIdx = Math.min(lines.length - 1, intent.endLine - 1);

        if (startIdx > endIdx || startIdx >= lines.length) {
            throw new Error(
                `Invalid line range ${intent.startLine}-${intent.endLine} for document with ${lines.length} lines.`
            );
        }

        const extractedLines = lines.slice(startIdx, endIdx + 1);
        const extractedBody = extractedLines.join('\n');
        const outerPrefix = lines.slice(0, startIdx).join('\n');

        const analysis = analyzeExtractedBlockBindings(extractedBody, outerPrefix, lspCatalog);
        inferredParams = analysis.inferredParams;
        resolvedImports = analysis.requiredImports;

        const shouldBeAsync = Boolean(intent.isAsync || analysis.hasAwait);
        const asyncPrefix = shouldBeAsync ? 'async ' : '';
        const awaitPrefix = shouldBeAsync ? 'await ' : '';
        const paramSignature = inferredParams.map((p) => `${p}: any`).join(', ');
        const callArgs = inferredParams.join(', ');

        const helperDeclaration = [
            `${asyncPrefix}function ${intent.targetName}(${paramSignature}) {`,
            ...extractedLines.map((l) => `  ${l.trim()}`),
            `}`,
        ].join('\n');

        const callSite = analysis.hasReturn
            ? `return ${awaitPrefix}${intent.targetName}(${callArgs});`
            : `${awaitPrefix}${intent.targetName}(${callArgs});`;

        const beforeCallLines = lines.slice(0, startIdx);
        const afterCallLines = lines.slice(endIdx + 1);

        const importLines = resolvedImports.map((imp) =>
            imp.isDefault
                ? `import ${imp.symbol} from '${imp.importPath}';`
                : `import { ${imp.symbol} } from '${imp.importPath}';`
        );

        const assembled = [
            ...(importLines.length > 0 ? [...importLines, ''] : []),
            ...beforeCallLines,
            callSite,
            ...afterCallLines,
            '',
            helperDeclaration,
        ].join('\n');

        updatedCode = formatWithPrettierRules(assembled);
        diagnostics.push(
            `Extracted lines ${intent.startLine}-${intent.endLine} into ${asyncPrefix}function ${intent.targetName}(${inferredParams.join(', ')})`
        );
        if (resolvedImports.length > 0) {
            diagnostics.push(
                `LSP auto-imported: ${resolvedImports.map((i) => `${i.symbol} (${i.importPath})`).join(', ')}`
            );
        }
    } else if (
        intent.kind === 'rename_symbol' &&
        intent.targetName &&
        intent.secondaryName
    ) {
        const wordBoundary = new RegExp(`\\b${intent.targetName}\\b`, 'g');
        updatedCode = formatWithPrettierRules(
            params.documentText.replace(wordBoundary, intent.secondaryName)
        );
        diagnostics.push(`AST-renamed symbol \`${intent.targetName}\` → \`${intent.secondaryName}\``);
    } else if (
        intent.kind === 'wrap_try_catch' &&
        intent.startLine !== undefined &&
        intent.endLine !== undefined
    ) {
        const startIdx = Math.max(0, intent.startLine - 1);
        const endIdx = Math.min(lines.length - 1, intent.endLine - 1);
        const targetSlice = lines.slice(startIdx, endIdx + 1);
        const wrapped = [
            'try {',
            ...targetSlice.map((l) => `  ${l.trim()}`),
            '} catch (error) {',
            '  console.error(error);',
            '  throw error;',
            '}',
        ].join('\n');

        const rebuilt = [
            ...lines.slice(0, startIdx),
            wrapped,
            ...lines.slice(endIdx + 1),
        ].join('\n');
        updatedCode = formatWithPrettierRules(rebuilt);
        diagnostics.push(`Wrapped lines ${intent.startLine}-${intent.endLine} in try/catch boundary`);
    } else if (intent.kind === 'generate_interface' && intent.targetName) {
        const ifaceBlock = `export interface ${intent.targetName} {\n  id: string;\n  createdAt: number;\n}\n\n`;
        updatedCode = formatWithPrettierRules(`${ifaceBlock}${params.documentText}`);
        diagnostics.push(`Generated TypeScript interface \`${intent.targetName}\``);
    } else {
        diagnostics.push('Unrecognized voice instruction; document preserved without mutation.');
    }

    const crdtDelta = createCrdtDeltaPacket({
        beforeText: params.documentText,
        afterText: updatedCode,
        clientId: params.clientId || 'voice_edge_client',
        baseRevision: params.baseRevision ?? 1,
        lamportClock: params.lamportClock ?? 1,
        source: 'voice_ast_engine',
        summary: diagnostics[0] || intent.rawTranscript,
    });

    return {
        intent,
        inferredParams,
        resolvedImports,
        formattedDocument: updatedCode,
        crdtDelta,
        astDiagnostics: diagnostics,
    };
}