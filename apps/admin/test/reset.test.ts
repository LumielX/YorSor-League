import { describe, expect, it } from 'vitest';
import { thaiError } from '@/lib/errors';
import { removeFolder, RESET_WORD } from '@/lib/reset';

/** In-memory stand-in for supabase.storage.from(bucket), listing at most `page` files per call. */
function fakeBucket(files: string[], page = 2, failRemove = false) {
  const store = new Set(files);
  return {
    store,
    async list(folder: string, opts: { limit: number; offset?: number }) {
      const names = [...store].filter((f) => f.startsWith(`${folder}/`)).map((f) => f.slice(folder.length + 1)).sort();
      const off = opts.offset ?? 0;
      return { data: names.slice(off, off + Math.min(page, opts.limit)).map((name) => ({ name })), error: null };
    },
    async remove(paths: string[]) {
      if (failRemove) return { data: null, error: { message: 'Failed to fetch' } };
      paths.forEach((p) => store.delete(p));
      return { data: paths.map((name) => ({ name })), error: null };
    },
  };
}

describe('removeFolder (team logos of a season)', () => {
  it('removes every file under the folder across pages, nothing else', async () => {
    const b = fakeBucket(['s1/a.webp', 's1/b.webp', 's1/c.webp', 's1/d.png', 's2/keep.webp']);
    expect(await removeFolder(b, 's1')).toBe(4);
    expect([...b.store]).toEqual(['s2/keep.webp']);
  });
  it('an empty folder removes nothing', async () => {
    expect(await removeFolder(fakeBucket([]), 's1')).toBe(0);
  });
  it('a failed removal throws so the page can say the files are still there', async () => {
    await expect(removeFolder(fakeBucket(['s1/a.webp'], 2, true), 's1')).rejects.toBeTruthy();
  });
});

describe('reset errors and confirmation word', () => {
  it('maps the database refusals to Thai', () => {
    expect(thaiError({ code: 'P0001', message: 'forbidden' })).toBe('เฉพาะ super admin เท่านั้น');
    expect(thaiError({ code: 'P0001', message: 'invalid_scope' })).toBe('ไม่รู้จักประเภทการล้างข้อมูล');
  });
  it('the confirmation word is Thai and fixed', () => {
    expect(RESET_WORD).toBe('ยืนยันลบ');
  });
});

describe('removeFolder stops when nothing can be removed', () => {
  it('a remove that deletes nothing (RLS refusal or a sub-folder) ends with an error instead of looping', async () => {
    const stuck = {
      async list() { return { data: [{ name: 'a.webp' }], error: null }; },
      async remove() { return { data: [], error: null }; },
    };
    await expect(removeFolder(stuck, 's1')).rejects.toBeTruthy();
  });
});
