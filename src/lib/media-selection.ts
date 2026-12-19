export function toggleMediaSelection(selected: string[], paths: string[], checked: boolean): string[] {
  const next = new Set(selected);
  for (const path of paths) {
    if (checked) next.add(path);
    else next.delete(path);
  }
  return [...next];
}

export async function deleteSelectedMedia(
  paths: string[],
  remove: (path: string) => Promise<{ ok: boolean }>,
): Promise<{ deleted: string[]; failed: string[] }> {
  const deleted: string[] = [];
  const failed: string[] = [];
  for (const path of new Set(paths)) {
    try {
      const result = await remove(path);
      (result.ok ? deleted : failed).push(path);
    } catch {
      failed.push(path);
    }
  }
  return { deleted, failed };
}