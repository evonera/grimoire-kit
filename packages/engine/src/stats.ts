import { shapeProblems } from "./shape.ts";
import type { Story, Stats } from "./types.ts";

/**
 * Compute story statistics:
 * word count, node count, ending count, average branch factor,
 * estimated reading minutes (at 200 words per minute).
 */
export function stats(input: unknown): Stats {
  if (shapeProblems(input).length > 0) {
    return { wordCount: 0, nodeCount: 0, endingCount: 0, avgBranchFactor: 0, estimatedMinutes: 0 };
  }
  const story = input as Story;
  const nodes = Object.values(story.nodes);

  let wordCount = 0;
  let endingCount = 0;
  let exitCount = 0; // non-ending nodes: nodes that branch onward
  let edgeCount = 0; // total outgoing transitions

  for (const node of nodes) {
    for (const line of node.lines) {
      wordCount += countWords(line.text);
    }
    if (node.choices) {
      for (const choice of node.choices) {
        wordCount += countWords(choice.text);
        edgeCount += 1;
      }
      exitCount += 1;
    } else if (node.next !== undefined) {
      edgeCount += 1;
      exitCount += 1;
    } else if (node.ending) {
      endingCount += 1;
    }
  }

  const avgBranchFactor = exitCount > 0
    ? Math.round((edgeCount / exitCount) * 100) / 100
    : 0;

  const estimatedMinutes = wordCount > 0
    ? Math.max(1, Math.round(wordCount / 200))
    : 0;

  return {
    wordCount,
    nodeCount: nodes.length,
    endingCount,
    avgBranchFactor,
    estimatedMinutes,
  };
}

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}
