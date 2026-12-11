<?php

namespace App\Service;

use App\Models\JamOperasional;
use App\Models\PengaturanToko;
use Carbon\Carbon;
use Carbon\CarbonInterface;
use Illuminate\Support\Collection;

/**
 * Pengecekan jadwal toko terhadap pengaturan toko:
 * - pengaturan_toko.status_buka : saklar toko sedang menerima order atau tidak
 * - jam_operasional             : hari apa & jam berapa toko buka
 */
class JadwalToko
{
    /** 1 = Senin ... 7 = Minggu (sama dengan jam_operasional.nomor_hari). */
    public const NAMA_HARI = [
        1 => 'Senin',
        2 => 'Selasa',
        3 => 'Rabu',
        4 => 'Kamis',
        5 => 'Jumat',
        6 => 'Sabtu',
        7 => 'Minggu',
    ];

    /**
     * Pengaturan toko yang dipakai halaman customer.
     *
     * Aplikasi ini pada dasarnya satu toko (baris id 1). Kalau barisnya tidak
     * ada (mis. belum pernah diatur), query pertama dipakai sebagai cadangan.
     */
    public function pengaturan(): ?PengaturanToko
    {
        return PengaturanToko::find(1) ?? PengaturanToko::query()->orderBy('id')->first();
    }

    /**
     * Semua baris jam operasional milik satu pengaturan, di-key nomor_hari.
     *
     * @return Collection<int, JamOperasional>
     */
    public function jadwal(PengaturanToko $pengaturan): Collection
    {
        return JamOperasional::where('id_pengaturan', $pengaturan->id)
            ->orderBy('nomor_hari')
            ->get()
            ->keyBy('nomor_hari');
    }

    /**
     * Cek `tanggal_ambil` dari request (ISO 8601, contoh: 2026-10-29T14:30:00+07:00).
     *
     * Jam yang dipakai adalah jam lokal pada string yang dikirim browser (yang juga
     * tampil di formulir), bukan dikonversi ke timezone server.
     *
     * @return string|null pesan penolakan, atau null kalau jadwal boleh dipakai
     */
    public function cek(PengaturanToko $pengaturan, string $tanggalAmbil): ?string
    {
        $waktu = $this->parse($tanggalAmbil);

        if ($waktu === null) {
            return 'Jadwal pengambilan tidak dikenali. Silakan pilih tanggal dan pukul lagi.';
        }

        return $this->cekWaktu($pengaturan, $waktu);
    }

    /**
     * Cek satu titik waktu (bukan string) terhadap status buka & jam operasional.
     *
     * @return string|null pesan penolakan, atau null kalau toko menerima order
     */
    public function cekWaktu(PengaturanToko $pengaturan, CarbonInterface $waktu, ?Collection $jadwal = null): ?string
    {
        // status_buka null = belum pernah diatur, anggap buka supaya order tidak ikut terkunci
        if ($pengaturan->status_buka !== null && ! $pengaturan->status_buka) {
            return 'Toko sedang tutup. Permintaan order ditolak, silakan coba lagi saat toko buka.';
        }

        $jadwal ??= $this->jadwal($pengaturan);

        // jam operasional belum diatur sama sekali: cukup ikuti status_buka
        if ($jadwal->isEmpty()) {
            return null;
        }

        return $this->cocokJadwal($jadwal, $waktu);
    }

    /**
     * Alasan upload file tidak boleh dilakukan, atau null kalau boleh.
     *
     * - Semua layanan: toko harus buka pada saat upload.
     * - Terjadwal: toko juga harus buka 5 jam kemudian, karena itu waktu
     *   pengambilan paling cepat yang bisa dipilih di formulir.
     */
    public function pesanTutupUpload(
        ?PengaturanToko $pengaturan,
        string $layanan,
        ?CarbonInterface $sekarang = null
    ): ?string {
        if ($pengaturan === null) {
            return null;
        }

        $sekarang ??= Carbon::now();

        if ($pengaturan->status_buka !== null && ! $pengaturan->status_buka) {
            return 'Toko sedang tutup. Upload file hanya bisa dilakukan saat toko buka.';
        }

        $jadwal = $this->jadwal($pengaturan);

        // jam operasional belum diatur: cukup status_buka
        if ($jadwal->isEmpty()) {
            return null;
        }

        if (($alasan = $this->alasanTutup($jadwal, $sekarang)) !== null) {
            return 'Upload belum bisa dilakukan karena ' . $alasan
                . '. Silakan coba lagi saat toko buka.';
        }

        if ($layanan === 'terjadwal') {
            $ambil = $sekarang->copy()->addHours(5);

            if (($alasan = $this->alasanTutup($jadwal, $ambil)) !== null) {
                return 'Upload cetak terjadwal belum bisa dilakukan karena pengambilan paling cepat '
                    . 'adalah 5 jam dari sekarang (pukul ' . $ambil->format('H:i') . '), dan pada jam itu '
                    . $alasan . '. Silakan coba lagi saat toko buka.';
            }
        }

        return null;
    }

    /**
     * Ringkasan jadwal untuk formulir: batas minimal 5 jam dari sekarang,
     * nilai awal tanggal/pukul, dan jam operasional tiap hari.
     *
     * @return array<string, mixed>
     */
    public function ringkasan(?PengaturanToko $pengaturan = null, ?CarbonInterface $sekarang = null): array
    {
        $pengaturan ??= $this->pengaturan();
        $sekarang ??= Carbon::now();
        $palingCepat = $sekarang->copy()->addHours(5);

        $jadwal = $pengaturan ? $this->jadwal($pengaturan) : collect();
        $hari = [];

        foreach ($jadwal as $nomor => $baris) {
            $hari[(int) $nomor] = [
                'nama' => $baris->hari ?: (self::NAMA_HARI[$nomor] ?? ''),
                'dibuka' => (bool) $baris->apakah_dibuka,
                'buka' => $baris->waktu_buka ? substr($baris->waktu_buka, 0, 5) : null,
                'tutup' => $baris->waktu_tutup ? substr($baris->waktu_tutup, 0, 5) : null,
            ];
        }

        // Nilai awal hanya dipakai kalau pukul 5 jam dari sekarang memang jam buka.
        $bolehDefault = $jadwal->isEmpty() || $this->alasanTutup($jadwal, $palingCepat) === null;

        return [
            'status_buka' => $pengaturan === null || $pengaturan->status_buka !== false,
            'zona' => config('app.timezone'),
            'zona_offset' => $sekarang->format('P'),
            'sekarang' => $sekarang->toIso8601String(),
            'minimum_jam' => 5,
            'tanggal_min' => $palingCepat->format('Y-m-d'),
            'pukul_min' => $palingCepat->format('H:i'),
            'tanggal_default' => $bolehDefault ? $palingCepat->format('Y-m-d') : null,
            'pukul_default' => $bolehDefault ? $palingCepat->format('H:i') : null,
            'hari' => $hari,
        ];
    }

    /**
     * Cocokkan waktu pengambilan dengan jam operasional yang tersimpan.
     *
     * @param  Collection<int, JamOperasional>  $jadwal  semua baris jam_operasional milik toko
     * @return string|null pesan penolakan, atau null kalau sesuai jadwal
     */
    public function cocokJadwal(Collection $jadwal, CarbonInterface $waktu): ?string
    {
        $nomorHari = $waktu->dayOfWeekIso;
        $namaHari = self::NAMA_HARI[$nomorHari] ?? $waktu->translatedFormat('l');
        $hari = $jadwal->firstWhere('nomor_hari', $nomorHari);

        if ($hari === null) {
            return "Toko tidak buka pada hari {$namaHari}. Silakan pilih hari lain.";
        }

        if (! $hari->apakah_dibuka) {
            return "Toko tutup pada hari {$namaHari}. Silakan pilih hari lain.";
        }

        $buka = $this->jamKeDetik($hari->waktu_buka);
        $tutup = $this->jamKeDetik($hari->waktu_tutup);
        $diminta = $waktu->hour * 3600 + $waktu->minute * 60 + $waktu->second;

        if (! $this->didalamJamOperasional($buka, $tutup, $diminta)) {
            return "Pukul {$waktu->format('H:i')} di luar jam operasional toko hari {$namaHari} "
                . "({$this->rentangJam($hari->waktu_buka, $hari->waktu_tutup)}).";
        }

        return null;
    }

    /**
     * Alasan satu waktu berada di luar jam operasional, tanpa kalimat
     * "silakan pilih hari lain" supaya bisa dirangkai ke pesan upload.
     *
     * @param  Collection<int, JamOperasional>  $jadwal
     */
    private function alasanTutup(Collection $jadwal, CarbonInterface $waktu): ?string
    {
        $nomorHari = $waktu->dayOfWeekIso;
        $namaHari = self::NAMA_HARI[$nomorHari] ?? $waktu->translatedFormat('l');
        $hari = $jadwal->firstWhere('nomor_hari', $nomorHari);

        if ($hari === null) {
            return "toko tidak buka pada hari {$namaHari}";
        }

        if (! $hari->apakah_dibuka) {
            return "toko tutup pada hari {$namaHari}";
        }

        $buka = $this->jamKeDetik($hari->waktu_buka);
        $tutup = $this->jamKeDetik($hari->waktu_tutup);
        $diminta = $waktu->hour * 3600 + $waktu->minute * 60 + $waktu->second;

        if (! $this->didalamJamOperasional($buka, $tutup, $diminta)) {
            return 'pukul ' . $waktu->format('H:i') . ' sudah di luar jam operasional '
                . "({$this->rentangJam($hari->waktu_buka, $hari->waktu_tutup)})";
        }

        return null;
    }

    /**
     * null = sisi itu tidak dibatasi. Jam tutup lebih kecil dari jam buka berarti
     * lewat tengah malam (contoh 20:00 - 02:00). Jam buka sama dengan jam tutup = buka 24 jam.
     */
    private function didalamJamOperasional(?int $buka, ?int $tutup, int $diminta): bool
    {
        if ($buka === null && $tutup === null) {
            return true;
        }

        if ($buka === null) {
            return $diminta <= $tutup;
        }

        if ($tutup === null) {
            return $diminta >= $buka;
        }

        if ($buka === $tutup) {
            return true;
        }

        if ($buka < $tutup) {
            return $diminta >= $buka && $diminta <= $tutup;
        }

        return $diminta >= $buka || $diminta <= $tutup;
    }

    /** "08:00:00" -> 28800 */
    private function jamKeDetik(?string $jam): ?int
    {
        if ($jam === null || trim($jam) === '') {
            return null;
        }

        $bagian = array_map('intval', explode(':', $jam));

        if (count($bagian) < 2) {
            return null;
        }

        return ($bagian[0] ?? 0) * 3600 + ($bagian[1] ?? 0) * 60 + ($bagian[2] ?? 0);
    }

    private function rentangJam(?string $buka, ?string $tutup): string
    {
        $awal = $buka !== null && $buka !== '' ? substr($buka, 0, 5) : 'tanpa batas';
        $akhir = $tutup !== null && $tutup !== '' ? substr($tutup, 0, 5) : 'tanpa batas';

        return "{$awal} - {$akhir}";
    }

    private function parse(string $tanggalAmbil): ?CarbonInterface
    {
        try {
            $waktu = Carbon::createFromFormat('Y-m-d\TH:i:sP', trim($tanggalAmbil));
        } catch (\Throwable) {
            return null;
        }

        return $waktu instanceof CarbonInterface ? $waktu : null;
    }
}
