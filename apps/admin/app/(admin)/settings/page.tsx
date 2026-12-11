import { PageHead } from '@/components/PageHead';
import { SettingsEditor } from '@/components/SettingsEditor';
import { serverClient } from '@/lib/supabase/server';

export const metadata = { title: 'ตั้งค่า' };

export default async function Settings() {
  const supabase = await serverClient();
  const { data } = await supabase.from('settings').select('show_played').maybeSingle();
  return (<><PageHead title="ตั้งค่าการแสดงผล" /><SettingsEditor showPlayed={data?.show_played ?? true} /></>);
}
