// Super-admin "clear test data" helpers.

/** Word the super admin must type before any clear button works. */
export const RESET_WORD = 'ยืนยันลบ';

interface Bucket {
  list(folder: string, opts: { limit: number; offset?: number }): PromiseLike<{ data: { name: string }[] | null; error: unknown }>;
  remove(paths: string[]): PromiseLike<{ data: unknown; error: unknown }>;
}

/** Deletes every file directly under `folder` (team logos live at <seasonId>/<uuid>.webp). Returns how many went. */
export async function removeFolder(bucket: Bucket, folder: string): Promise<number> {
  let removed = 0;
  for (;;) {
    const { data, error } = await bucket.list(folder, { limit: 100 });
    if (error) throw error;
    const paths = (data ?? []).map((f) => `${folder}/${f.name}`);
    if (!paths.length) return removed;
    const res = await bucket.remove(paths);
    if (res.error) throw res.error;
    removed += paths.length;
  }
}
