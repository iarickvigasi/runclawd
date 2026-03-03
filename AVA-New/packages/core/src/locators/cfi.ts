export interface ParsedEpubCfi {
  packageSpineIndex?: number;
  idrefHint?: string;
  characterOffset?: number;
}

interface CfiStep {
  index: number;
  idAssertion?: string;
}

function unwrapCfi(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith("epubcfi(") && trimmed.endsWith(")")) {
    return trimmed.slice(8, -1).trim();
  }

  return trimmed;
}

function parseSteps(path: string): CfiStep[] {
  const matches = [...path.matchAll(/\/(\d+)(?:\[([^\]]+)\])?/g)];
  return matches.map((match) => {
    const index = Number.parseInt(match[1] ?? "0", 10);
    const idAssertion = match[2]?.trim() || undefined;

    return {
      index,
      idAssertion
    };
  });
}

function parseCharacterOffset(contentPath: string): number | undefined {
  const match = contentPath.match(/:(\d+)/);
  if (!match || !match[1]) {
    return undefined;
  }

  const parsed = Number.parseInt(match[1], 10);
  return Number.isFinite(parsed) ? parsed : undefined;
}

export function parseEpubCfi(input: string): ParsedEpubCfi | null {
  const unwrapped = unwrapCfi(input);
  if (!unwrapped.startsWith("/")) {
    return null;
  }

  const [rangeStart] = unwrapped.split(",", 1);
  const [packagePath, contentPath] = rangeStart.split("!", 2);
  const packageSteps = parseSteps(packagePath);

  if (packageSteps.length === 0) {
    return null;
  }

  const packageRoot = packageSteps.find((step) => step.index === 6);
  const rootIndex = packageRoot ? packageSteps.indexOf(packageRoot) : -1;
  const spineStep = rootIndex >= 0 ? packageSteps[rootIndex + 1] : undefined;
  const packageSpineIndex =
    spineStep && spineStep.index > 0 && spineStep.index % 2 === 0
      ? Math.floor(spineStep.index / 2) - 1
      : undefined;
  const idrefHint = spineStep?.idAssertion;
  const characterOffset = contentPath ? parseCharacterOffset(contentPath) : undefined;

  return {
    packageSpineIndex,
    idrefHint,
    characterOffset
  };
}
