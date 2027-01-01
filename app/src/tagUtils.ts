/** Trims tag names, drops empties, and removes case-insensitive duplicates while keeping order. */
export function normalizeTags(names: string[]): string[] {
  const out: string[] = [];
  for (const raw of names) {
    const name = raw.trim();
    if (name && !out.some((n) => n.toLowerCase() === name.toLowerCase())) out.push(name);
  }
  return out;
}
