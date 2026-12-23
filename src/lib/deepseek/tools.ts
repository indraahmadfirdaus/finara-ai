import type OpenAI from 'openai'
import { z } from 'zod'
import { navigation, writeSchemas } from '../chat/operations.ts'
import { readSchemas } from '../chat/financialReads.ts'

const schemas = { ...writeSchemas, ...readSchemas, navigate_to: z.strictObject({ page: navigation }) }
const descriptions: Record<keyof typeof schemas, string> = {
  add_transaction: 'Usulkan satu transaksi nyata dengan rupiah bulat. Gunakan satu panggilan per item.',
  update_transaction: 'Koreksi transaksi memakai ID dari hasil pencarian terbaru.',
  delete_transaction: 'Siapkan penghapusan satu transaksi dengan ID yang sudah ditemukan.',
  set_budget: 'Tetapkan anggaran pengeluaran untuk kategori dan bulan WIB.',
  add_goal: 'Buat tujuan tabungan.',
  deposit_goal: 'Tambah saldo tujuan tabungan berdasarkan ID dari get_goals.',
  add_debt: 'Catat utang (owe) atau piutang (lent).',
  settle_debt: 'Siapkan pelunasan satu utang/piutang aktif berdasarkan ID dari get_debts.',
  add_asset: 'Catat aset dan nilainya dalam rupiah.',
  record_asset_maintenance: 'Catat perawatan untuk satu ID aset dari get_assets. Pilih kategori dari maintenance_categories. Untuk pembayaran baru isi note dan amount, serta date bila disebutkan. Untuk transaksi yang sudah ada, cari ID dengan get_transactions dan isi transaction_id saja bersama informasi aset dan kategori. Provider dan odometer opsional.',
  update_asset_value: 'Perbarui nilai aset dengan ID dari get_assets.',
  delete_asset: 'Siapkan penghapusan satu aset dengan ID dari get_assets.',
  remember_category: 'Simpan aturan kategori untuk deskripsi persis setelah user meminta preferensi permanen.',
  undo_transaction: 'Siapkan pembatalan operasi transaksi menggunakan ID operasi dari get_transaction_operations.',
  get_transactions: 'Cari transaksi aktif dengan deskripsi literal, nominal, kategori, jenis, periode atau batas tanggal inklusif.',
  get_summary: 'Hitung pemasukan, pengeluaran dan saldo menggunakan data aktif.',
  get_budgets: 'Baca anggaran dan penggunaan pada bulan yang diminta.',
  get_goals: 'Baca target dan progres tabungan.',
  get_debts: 'Baca utang (owe) dan piutang (lent).',
  get_assets: 'Baca aset dan nilainya. Total kekayaan bersih memerlukan daftar tanpa filter.',
  get_asset_maintenance: 'Baca total perawatan tercatat, info pembelian dan riwayat terbaru untuk satu ID aset dari get_assets.',
  get_insights: 'Bandingkan arus kas dan pengeluaran per kategori dengan periode sebelumnya.',
  get_transaction_operations: 'Baca ID operasi transaksi terbaru dari sesi ini untuk undo.',
  simulate_savings: 'Hitung estimasi bulan untuk target tabungan tanpa perubahan data.',
  navigate_to: 'Buka halaman Finara yang diminta.',
}

export const tools: OpenAI.Chat.ChatCompletionTool[] = Object.entries(schemas).map(([name, schema]) => {
  const parameters = z.toJSONSchema(schema)
  delete parameters.$schema
  return { type: 'function', function: { name, description: descriptions[name as keyof typeof schemas], parameters } }
})
