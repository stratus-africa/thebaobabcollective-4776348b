export function toggleMediaSelection(
  selected: string[],
  paths: string[],
  checked: boolean,
): string[] {
  const next = new Set(selected);
  for (const path of paths) {
    if (checked) next.add(path);
    else next.delete(path);
  }
  return [...next];
}
