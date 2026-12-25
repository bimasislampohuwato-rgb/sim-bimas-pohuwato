'use server';

import { randomBytes } from 'node:crypto';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { requireServerAdmin, requireServerSuperAdmin } from '@/lib/auth/api-auth';
import { formatNipEmail } from '@/lib/auth/roles';
import { recordAuditLog } from '@/app/admin/pengaturan/_actions/system-controls';

function generateTemporaryPassword(): string {
  // Menghasilkan kata sandi acak sementara yang cukup kuat dan mudah dibagikan
  return `Km#${randomBytes(6).toString('base64url')}9!`;
}

// 1. Ambil daftar pegawai yang belum punya akun login di tabel profiles
export async function getPegawaiTanpaAkun() {
  const auth = await requireServerAdmin();
  if ('error' in auth) return { success: false, message: auth.error, data: [] };

  try {
    const { data: pegawaiList, error: pegError } = await supabaseAdmin.from('pegawai').select('*');
    if (pegError) throw pegError;

    const { data: profilesList, error: profError } = await supabaseAdmin.from('profiles').select('nip, email');
    if (profError) throw profError;

    const existingNips = new Set(profilesList?.map((p) => p.nip).filter(Boolean));
    const existingEmails = new Set(profilesList?.map((p) => p.email).filter(Boolean));

    const tanpaAkun =
      pegawaiList?.filter((peg) => {
        const nip = peg.nip;
        return nip && !existingNips.has(nip) && !existingEmails.has(nip);
      }) || [];

    return { success: true, data: tanpaAkun };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal mengambil daftar pegawai tanpa akun.';
    return { success: false, message };
  }
}

// 2. Buat akun satuan
export async function createAkunPegawai(params: {
  nip: string;
  namaLengkap: string;
  jabatanAdmin?: string;
  kuaWilayah?: string;
}) {
  const auth = await requireServerSuperAdmin();
  if ('error' in auth) return { success: false, message: auth.error };

  try {
    const emailSimulasi = formatNipEmail(params.nip);
    const temporaryPassword = generateTemporaryPassword();
    const jabatanNormalized = params.jabatanAdmin || null;
    const kuaNormalized = jabatanNormalized === 'admin_kua' ? params.kuaWilayah || null : null;

    const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
      email: emailSimulasi,
      password: temporaryPassword,
      email_confirm: true,
      user_metadata: {
        nama_lengkap: params.namaLengkap,
        must_change_password: true,
      },
    });

    if (authError) throw authError;
    const userId = authData.user.id;

    const { error: profError } = await supabaseAdmin.from('profiles').upsert({
      id: userId,
      email: emailSimulasi,
      nip: params.nip,
      nama_lengkap: params.namaLengkap,
      role: 'pegawai',
      jabatan_admin: jabatanNormalized,
      kua_wilayah: kuaNormalized,
    });

    if (profError) throw profError;

    await recordAuditLog({
      actorEmail: auth.user.email || auth.user.id,
      actorRole: auth.user.role || 'super_admin',
      action: 'Membuat Akun Pegawai',
      category: 'USER_MGMT',
      details: `NIP: ${params.nip} | Nama: ${params.namaLengkap} | Jabatan Admin: ${jabatanNormalized || 'Tidak ada'}`,
    });

    return {
      success: true,
      temporaryPassword,
      message: `Akun untuk ${params.namaLengkap} berhasil dibuat. Kata sandi sementara: ${temporaryPassword} (wajib segera diganti saat login pertama).`,
    };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal membuat akun pegawai.';
    return { success: false, message };
  }
}

// 3. BUAT AKUN MASSAL OTOMATIS
export async function createAkunMassalPegawai() {
  const auth = await requireServerSuperAdmin();
  if ('error' in auth) return { success: false, message: auth.error };

  try {
    const resTanpaAkun = await getPegawaiTanpaAkun();
    if (!resTanpaAkun.success || !resTanpaAkun.data || resTanpaAkun.data.length === 0) {
      return { success: false, message: 'Tidak ada pegawai yang belum memiliki akun.' };
    }

    const pegawaiList = resTanpaAkun.data;
    const createdAccounts: Array<{ nip: string; nama: string; temporaryPassword: string }> = [];

    for (const peg of pegawaiList) {
      const nip = peg.nip;
      const nama = peg.nama_lengkap || peg.nama_tanpa_gelar || 'Pegawai Kemenag';
      if (!nip) continue;

      const emailSimulasi = formatNipEmail(nip);
      const temporaryPassword = generateTemporaryPassword();

      const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
        email: emailSimulasi,
        password: temporaryPassword,
        email_confirm: true,
        user_metadata: {
          nama_lengkap: nama,
          must_change_password: true,
        },
      });

      if (!authError && authData.user) {
        const userId = authData.user.id;
        await supabaseAdmin.from('profiles').upsert({
          id: userId,
          email: emailSimulasi,
          nip: nip,
          nama_lengkap: nama,
          role: 'pegawai',
          jabatan_admin: null,
          kua_wilayah: null,
        });
        createdAccounts.push({ nip, nama, temporaryPassword });
      }
    }

    await recordAuditLog({
      actorEmail: auth.user.email || auth.user.id,
      actorRole: auth.user.role || 'super_admin',
      action: 'Membuat Akun Pegawai Massal',
      category: 'USER_MGMT',
      details: `Jumlah akun baru dibuat: ${createdAccounts.length} akun`,
    });

    return {
      success: true,
      createdAccounts,
      message: `Berhasil membuat ${createdAccounts.length} akun login pegawai secara massal dengan kata sandi sementara unik.`,
    };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal membuat akun massal.';
    return { success: false, message };
  }
}

// 4. Update Role / Jabatan Admin
export async function updateRolePegawai(params: {
  userId: string;
  namaLengkap: string;
  jabatanAdmin?: string;
  kuaWilayah?: string;
}) {
  const auth = await requireServerSuperAdmin();
  if ('error' in auth) return { success: false, message: auth.error };

  try {
    const jabatanNormalized = params.jabatanAdmin || null;
    const kuaNormalized = jabatanNormalized === 'admin_kua' ? params.kuaWilayah || null : null;

    const { data, error } = await supabaseAdmin
      .from('profiles')
      .update({
        nama_lengkap: params.namaLengkap,
        jabatan_admin: jabatanNormalized,
        kua_wilayah: kuaNormalized,
      })
      .eq('id', params.userId)
      .select()
      .single();

    if (error) throw error;

    await recordAuditLog({
      actorEmail: auth.user.email || auth.user.id,
      actorRole: auth.user.role || 'super_admin',
      action: 'Mengubah Hak Akses Pengguna',
      category: 'USER_MGMT',
      details: `Nama: ${params.namaLengkap} | Jabatan Admin: ${jabatanNormalized || 'Pegawai Biasa'}${kuaNormalized ? ` (${kuaNormalized})` : ''}`,
    });

    return { success: true, message: 'Hak akses berhasil diperbarui.', data };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal memperbarui hak akses.';
    return { success: false, message };
  }
}

// 5. Reset Password Satuan
export async function resetPasswordSingle(userId: string) {
  const auth = await requireServerSuperAdmin();
  if ('error' in auth) return { success: false, message: auth.error };

  try {
    const { data: targetProfile } = await supabaseAdmin
      .from('profiles')
      .select('role')
      .eq('id', userId)
      .single();

    if (targetProfile?.role === 'super_admin' && auth.user.id !== userId) {
      return { success: false, message: 'Forbidden: tidak dapat mereset kata sandi super admin lain.' };
    }

    const temporaryPassword = generateTemporaryPassword();
    const { error } = await supabaseAdmin.auth.admin.updateUserById(userId, {
      password: temporaryPassword,
      user_metadata: { must_change_password: true },
    });
    if (error) throw error;

    await recordAuditLog({
      actorEmail: auth.user.email || auth.user.id,
      actorRole: auth.user.role || 'super_admin',
      action: 'Reset Kata Sandi Satuan',
      category: 'SECURITY',
      details: `User ID: ${userId}`,
    });

    return {
      success: true,
      temporaryPassword,
      message: `Kata sandi berhasil direset ke sandi sementara: ${temporaryPassword} (wajib segera diganti pengguna).`,
    };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal mereset kata sandi.';
    return { success: false, message };
  }
}

// 6. Reset Password Massal
export async function resetPasswordMassal() {
  const auth = await requireServerSuperAdmin();
  if ('error' in auth) return { success: false, message: auth.error };

  try {
    const { data: profiles, error: profError } = await supabaseAdmin.from('profiles').select('id, nip, role');
    if (profError) throw profError;

    const resetResults: Array<{ id: string; nip: string | null; temporaryPassword: string }> = [];
    for (const p of profiles || []) {
      if (p.role === 'super_admin') continue;
      const temporaryPassword = generateTemporaryPassword();
      const { error } = await supabaseAdmin.auth.admin.updateUserById(p.id, {
        password: temporaryPassword,
        user_metadata: { must_change_password: true },
      });
      if (!error) {
        resetResults.push({ id: p.id, nip: p.nip ?? null, temporaryPassword });
      }
    }

    await recordAuditLog({
      actorEmail: auth.user.email || auth.user.id,
      actorRole: auth.user.role || 'super_admin',
      action: 'Reset Kata Sandi Massal',
      category: 'SECURITY',
      details: `Jumlah akun direset: ${resetResults.length} akun`,
    });

    return {
      success: true,
      resetResults,
      message: `Berhasil mereset kata sandi untuk ${resetResults.length} akun pengguna dengan sandi sementara unik.`,
    };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal mereset kata sandi massal.';
    return { success: false, message };
  }
}

// 7. Hapus Akun User
export async function deleteAkunUser(userId: string) {
  const auth = await requireServerSuperAdmin();
  if ('error' in auth) return { success: false, message: auth.error };

  try {
    if (auth.user.id === userId) {
      return { success: false, message: 'Tidak dapat menghapus akun sendiri.' };
    }

    const { data: targetProfile } = await supabaseAdmin
      .from('profiles')
      .select('role')
      .eq('id', userId)
      .single();

    if (targetProfile?.role === 'super_admin') {
      return { success: false, message: 'Forbidden: akun super admin tidak dapat dihapus.' };
    }

    const { error: authError } = await supabaseAdmin.auth.admin.deleteUser(userId);
    if (authError) throw authError;

    const { error: profError } = await supabaseAdmin.from('profiles').delete().eq('id', userId);
    if (profError) throw profError;

    await recordAuditLog({
      actorEmail: auth.user.email || auth.user.id,
      actorRole: auth.user.role || 'super_admin',
      action: 'Menghapus Akun Pengguna',
      category: 'USER_MGMT',
      details: `User ID: ${userId}`,
    });

    return { success: true, message: 'Akun login berhasil dihapus dari sistem.' };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal menghapus akun pengguna.';
    return { success: false, message };
  }
}
