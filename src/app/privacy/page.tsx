import type { Metadata } from 'next'
import PageTransition from '@/components/layout/PageTransition'
import PublicHeader from '@/components/layout/PublicHeader'

export const metadata: Metadata = {
  title: 'Kebijakan Privasi',
  description: 'Cara Finara menggunakan, menyimpan, dan melindungi data pribadi.',
  alternates: { canonical: 'https://usefinara.com/privacy' },
}

const contact = 'indraaahmadfirdaus@gmail.com'

export default function PrivacyPage() {
  return (
    <div className="public-page">
      <PublicHeader />
      <PageTransition>
        <main className="mx-auto max-w-2xl py-10 sm:py-14">
          <article className="space-y-8 leading-relaxed text-[var(--text-secondary)] [&_h2]:mb-3 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-[var(--text-primary)] [&_section]:space-y-3">
            <header className="space-y-3">
              <h1 className="text-4xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-5xl">Kebijakan Privasi Finara</h1>
              <p className="text-sm">Berlaku sejak <time dateTime="2026-12-23">23 Desember 2026</time></p>
              <p>Finara adalah aplikasi pencatatan keuangan pribadi di usefinara.com yang dikelola oleh Indra Akhmad Firdhaus.</p>
            </header>

            <section>
              <h2>Data yang kami gunakan</h2>
              <ul className="list-disc space-y-3 pl-5">
                <li><strong>Akun Google.</strong> Saat kamu masuk dengan Google, Finara menerima pengenal akun, alamat email, nama, dan foto profil jika tersedia. Kami menggunakannya untuk menangani login, menghubungkan catatan dengan akun yang tepat, dan menampilkan profil. Finara tidak meminta akses ke pesan Gmail, Google Drive, kontak, atau kalender Google.</li>
                <li><strong>Catatan keuangan.</strong> Finara menyimpan informasi yang kamu masukkan, seperti tanggal, nominal, kategori, dan catatan transaksi, serta anggaran, target, aset, utang, dan piutang. Informasi ini digunakan untuk menampilkan catatan dan menghitung ringkasan keuanganmu.</li>
                <li><strong>Percakapan dan struk.</strong> Finara menyimpan pesan dan tanggapan di riwayat chat. Saat kamu memindai struk, gambar dibaca di browser. Nama file dan teks hasil pemindaian dapat dikirim sebagai bagian dari pesan. File gambar asli tetap di browser dalam alur ini.</li>
                <li><strong>Data teknis.</strong> Finara memakai cookie untuk sesi login dan penyimpanan browser untuk sesi chat, pemulihan pesan, dan preferensi tampilan. Layanan hosting dan autentikasi dapat memproses informasi permintaan, seperti alamat IP dan waktu akses.</li>
              </ul>
            </section>

            <section>
              <h2>Layanan yang memproses data</h2>
              <p>Google menangani proses masuk. Supabase mengelola autentikasi dan menyimpan profil, catatan, riwayat, serta insight. Vercel menjalankan situs dan menerima permintaan ke aplikasi.</p>
              <p>DeepSeek memproses pesan serta konteks keuangan untuk menghasilkan tanggapan dan insight. Konteks ini dapat mencakup riwayat chat, teks struk, dan ringkasan transaksi, anggaran, target, atau utang. Fitur AI tidak mengambil email, nama, atau foto dari profil Google. Informasi yang kamu masukkan sendiri ke chat dapat ikut diproses oleh DeepSeek.</p>
            </section>

            <section>
              <h2>Penyimpanan dan penghapusan</h2>
              <p>Catatan dan riwayat disimpan bersama akun agar bisa kamu buka kembali. Finara saat ini tidak menghapus catatan hanya karena akun tidak digunakan. Pada sebagian fitur, tombol hapus mengeluarkan catatan dari tampilan dengan menandainya sebagai terhapus di sistem. Catatan yang ditandai itu masih dapat tersimpan di sistem.</p>
              <p>Untuk meminta penghapusan akun beserta data terkait, kirim email ke alamat di bawah. Kami dapat memverifikasi bahwa kamu pemilik akun sebelum menangani permintaan. Data yang wajib disimpan berdasarkan hukum dapat ditahan sesuai kewajiban yang berlaku.</p>
            </section>

            <section>
              <h2>Pilihan dan kontak</h2>
              <p>Kamu dapat meminta akses atau salinan data, koreksi, penghapusan, atau keterangan tentang pemrosesan data dengan menghubungi <a className="break-words underline underline-offset-4" href={`mailto:${contact}`}>{contact}</a>. Sebutkan email yang terkait dengan akun Finara dan permintaanmu. Simpan kata sandi dan kode masuk untuk dirimu sendiri.</p>
              <p>Kamu juga dapat mencabut akses Finara melalui pengaturan akun Google. Untuk meminta penghapusan data yang telah disimpan Finara, hubungi kami melalui email.</p>
            </section>
          </article>
        </main>
      </PageTransition>
    </div>
  )
}
