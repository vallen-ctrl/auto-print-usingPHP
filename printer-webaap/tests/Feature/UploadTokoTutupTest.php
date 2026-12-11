<?php

use App\Models\Order;
use Carbon\Carbon;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

/**
 * PDF satu halaman minimal yang bisa dibaca Smalot\PdfParser, dipakai untuk
 * memastikan upload yang memang boleh tetap diproses.
 */
function pdfUjiTokoTutup(): string
{
    $objek = [
        "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
        "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
        "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] >>\nendobj\n",
    ];

    $pdf = "%PDF-1.4\n";
    $offset = [];

    foreach ($objek as $i => $isi) {
        $offset[$i + 1] = strlen($pdf);
        $pdf .= $isi;
    }

    $posisiXref = strlen($pdf);

    $pdf .= "xref\n0 " . (count($objek) + 1) . "\n0000000000 65535 f \n";

    for ($i = 1; $i <= count($objek); $i++) {
        $pdf .= sprintf("%010d 00000 n \n", $offset[$i]);
    }

    return $pdf
        . "trailer\n<< /Size " . (count($objek) + 1) . " /Root 1 0 R >>\n"
        . "startxref\n{$posisiXref}\n%%EOF";
}

/** Jam yang dipakai server: Jumat, 11 Desember 2026 (jam operasional 08:00-17:00). */
function waktuToko(string $jam): void
{
    Carbon::setTestNow(Carbon::parse('2026-12-11 ' . $jam, 'Asia/Jakarta'));
}

test('halaman upload terjadwal tetap dibuka walau toko tutup sekarang', function () {
    $this->withoutVite();
    tokoDenganJadwal();
    waktuToko('19:00:00');

    // Upload terjadwal boleh kapan saja; kecocokan jadwal dicek di formulir.
    $this->get(route('upload.terjadwal'))
        ->assertOk()
        ->assertSee('Upload PDF, Cetak Sesuai Jadwal')
        ->assertDontSee('Upload belum bisa dilakukan');
});

test('halaman upload terjadwal tetap dibuka walau 5 jam lagi toko tutup', function () {
    $this->withoutVite();
    tokoDenganJadwal();
    waktuToko('14:00:00');

    $this->get(route('upload.terjadwal'))
        ->assertOk()
        ->assertSee('Upload PDF, Cetak Sesuai Jadwal')
        ->assertDontSee('Upload belum bisa dilakukan');
});

test('halaman upload kilat ditutup saat toko tutup sekarang', function () {
    $this->withoutVite();
    tokoDenganJadwal();
    waktuToko('19:00:00');

    $this->get(route('kilat.upload', ['mode' => 'handphone']))
        ->assertOk()
        ->assertSee('Upload belum bisa dilakukan')
        ->assertSee('di luar jam operasional');
});

test('file terjadwal tetap bisa diupload saat toko tutup', function () {
    Storage::fake('local');
    tokoDenganJadwal();
    waktuToko('19:00:00');

    $this->post(
        route('upload.terjadwal.store'),
        [
            'layanan' => 'terjadwal',
            'files' => [UploadedFile::fake()->createWithContent('dokumen.pdf', pdfUjiTokoTutup())],
        ],
        ['Accept' => 'application/json']
    )->assertOk();

    expect(Order::count())->toBe(1);
});

test('file terjadwal tetap bisa diupload walau 5 jam lagi toko tutup', function () {
    Storage::fake('local');
    tokoDenganJadwal();
    waktuToko('14:00:00');

    $this->post(
        route('upload.terjadwal.store'),
        [
            'layanan' => 'terjadwal',
            'files' => [UploadedFile::fake()->createWithContent('dokumen.pdf', pdfUjiTokoTutup())],
        ],
        ['Accept' => 'application/json']
    )->assertOk();

    expect(Order::count())->toBe(1);
});

test('file kilat ditolak saat toko tutup sekarang', function () {
    Storage::fake('local');
    tokoDenganJadwal();
    waktuToko('19:00:00');

    $this->post(
        route('upload.terjadwal.store'),
        [
            'layanan' => 'kilat-langsung',
            'files' => [UploadedFile::fake()->createWithContent('dokumen.pdf', pdfUjiTokoTutup())],
        ],
        ['Accept' => 'application/json']
    )
        ->assertStatus(422)
        ->assertJsonPath('errors.files.0', fn ($pesan) => str_contains($pesan, 'di luar jam operasional'));

    expect(Order::count())->toBe(0);
});

test('file kilat tetap bisa diupload walau 5 jam lagi toko tutup', function () {
    Storage::fake('local');
    tokoDenganJadwal();
    waktuToko('14:00:00');

    $this->post(
        route('upload.terjadwal.store'),
        [
            'layanan' => 'kilat-langsung',
            'files' => [UploadedFile::fake()->createWithContent('dokumen.pdf', pdfUjiTokoTutup())],
        ],
        ['Accept' => 'application/json']
    )->assertOk();

    expect(Order::count())->toBe(1);
});

test('file terjadwal tetap bisa diupload saat toko buka', function () {
    Storage::fake('local');
    tokoDenganJadwal();
    waktuToko('10:00:00');

    $this->post(
        route('upload.terjadwal.store'),
        [
            'layanan' => 'terjadwal',
            'files' => [UploadedFile::fake()->createWithContent('dokumen.pdf', pdfUjiTokoTutup())],
        ],
        ['Accept' => 'application/json']
    )->assertOk();

    expect(Order::count())->toBe(1);
});
