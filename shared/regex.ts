export function parseRegex(input: string): RegExp | null {
  const value = input.trim();
  if (!value) return null;
  if (value.startsWith('/')) {
    const end = value.lastIndexOf('/');
    if (end > 0) return new RegExp(value.slice(1, end), value.slice(end + 1));
  }
  return new RegExp(value);
}
export function parseRegexList(input: string): RegExp[] {
  return input.split(/\r?\n/).map(parseRegex).filter((value): value is RegExp => value !== null);
}
export function matchesWorkspace(pattern: string, workspaceId: string): boolean {
  return parseRegexList(pattern).some(regex => regex.test(workspaceId));
}

export function matchesMetadata(pattern: string, metadata: Record<string, unknown>): boolean {
  const rules = parseRegexList(pattern);
  return Object.keys(metadata).some(key => rules.some(rule => { rule.lastIndex = 0; return rule.test(key); }));
}
