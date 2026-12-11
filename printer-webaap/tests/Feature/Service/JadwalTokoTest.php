<?php

use App\Models\JamOperasional;
use App\Models\PengaturanToko;
use App\Service\JadwalToko;
use Carbon\Carbon;

function cekJadwal(PengaturanToko $pengaturan, string $tanggalAmbil): ?string
{
    return (new JadwalToko())->cek($pengaturan, $tanggalAmbil);
}

test('menolak order saat status_buka toko mati', function () {
    $pengaturan = tokoDenganJadwal(statusBuka: false);

    $pesan = cekJadwal($pengaturan, '2026-10-29T10:00:00+07:00');

    expect($pesan)->toContain('Toko sedang tutup');
});

test('menerima order saat toko buka dan jam sesuai jam operasional', function () {
    $pengaturan = tokoDenganJadwal();
    $kamis = hariKamis();

    $pesan = cekJadwal($pengaturan, $kamis->toIso8601String());

    expect($pesan)->toBeNull();
});

test('menolak jam sebelum toko buka', function () {
    $pengaturan = tokoDenganJadwal();

    $pesan = cekJadwal($pengaturan, '2026-10-29T07:30:00+07:00');

    expect($pesan)->toContain('di luar jam operasional')
        ->and($pesan)->toContain('08:00 - 17:00');
});

test('menolak jam setelah toko tutup', function () {
    $pengaturan = tokoDenganJadwal();

    $pesan = cekJadwal($pengaturan, '2026-10-29T17:30:00+07:00');

    expect($pesan)->toContain('di luar jam operasional');
});

test('menerima tepat saat jam buka dan jam tutup', function () {
    $pengaturan = tokoDenganJadwal();

    expect(cekJadwal($pengaturan, '2026-10-29T08:00:00+07:00'))->toBeNull()
        ->and(cekJadwal($pengaturan, '2026-10-29T17:00:00+07:00'))->toBeNull();
});

test('menolak hari yang ditandai tidak dibuka', function () {
    $kamis = hariKamis();
    $pengaturan = tokoDenganJadwal([$kamis->dayOfWeekIso => ['apakah_dibuka' => false]]);

    $pesan = cekJadwal($pengaturan, $kamis->toIso8601String());

    expect($pesan)->toContain('Toko tutup pada hari Kamis');
});

test('menolak hari yang tidak punya baris jam operasional', function () {
    $kamis = hariKamis();
    $pengaturan = tokoDenganJadwal();

    JamOperasional::where('nomor_hari', $kamis->dayOfWeekIso)->delete();

    $pesan = cekJadwal($pengaturan, $kamis->toIso8601String());

    expect($pesan)->toContain('Toko tidak buka pada hari Kamis');
});

test('menerima jam operasional yang lewat tengah malam', function () {
    $kamis = hariKamis();
    $pengaturan = tokoDenganJadwal([
        $kamis->dayOfWeekIso => ['waktu_buka' => '20:00:00', 'waktu_tutup' => '02:00:00'],
    ]);

    expect(cekJadwal($pengaturan, '2026-10-29T23:00:00+07:00'))->toBeNull()
        ->and(cekJadwal($pengaturan, '2026-10-29T01:00:00+07:00'))->toBeNull()
        ->and(cekJadwal($pengaturan, '2026-10-29T03:00:00+07:00'))->toContain('di luar jam operasional');
});

test('memakai jam lokal dari offset yang dikirim browser', function () {
    $pengaturan = tokoDenganJadwal();

    // 08:30 WIB masih di dalam 08:00-17:00 (kalau salah dikonversi ke UTC jadi 01:30 -> ditolak)
    expect(cekJadwal($pengaturan, '2026-10-29T08:30:00+07:00'))->toBeNull()
        ->and(cekJadwal($pengaturan, '2026-10-29T07:30:00+07:00'))->toContain('di luar jam operasional');
});

test('hanya mengikuti status_buka kalau jam operasional belum diatur', function () {
    $pengaturan = PengaturanToko::factory()->create(['id' => 1, 'status_buka' => true]);

    expect(cekJadwal($pengaturan, '2026-10-29T03:00:00+07:00'))->toBeNull();
});

test('menolak tanggal yang formatnya tidak dikenali', function () {
    $pengaturan = tokoDenganJadwal();

    expect(cekJadwal($pengaturan, 'besok pagi'))->toContain('tidak dikenali');
});

test('ringkasan memakai 5 jam dari sekarang sebagai batas minimal', function () {
    $pengaturan = tokoDenganJadwal();

    $this->travelTo(Carbon::parse('2026-12-11 10:00:00', 'Asia/Jakarta'));

    $ringkasan = (new JadwalToko())->ringkasan($pengaturan);
    $nomorHari = Carbon::parse('2026-12-11 10:00:00', 'Asia/Jakarta')->dayOfWeekIso;

    expect($ringkasan['tanggal_min'])->toBe('2026-12-11')
        ->and($ringkasan['pukul_min'])->toBe('15:00')
        ->and($ringkasan['tanggal_default'])->toBe('2026-12-11')
        ->and($ringkasan['pukul_default'])->toBe('15:00')
        ->and($ringkasan['minimum_jam'])->toBe(5)
        ->and($ringkasan['zona_offset'])->toBe('+07:00')
        ->and($ringkasan['hari'][$nomorHari]['buka'])->toBe('08:00')
        ->and($ringkasan['hari'][$nomorHari]['tutup'])->toBe('17:00');
});

test('ringkasan tidak memberi nilai awal kalau 5 jam lagi toko tutup', function () {
    $pengaturan = tokoDenganJadwal();

    $this->travelTo(Carbon::parse('2026-12-11 14:00:00', 'Asia/Jakarta'));

    $ringkasan = (new JadwalToko())->ringkasan($pengaturan);

    expect($ringkasan['tanggal_min'])->toBe('2026-12-11')
        ->and($ringkasan['pukul_min'])->toBe('19:00')
        ->and($ringkasan['tanggal_default'])->toBeNull()
        ->and($ringkasan['pukul_default'])->toBeNull();
});

test('upload ditolak saat toko tutup sekarang', function () {
    $pengaturan = tokoDenganJadwal();

    $this->travelTo(Carbon::parse('2026-12-11 19:00:00', 'Asia/Jakarta'));

    expect((new JadwalToko())->pesanTutupUpload($pengaturan, 'kilat-langsung'))
        ->toContain('di luar jam operasional');
});

test('upload terjadwal ditolak kalau 5 jam lagi toko tutup', function () {
    $pengaturan = tokoDenganJadwal();

    $this->travelTo(Carbon::parse('2026-12-11 14:00:00', 'Asia/Jakarta'));

    $pesan = (new JadwalToko())->pesanTutupUpload($pengaturan, 'terjadwal');

    expect($pesan)->toContain('5 jam dari sekarang')
        ->and($pesan)->toContain('19:00');
});

test('upload kilat tetap boleh walau 5 jam lagi toko tutup', function () {
    $pengaturan = tokoDenganJadwal();

    $this->travelTo(Carbon::parse('2026-12-11 14:00:00', 'Asia/Jakarta'));

    expect((new JadwalToko())->pesanTutupUpload($pengaturan, 'kilat-edit'))->toBeNull();
});

test('upload ditolak saat saklar status_buka toko mati', function () {
    $pengaturan = tokoDenganJadwal(statusBuka: false);

    $this->travelTo(Carbon::parse('2026-12-11 10:00:00', 'Asia/Jakarta'));

    expect((new JadwalToko())->pesanTutupUpload($pengaturan, 'terjadwal'))
        ->toContain('Toko sedang tutup');
});
