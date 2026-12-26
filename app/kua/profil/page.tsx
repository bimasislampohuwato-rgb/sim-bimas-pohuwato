import { redirect } from 'next/navigation';

export default function KuaProfilRedirectPage() {
  // Satu pintu manajemen Profil Kantor (Kemenag Kabupaten & seluruh KUA)
  redirect('/admin/master?section=profil_kantor');
}
