export function parseRegex(input: string): RegExp | null {
  const value = input.trim();
  if (!value) return null;
  if (value.startsWith('/')) {
    const end = value.lastIndexOf('/');
    if (end > 0) return new RegExp(value.slice(1, end), value.slice(end + 1));
  }
  return new RegExp(value);
}
export function matchesWorkspace(pattern: string, workspaceId: string): boolean {
  return parseRegex(pattern)?.test(workspaceId) ?? false;
}
