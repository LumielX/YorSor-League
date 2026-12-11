
/** Super-admin pages render this instead of their content for ordinary admins (RLS also refuses the data). */

export function SuperOnly() {
  return <p className="px-4 py-10 text-center text-ink-2">หน้านี้สำหรับ super admin เท่านั้น</p>;
}
