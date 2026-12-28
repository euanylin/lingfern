// These tools share the language detector, grammar and fallback lexicon.
// Keep the editable board independent of them until an analysis is requested.
export { drawTree, isWrittenTreeInput, writtenTreeInputHint } from '../../shared/tree';
export { resolveLanguage } from '../../shared/tree-language';
export { convertTheory } from '../../shared/theory-conversion';
export { analyzeWrittenWord, treeAnalyzers } from '../../data/treeAnalyzers';
export { editableTree } from '../StructureTools';
export { TheoryPanel } from './TheoryPanel';
export { parseTarget, projectCurrentSyntax } from './context';
