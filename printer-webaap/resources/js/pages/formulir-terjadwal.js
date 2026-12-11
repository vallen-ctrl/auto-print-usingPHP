import 'wired-elements/lib/wired-card.js';
import 'wired-elements/lib/wired-button.js';
import 'wired-elements/lib/wired-input.js';
import 'wired-elements/lib/wired-radio.js';
import 'wired-elements/lib/wired-radio-group.js';
import 'wired-elements/lib/wired-checkbox.js';
import 'wired-elements/lib/wired-combo.js';
import '../wired/item-bugfix.js';
import '../wired/sketch.js';
import '../wired/input-label.js';
import '../shared/navigate.js';
import '../shared/back-button.js';
import { bukaModal } from '../shared/modal.js';
import { FORM_STORAGE_KEY, bacaNamaFile } from '../shared/file-store.js';
import { pengaturanAwal } from '../shared/form-config.js';

localStorage.removeItem("snap-token");

/* ---------- Modal error formulir: setelah ditutup, kembali ke upload ---------- */

document.querySelectorAll('[data-upload-redirect]').forEach((modal) => {
    modal.addEventListener('modal-close', () => {
        const tujuan = modal.dataset.uploadRedirect;

        if (tujuan) {
            window.location.href = tujuan;
        }
    });
});

/* ---------- Validasi custom halaman ---------- */

// Total halaman file yang sedang diatur, diisi dari state per file.
let totalHalamanAktif = 0;

// Validasi isi custom halaman terhadap total halaman file.
// Mengembalikan pesan error, atau string kosong kalau valid.
const validasiHalaman = (custom, totalPages) => {
    const isi = String(custom || '').replace(/\s/g, '');

    if (isi === '') {
        return '';
    }

    if (!/^\d+(-\d+)?(,\d+(-\d+)?)*$/.test(isi)) {
        return 'Format halaman tidak valid. Contoh: 1-2, 1,2,3, 1-5, 1,4-10.';
    }

    const total = Number(totalPages) || 0;

    for (const part of isi.split(',')) {
        if (part.includes('-')) {
            const [mulai, akhir] = part.split('-').map((n) => parseInt(n, 10));

            if (mulai > akhir) {
                return "Range '" + part + "' tidak valid (start lebih besar dari end).";
            }

            if (mulai < 1) {
                return 'Nomor halaman harus minimal 1.';
            }

            if (total > 0 && akhir > total) {
                return 'Halaman ' + akhir + ' melebihi total halaman file (' + total + ' halaman).';
            }
        } else {
            const halaman = parseInt(part, 10);

            if (halaman < 1) {
                return 'Nomor halaman harus minimal 1.';
            }

            if (total > 0 && halaman > total) {
                return 'Halaman ' + halaman + ' melebihi total halaman file (' + total + ' halaman).';
            }
        }
    }

    return '';
};

/* ---------- Pilih file & pengaturannya di halaman formulir ---------- */

// Pengaturan cetak (orientasi, ukuran, dst.) disimpan per file, dan file yang
// sedang diatur dipilih dari dropdown di bagian "File".
const fileCombo = document.getElementById('pilih-file');
const fileKosong = document.getElementById('file-kosong');
const kolomPengaturan = {
    orientasi: document.getElementById('grup-orientasi'),
    ukuran: document.getElementById('grup-ukuran'),
    warna: document.getElementById('grup-warna'),
    kualitas: document.getElementById('grup-kualitas'),
    jumlah: document.getElementById('jumlah'),
    halaman: document.getElementById('halaman'),
    catatan: document.getElementById('catatan'),
};

const fieldPesanan = {
    nama: document.getElementById('nama'),
    whatsapp: document.getElementById('whatsapp'),
    tanggal: document.getElementById('tanggal'),
    pukul: document.getElementById('pukul'),
};

if (fileCombo && fileKosong && kolomPengaturan.orientasi) {
    const paketChecks = Array.from(document.querySelectorAll('.paket-check'));
    const subTotal = document.getElementById('sub-total');
    const subTotalFile = document.getElementById('sub-total-file');

    // Data pesanan (tidak per file): nama, whatsapp, tanggal & pukul ambil.



    const tulisPesanan = (data) => {
        if (!data) {
            return;
        }

        Object.keys(fieldPesanan).forEach((key) => {
            const el = fieldPesanan[key];

            if (el && typeof data[key] === 'string' && data[key] !== '') {
                el.value = data[key];
            }
        });
    };

    // Baca/tulis konfigurasi seluruh file ke localStorage supaya pilihan tetap
    // ada saat halaman dimuat ulang.
    const bacaKonfigurasi = () => {
        try {
            const raw = localStorage.getItem(FORM_STORAGE_KEY);
            return raw ? JSON.parse(raw) : {};
        } catch (error) {
            return {};
        }
    };

    const bacaPesanan = () => ({
        nama: fieldPesanan.nama ? fieldPesanan.nama.value : '',
        whatsapp: fieldPesanan.whatsapp ? fieldPesanan.whatsapp.value : '',
        tanggal: fieldPesanan.tanggal ? fieldPesanan.tanggal.value : '',
        pukul: fieldPesanan.pukul ? fieldPesanan.pukul.value : '',
    });


    const tulisKonfigurasi = () => {
        try {
            const pesananSekarang = bacaPesanan();
            const konfigurasiLama = bacaKonfigurasi(); // Ambil data lama

            localStorage.setItem(FORM_STORAGE_KEY, JSON.stringify({
                fileAktif: fileAktif,
                // Jika input kosong, gunakan data lama. Jika ada isinya, gunakan yang baru.
                nama: pesananSekarang.nama || konfigurasiLama.nama || '',
                whatsapp: pesananSekarang.whatsapp || konfigurasiLama.whatsapp || '',
                tanggal: pesananSekarang.tanggal || konfigurasiLama.tanggal || '',
                pukul: pesananSekarang.pukul || konfigurasiLama.pukul || '',
                files: Array.from(pengaturanPerFile, ([name, state]) => ({ ...state, name }))
            }));
        } catch (error) {
            // Penyimpanan browser tidak tersedia
        }
    };

    const tersimpan = bacaKonfigurasi();
    const tersimpanFiles = Array.isArray(tersimpan.files) ? tersimpan.files : [];
    const simpanan = {};
    tersimpanFiles.forEach((f) => {
        if (f && f.name) {
            simpanan[f.name] = f;
        }
    });

    // Daftar file diutamakan dari localStorage (printer:formulir-terjadwal) supaya
    // tetap ada saat reload; sessionStorage hanya cadangan.
    const namaFile = tersimpanFiles.length > 0
        ? tersimpanFiles.map((f) => f.name)
        : bacaNamaFile();

    const pengaturanPerFile = new Map();
    let fileAktif = null;

    // Nama panjang dipendekkan di dropdown supaya kotaknya tidak melebar;
    // nama lengkapnya tetap ada di tooltip.
    const potongNama = (name) => (name.length > 26 ? name.slice(0, 23) + '…' : name);

    // Ubah input halaman (mis. "1,4-7") jadi daftar nomor halaman, mengikuti
    // logika App\Rules\CustomHalamanRule::toArray().
    const halamanToArray = (input) => {
        const isi = String(input || '').replace(/\s/g, '');

        if (isi === '') {
            return [];
        }

        const semua = [];

        isi.split(',').forEach((part) => {
            if (part === '') {
                return;
            }

            if (part.includes('-')) {
                let [start, end] = part.split('-').map((n) => parseInt(n, 10));

                if (Number.isNaN(start) || Number.isNaN(end)) {
                    return;
                }

                if (start > end) {
                    [start, end] = [end, start];
                }

                for (let i = start; i <= end; i++) {
                    semua.push(i);
                }
            } else {
                const n = parseInt(part, 10);

                if (!Number.isNaN(n)) {
                    semua.push(n);
                }
            }
        });

        return [...new Set(semua)].sort((a, b) => a - b);
    };

    // Jumlah halaman yang dicetak: semua halaman kalau custom halaman kosong,
    // atau banyaknya halaman yang dipilih dan memang ada di file itu.
    const hitungJumlahHalaman = (totalPages, custom) => {
        const total = Number(totalPages) || 0;
        const isi = String(custom || '').replace(/\s/g, '');

        if (isi === '') {
            return total;
        }

        const pages = halamanToArray(isi);

        if (pages.length === 0) {
            return total;
        }

        return pages.filter((p) => p >= 1 && p <= total).length;
    };

    // Cari <wired-radio> ukuran berdasarkan nama (abaikan besar/kecil huruf).
    const cariRadioUkuran = (value) => {
        const grup = kolomPengaturan.ukuran;

        if (!grup) {
            return null;
        }

        const radios = Array.from(grup.querySelectorAll('wired-radio'));

        return radios.find(
            (el) => (el.getAttribute('name') || '').toLowerCase() === String(value).toLowerCase()
        ) || null;
    };

    // Ukuran default: pilihan pertama dari daftar paper.
    const ukuranPertama = () => {
        const grup = kolomPengaturan.ukuran;
        const radio = grup ? grup.querySelector('wired-radio') : null;

        return radio ? radio.getAttribute('name') : '';
    };

    // Pastikan nilai ukuran cocok dengan salah satu pilihan paper.
    const pilihUkuran = (value) => {
        const grup = kolomPengaturan.ukuran;

        if (!grup) {
            return;
        }

        const cocok = cariRadioUkuran(value);

        grup.selected = cocok ? cocok.getAttribute('name') : ukuranPertama();
    };

    // Harga per halaman kertas terpilih (berwarna → harga_color,
    // hitam putih → harga_grayscale).
    const hargaKertasTerpilih = () => {
        const ukuran = kolomPengaturan.ukuran ? kolomPengaturan.ukuran.selected : '';
        const radio = cariRadioUkuran(ukuran);

        if (!radio) {
            return 0;
        }

        const warna = kolomPengaturan.warna.selected;

        return warna === 'berwarna'
            ? Number(radio.dataset.hargaColor) || 0
            : Number(radio.dataset.hargaGrayscale) || 0;
    };

    // Tampilkan harga per halaman di pilihan warna, sesuai ukuran (paper) yang dipilih.
    const perbaruiHargaWarna = () => {
        const radio = cariRadioUkuran(kolomPengaturan.ukuran ? kolomPengaturan.ukuran.selected : '');
        const color = radio ? Number(radio.dataset.hargaColor) || 0 : 0;
        const grayscale = radio ? Number(radio.dataset.hargaGrayscale) || 0 : 0;

        document.querySelectorAll('.warna-harga').forEach((el) => {
            const nilai = el.dataset.hargaUntuk === 'berwarna' ? color : grayscale;
            el.textContent = ' (Rp. ' + nilai.toLocaleString('id-ID') + ')';
        });
    };

    // Biaya kertas file aktif: harga halaman × jumlah halaman cetak × jumlah cetak.
    const hitungBiayaKertas = () => {
        const state = fileAktif ? (pengaturanPerFile.get(fileAktif) || {}) : {};
        const jumlah = Number(kolomPengaturan.jumlah.value) || 1;
        const halaman = hitungJumlahHalaman(state.total_pages, kolomPengaturan.halaman.value);

        return hargaKertasTerpilih() * halaman * jumlah;
    };

    // Sub total satu file dari state tersimpannya: biaya kertas (harga halaman
    // × jumlah halaman cetak × jumlah cetak) + paket yang dipilih file itu.
    const hitungSubTotalFile = (state) => {
        if (!state) {
            return 0;
        }

        const radio = cariRadioUkuran(state.ukuran);

        if (!radio) {
            return 0;
        }

        const harga = state.warna === 'berwarna'
            ? Number(radio.dataset.hargaColor) || 0
            : Number(radio.dataset.hargaGrayscale) || 0;

        const halaman = hitungJumlahHalaman(state.total_pages, state.halaman);
        const jumlah = Number(state.jumlah) || 1;

        const hargaPaket = new Map(
            paketChecks.map((box) => [box.dataset.id, Number(box.dataset.harga) || 0])
        );

        const paketTotal = (state.paket || []).reduce(
            (total, id) => total + (hargaPaket.get(String(id)) || 0),
            0
        );

        return harga * halaman * jumlah + paketTotal;
    };

    // Sub total file aktif ditampilkan di baris atas; sub total semua file di
    // baris bawahnya (jumlahan sub total tiap file yang diisi user).
    const hitungSubTotal = () => {
        perbaruiHargaWarna();

        let paketTotal = 0;

        paketChecks.forEach((box) => {
            if (box.checked) {
                paketTotal += Number(box.dataset.harga) || 0;
            }
        });

        // File aktif memakai nilai form terbaru, file lain memakai state tersimpan.
        const totalFileAktif = hitungBiayaKertas() + paketTotal;

        let totalSemua = 0;

        pengaturanPerFile.forEach((state, nama) => {
            totalSemua += nama === fileAktif ? totalFileAktif : hitungSubTotalFile(state);
        });

        if (subTotalFile) {
            subTotalFile.textContent = totalFileAktif.toLocaleString('id-ID');
        }

        if (subTotal) {
            subTotal.textContent = totalSemua.toLocaleString('id-ID');
        }
    };

    const bacaPengaturan = () => {
        const radioUkuran = cariRadioUkuran(kolomPengaturan.ukuran ? kolomPengaturan.ukuran.selected : '');

        return {
            orientasi: kolomPengaturan.orientasi.selected,
            ukuran: kolomPengaturan.ukuran ? kolomPengaturan.ukuran.selected : '',
            warna: kolomPengaturan.warna.selected,
            kualitas: kolomPengaturan.kualitas.selected,
            jumlah: kolomPengaturan.jumlah.value,
            halaman: kolomPengaturan.halaman.value,
            catatan: kolomPengaturan.catatan.value,
            // Ukuran (paper) bisa tidak ada kalau tabel paper kosong; jangan sampai
            // seluruh penyimpanan per file gagal karena itu.
            id_paper: radioUkuran ? radioUkuran.id : null,
            paket: paketChecks.filter((box) => box.checked).map((box) => box.dataset.id)
        };
    };

    // Data lama di localStorage bisa berisi "hitam-putih" padahal nama radionya
    // "hitam putih". Samakan dulu supaya pilihan warnanya benar-benar terpilih.
    const warnaSah = (warna) => (String(warna || '').toLowerCase() === 'hitam-putih' ? 'hitam putih' : warna);

    const tulisPengaturan = (state) => {
        totalHalamanAktif = Number(state.total_pages) || 0;

        kolomPengaturan.orientasi.selected = state.orientasi;
        pilihUkuran(state.ukuran);
        kolomPengaturan.warna.selected = warnaSah(state.warna);
        kolomPengaturan.kualitas.selected = state.kualitas;
        kolomPengaturan.jumlah.value = state.jumlah;
        kolomPengaturan.halaman.value = state.halaman;
        kolomPengaturan.catatan.value = state.catatan;

        // Pilihan paket (layanan) juga melekat per file.
        const dipilih = state.paket || [];

        paketChecks.forEach((box) => {
            box.checked = dipilih.includes(box.dataset.id);
        });

        hitungSubTotal();
    };

    const simpanFileAktif = () => {
        if (fileAktif) {
            // Pertahankan data yang bukan bagian form (mis. id & total_pages).
            const lama = pengaturanPerFile.get(fileAktif) || {};
            pengaturanPerFile.set(fileAktif, { ...lama, ...bacaPengaturan() });
            tulisKonfigurasi();
        }
    };

    namaFile.forEach((name) => {
        const item = document.createElement('wired-item');
        
        item.setAttribute('value', name);
        item.textContent = potongNama(name);
        item.title = name;
        fileCombo.append(item);

        // Gabungkan konfigurasi tersimpan (termasuk id & total_pages dari server)
        // dengan nilai awal, supaya kolom yang belum tersimpan tetap punya default.
        const awal = { ...pengaturanAwal(), ...(simpanan[name] || {}) };

        // id_paper tidak disimpan oleh halaman upload. Ambil dari radio ukuran
        // yang namanya cocok dengan pilihan ukuran file ini, supaya validasi
        // "files.*.id_paper required" tidak gagal saat user tidak mengubah apa pun.
        if (!awal.id_paper) {
            const radio = cariRadioUkuran(awal.ukuran);
            awal.id_paper = radio ? radio.id : null;
        }

        // Warna default selalu hitam putih kalau data lama tidak valid/kosong.
        awal.warna = warnaSah(awal.warna) || 'hitam putih';

        pengaturanPerFile.set(name, awal);
    });

    if (namaFile.length > 0) {
        fileAktif = (tersimpan.fileAktif && namaFile.includes(tersimpan.fileAktif))
            ? tersimpan.fileAktif
            : namaFile[0];
        fileCombo.setAttribute('selected', fileAktif);
    }

    fileCombo.hidden = namaFile.length === 0;
    fileKosong.hidden = namaFile.length > 0;

    fileCombo.addEventListener('selected', (event) => {
        const nama = event.detail && event.detail.selected;

        if (!nama || nama === fileAktif) {
            return;
        }

        simpanFileAktif();
        fileAktif = nama;

        const state = pengaturanPerFile.get(nama) || pengaturanAwal();
        pengaturanPerFile.set(nama, state);
        tulisPengaturan(state);
        tulisKonfigurasi();
    });

    // Perubahan pengaturan disimpan ke file aktif & sub total dihitung ulang.
    ['orientasi', 'ukuran', 'warna', 'kualitas'].forEach((key) => {
        const kolom = kolomPengaturan[key];

        // Bagian ukuran tidak dirender kalau daftar paper kosong.
        if (!kolom) {
            return;
        }

        kolom.addEventListener('selected', () => {
            simpanFileAktif();
            hitungSubTotal();
        });
    });

    ['jumlah', 'halaman', 'catatan'].forEach((key) => {
        ['change', 'input'].forEach((jenis) => {
            kolomPengaturan[key].addEventListener(jenis, () => {
                simpanFileAktif();
                hitungSubTotal();
            });
        });
    });

    // Mencentang paket menyimpan pilihan itu ke file yang sedang aktif.
    paketChecks.forEach((box) => {
        box.addEventListener('change', () => {
            simpanFileAktif();
            hitungSubTotal();
        });
    });

    // Seluruh baris paket bisa diklik supaya area sentuhnya lebih lega.
    document.querySelectorAll('.paket-item').forEach((item) => {
        item.addEventListener('click', (event) => {
            if (event.target.closest('wired-checkbox')) {
                return;
            }

            const box = item.querySelector('.paket-check');

            if (box) {
                box.checked = !box.checked;
                simpanFileAktif();
                hitungSubTotal();
            }
        });
    });

    // Data pesanan (nama, whatsapp, tanggal, pukul) disimpan setiap kali berubah.
    Object.values(fieldPesanan).forEach((el) => {
        if (!el) {
            return;
        }

        ['change', 'input'].forEach((jenis) => {
            el.addEventListener(jenis, tulisKonfigurasi);
        });
    });

    // Pulihkan data pesanan dari localStorage sebelum menyimpan ulang state.
    tulisPesanan(tersimpan);

    // Terapkan state file aktif (termasuk paket) lalu hitung sub totalnya.
    if (fileAktif) {
        tulisPengaturan(pengaturanPerFile.get(fileAktif));
        tulisKonfigurasi();
    } else {
        hitungSubTotal();
    }

    // Kalau subtotal awal masih Rp. 0 (jumlah halaman/harga kertas tidak
    // terbaca), beri tahu user. Modal dari server didahulukan.
    const modalFormulirServer = document.getElementById('modal-formulir');
    const angkaSubTotal = Number(String(subTotal ? subTotal.textContent : '').replace(/\./g, '')) || 0;

    if (subTotal && !(modalFormulirServer && modalFormulirServer.open) && angkaSubTotal <= 0) {
        bukaModal('modal-subtotal');
    }
}

/* ---------- Validasi isi formulir ---------- */

const inputWhatsapp = document.getElementById('whatsapp');
const inputTanggal = document.getElementById('tanggal');
const inputPukul = document.getElementById('pukul');
const inputHalaman = document.getElementById('halaman');

/* ---------- Jam operasional toko & batas minimal 5 jam ---------- */

// Data dari server (FormulirTerjadwalController::get) berisi tanggal/pukul
// paling cepat 5 jam dari sekarang, offset zona waktu toko, dan jam buka-tutup
// setiap hari.
const elJadwal = document.getElementById('jadwal-toko');

const jadwalToko = (() => {
    if (!elJadwal || !elJadwal.dataset.jadwal) {
        return null;
    }

    try {
        return JSON.parse(elJadwal.dataset.jadwal);
    } catch (error) {
        return null;
    }
})();

const NAMA_HARI = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];

// "HH:MM" -> menit sejak tengah malam (null kalau kosong/tidak valid).
const jamKeMenit = (jam) => {
    const bagian = String(jam || '').split(':').map((n) => parseInt(n, 10));

    if (bagian.length < 2 || Number.isNaN(bagian[0]) || Number.isNaN(bagian[1])) {
        return null;
    }

    return bagian[0] * 60 + bagian[1];
};

// Nomor hari ISO (1 = Senin ... 7 = Minggu) dari "YYYY-MM-DD".
const nomorHari = (tanggal) => {
    const [tahun, bulan, hari] = String(tanggal || '').split('-').map((n) => parseInt(n, 10));

    if (!tahun || !bulan || !hari) {
        return null;
    }

    const jatuh = new Date(tahun, bulan - 1, hari).getDay(); // 0 = Minggu

    return jatuh === 0 ? 7 : jatuh;
};

const namaHari = (tanggal) => {
    const nomor = nomorHari(tanggal);

    return nomor === null ? '' : NAMA_HARI[nomor - 1];
};

// Baris jam operasional tanggal tertentu, atau null kalau hari itu tidak diatur.
const jadwalHari = (tanggal) => {
    if (!jadwalToko || !jadwalToko.hari) {
        return null;
    }

    const nomor = nomorHari(tanggal);

    return nomor === null ? null : (jadwalToko.hari[String(nomor)] || null);
};

const adaJadwalToko = () => !!(jadwalToko && jadwalToko.hari && Object.keys(jadwalToko.hari).length > 0);

const rentangJam = (hari) => {
    const buka = hari && hari.buka ? hari.buka : 'tanpa batas';
    const tutup = hari && hari.tutup ? hari.tutup : 'tanpa batas';

    return buka + ' - ' + tutup;
};

// Sama dengan JadwalToko::didalamJamOperasional(): jam tutup lebih kecil dari
// jam buka berarti lewat tengah malam, buka == tutup berarti buka 24 jam.
const didalamJamOperasional = (buka, tutup, diminta) => {
    if (buka === null && tutup === null) {
        return true;
    }

    if (buka === null) {
        return diminta <= tutup;
    }

    if (tutup === null) {
        return diminta >= buka;
    }

    if (buka === tutup) {
        return true;
    }

    if (buka < tutup) {
        return diminta >= buka && diminta <= tutup;
    }

    return diminta >= buka || diminta <= tutup;
};

// Batas paling awal dari server: 5 jam dari sekarang (jam toko).
const tanggalMin = jadwalToko ? (jadwalToko.tanggal_min || '') : '';
const pukulMin = jadwalToko ? (jadwalToko.pukul_min || '') : '';

const tambahHari = (tanggal, jumlah) => {
    const [tahun, bulan, hari] = String(tanggal || '').split('-').map((n) => parseInt(n, 10));

    if (!tahun || !bulan || !hari) {
        return tanggal;
    }

    const hasil = new Date(tahun, bulan - 1, hari + jumlah);
    const pad = (n) => String(n).padStart(2, '0');

    return hasil.getFullYear() + '-' + pad(hasil.getMonth() + 1) + '-' + pad(hasil.getDate());
};

// Tanggal paling awal yang benar-benar bisa dipilih. Kalau pukul paling cepat
// (5 jam dari sekarang) sudah lewat jam tutup atau harinya tutup, hari itu
// dilewati supaya batas min dan max tidak saling bertentangan.
const batasAwal = (() => {
    if (!tanggalMin) {
        return { tanggal: '', pukul: '' };
    }

    if (!adaJadwalToko()) {
        return { tanggal: tanggalMin, pukul: pukulMin };
    }

    let tanggal = tanggalMin;
    let pukul = pukulMin;

    // Cukup sepekan; kalau toko tutup seminggu penuh, biar validasi yang bicara.
    for (let i = 0; i < 8; i += 1) {
        const hari = jadwalHari(tanggal);

        if (!hari || !hari.dibuka) {
            tanggal = tambahHari(tanggal, 1);
            pukul = '00:00';

            continue;
        }

        const buka = jamKeMenit(hari.buka);
        const tutup = jamKeMenit(hari.tutup);
        const cepat = jamKeMenit(pukul);
        // Jam tutup <= jam buka berarti lewat tengah malam (buka 24 jam).
        const lewatTengahMalam = buka !== null && tutup !== null && tutup <= buka;

        if (lewatTengahMalam || tutup === null || cepat === null || cepat <= tutup) {
            return { tanggal, pukul };
        }

        tanggal = tambahHari(tanggal, 1);
        pukul = '00:00';
    }

    return { tanggal, pukul };
})();

const tanggalAwal = batasAwal.tanggal;
const pukulAwal = batasAwal.pukul;

const formatTanggal = (tanggal) => {
    const [tahun, bulan, hari] = String(tanggal || '').split('-');

    return tahun && bulan && hari ? hari + '-' + bulan + '-' + tahun : tanggal;
};

const perbaruiHintJadwal = () => {
    const hint = document.getElementById('hint-jadwal');

    if (!hint) {
        return;
    }

    const bagian = [];

    if (jadwalToko && jadwalToko.minimum_jam) {
        bagian.push('Pemesanan terjadwal minimal ' + jadwalToko.minimum_jam + ' jam dari sekarang');
    }

    // Kalau 5 jam dari sekarang sudah lewat jam tutup, hari itu dilewati dan
    // tanggal paling cepat jatuh di hari berikutnya.
    if (tanggalAwal && tanggalMin && tanggalAwal > tanggalMin) {
        bagian.push('paling cepat diambil ' + formatTanggal(tanggalAwal)
            + (pukulAwal ? ' pukul ' + pukulAwal : ''));
    }

    if (adaJadwalToko() && inputTanggal && inputTanggal.value) {
        const hari = jadwalHari(inputTanggal.value);
        const nama = namaHari(inputTanggal.value);

        if (!hari) {
            bagian.push('toko tidak buka pada hari ' + nama);
        } else if (!hari.dibuka) {
            bagian.push('toko tutup pada hari ' + nama);
        } else {
            bagian.push('jam operasional ' + (hari.nama || nama) + ': ' + rentangJam(hari));
        }
    }

    hint.textContent = bagian.length > 0 ? bagian.join('. ') + '.' : '';
    hint.hidden = bagian.length === 0;
};

// Isi tanggal & pukul dengan waktu 5 jam dari sekarang, kalau belum ada isian
// atau isian tersimpan sudah tidak memenuhi batas minimal.
const terapkanNilaiAwalWaktu = () => {
    if (!inputTanggal || !inputPukul) {
        return;
    }

    if (jadwalToko) {
        const tanggalSekarang = inputTanggal.value || '';
        const pukulSekarang = inputPukul.value || '';
        const terlaluAwal = tanggalSekarang === ''
            || (tanggalAwal && tanggalSekarang < tanggalAwal)
            || (tanggalAwal && tanggalSekarang === tanggalAwal && pukulAwal && pukulSekarang < pukulAwal);

        if (terlaluAwal) {
            // Server hanya mengirim nilai awal kalau 5 jam dari sekarang masih
            // jam buka. Kalau tidak, kosongkan supaya pengguna memilih sendiri.
            inputTanggal.value = jadwalToko.tanggal_default || '';
            inputPukul.value = jadwalToko.pukul_default || '';
        }
    }

    // Nilai bawaan dari server belum tentu tersimpan di localStorage. Simpan
    // dulu lewat listener formulir supaya data yang dikirim saat submit sama
    // dengan yang terlihat di layar.
    inputTanggal.dispatchEvent(new Event('input'));
    inputPukul.dispatchEvent(new Event('input'));
};

const hariIni = () => {
    const sekarang = new Date();
    const bulan = String(sekarang.getMonth() + 1).padStart(2, '0');
    const tanggal = String(sekarang.getDate()).padStart(2, '0');

    return sekarang.getFullYear() + '-' + bulan + '-' + tanggal;
};

const jamSekarang = () => {
    const sekarang = new Date();

    return String(sekarang.getHours()).padStart(2, '0') + ':' + String(sekarang.getMinutes()).padStart(2, '0');
};

// Pesan tampil di bawah kolomnya; pesan kosong berarti kolom itu valid.
const tandaiKolom = (input, pesan) => {
    const errorEl = document.getElementById('error-' + input.id);

    if (errorEl) {
        errorEl.textContent = pesan || '';
        errorEl.hidden = !pesan;
    }

    const inner = input.shadowRoot ? input.shadowRoot.querySelector('input') : null;

    if (inner) {
        if (pesan) {
            inner.setAttribute('aria-invalid', 'true');
        } else {
            inner.removeAttribute('aria-invalid');
        }
    }

    return pesan === '';
};

const periksaWhatsapp = () => {
    // Formulir kilat tidak punya kolom WhatsApp: anggap selalu valid.
    if (!inputWhatsapp) {
        return true;
    }

    const isi = (inputWhatsapp.value || '').trim();
    const angka = isi.replace(/[\s\-().]/g, '');

    if (isi === '') {
        return tandaiKolom(inputWhatsapp, 'Nomor whatsapp wajib diisi.');
    }

    if (!/^\+?\d+$/.test(angka)) {
        return tandaiKolom(inputWhatsapp, 'Nomor whatsapp hanya boleh berisi angka.');
    }

    if (!/^(\+?62|0)8\d{7,12}$/.test(angka)) {
        return tandaiKolom(inputWhatsapp, 'Nomor whatsapp tidak valid. Contoh: 08123456789.');
    }

    return tandaiKolom(inputWhatsapp, '');
};

const periksaTanggal = () => {
    // Formulir kilat tidak punya kolom tanggal pengambilan.
    if (!inputTanggal) {
        return true;
    }

    const isi = inputTanggal.value || '';

    if (isi === '') {
        return tandaiKolom(inputTanggal, 'Tanggal pengambilan wajib diisi.');
    }

    if (tanggalAwal) {
        if (isi < tanggalAwal) {
            return tandaiKolom(inputTanggal, 'Pemesanan terjadwal minimal 5 jam dari sekarang. Tanggal paling cepat ' + formatTanggal(tanggalAwal) + '.');
        }
    } else if (isi < hariIni()) {
        return tandaiKolom(inputTanggal, 'Tanggal tidak boleh sebelum hari ini.');
    }

    if (adaJadwalToko()) {
        const hari = jadwalHari(isi);

        if (!hari || !hari.dibuka) {
            return tandaiKolom(inputTanggal, 'Toko tutup pada hari ' + namaHari(isi) + '. Silakan pilih hari lain.');
        }
    }

    return tandaiKolom(inputTanggal, '');
};

const periksaPukul = () => {
    // Formulir kilat tidak punya kolom pukul pengambilan.
    if (!inputPukul) {
        return true;
    }

    const isi = inputPukul.value || '';

    if (isi === '') {
        return tandaiKolom(inputPukul, 'Pukul pengambilan wajib diisi.');
    }

    // Waktu pengambilan paling cepat 5 jam dari sekarang.
    if (tanggalAwal && pukulAwal && inputTanggal.value) {
        if ((inputTanggal.value + 'T' + isi) < (tanggalAwal + 'T' + pukulAwal)) {
            return tandaiKolom(inputPukul, 'Pukul minimal 5 jam dari sekarang (pukul ' + pukulAwal + ').');
        }
    } else if (inputTanggal.value === hariIni() && isi < jamSekarang()) {
        return tandaiKolom(inputPukul, 'Pukul tidak boleh lebih awal dari waktu sekarang.');
    }

    // Jam yang dipilih harus ada di jam operasional hari itu.
    if (adaJadwalToko()) {
        const hari = jadwalHari(inputTanggal.value);

        if (!hari || !hari.dibuka) {
            return tandaiKolom(inputPukul, 'Toko tutup pada hari ' + namaHari(inputTanggal.value) + '.');
        }

        const buka = jamKeMenit(hari.buka);
        const tutup = jamKeMenit(hari.tutup);
        const diminta = jamKeMenit(isi);

        if (diminta !== null && !didalamJamOperasional(buka, tutup, diminta)) {
            return tandaiKolom(inputPukul, 'Pukul ' + isi + ' di luar jam operasional toko (' + rentangJam(hari) + ').');
        }
    }

    return tandaiKolom(inputPukul, '');
};

// Halaman bersifat opsional. Format mengikuti App\Rules\CustomHalamanRule dan
// nomor halaman tidak boleh melebihi total halaman file yang sedang diatur.
const periksaHalaman = () => {
    return tandaiKolom(inputHalaman, validasiHalaman(inputHalaman.value, totalHalamanAktif));
};

// Tanggal & pukul tidak boleh mundur dari 5 jam sekarang, dan jamnya harus
// berada di jam operasional toko pada hari yang dipilih. Batasnya dipasang
// ulang setiap kali tanggal berubah.
const perbaruiBatasWaktu = () => {
    // Formulir kilat tidak punya tanggal/pukul pengambilan.
    if (!inputTanggal || !inputPukul) {
        return;
    }

    // Batas tanggal: paling awal 5 jam dari sekarang menurut server, atau hari
    // ini kalau ringkasan jadwal tidak tersedia.
    inputTanggal.setAttribute('min', tanggalAwal || hariIni());

    const tanggalTerpilih = inputTanggal.value;

    if (!adaJadwalToko()) {
        if (tanggalAwal && tanggalTerpilih === tanggalAwal) {
            inputPukul.setAttribute('min', pukulAwal);
        } else if (!tanggalAwal && tanggalTerpilih === hariIni()) {
            inputPukul.setAttribute('min', jamSekarang());
        } else {
            inputPukul.removeAttribute('min');
        }

        inputPukul.removeAttribute('max');
        perbaruiHintJadwal();

        return;
    }

    const hari = jadwalHari(tanggalTerpilih);

    if (!hari || !hari.dibuka) {
        inputPukul.removeAttribute('min');
        inputPukul.removeAttribute('max');
        perbaruiHintJadwal();

        return;
    }

    const buka = jamKeMenit(hari.buka);
    const tutup = jamKeMenit(hari.tutup);
    const cepat = jamKeMenit(pukulAwal);

    // Batas bawah = jam buka, kecuali di tanggal paling cepat: 5 jam dari sekarang.
    let batasBawah = hari.buka || '';

    if (tanggalAwal && tanggalTerpilih === tanggalAwal && cepat !== null
        && (buka === null || cepat > buka)) {
        batasBawah = pukulAwal;
    }

    if (batasBawah) {
        inputPukul.setAttribute('min', batasBawah);
    } else {
        inputPukul.removeAttribute('min');
    }

    // Jam tutup <= jam buka berarti lewat tengah malam; batas atas tidak bisa
    // diwakili satu nilai, jadi pengecekan JS yang menjaga.
    if (hari.tutup && buka !== null && tutup !== null && tutup > buka) {
        inputPukul.setAttribute('max', hari.tutup);
    } else {
        inputPukul.removeAttribute('max');
    }

    perbaruiHintJadwal();
};

function toIsoWithOffset(tanggal, pukul) {
    // Jam yang dipilih adalah jam toko. Offset dari server dipakai supaya
    // pengecekan "minimal 5 jam" di server tidak bergeser oleh zona waktu browser.
    if (jadwalToko && jadwalToko.zona_offset) {
        return `${tanggal}T${pukul}:00${jadwalToko.zona_offset}`;
    }

    // tanggal: "2026-10-29", pukul: "14:04"
    const dt = new Date(`${tanggal}T${pukul}:00`);
    const pad = (n) => String(n).padStart(2, '0');
    const offset = -dt.getTimezoneOffset(); // menit, positif untuk WIB
    const sign = offset >= 0 ? '+' : '-';
    const abs = Math.abs(offset);
    const tz = `${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`;
    return `${tanggal}T${pukul}:00${tz}`;
}


if (inputHalaman) {
    // Nilai awal: 5 jam dari sekarang, lalu pasang batas tanggal/pukul.
    terapkanNilaiAwalWaktu();
    perbaruiBatasWaktu();

    // Nilai yang sudah terisi (dari server atau localStorage) langsung diperiksa,
    // supaya tanggal/jam yang salah kelihatan tanpa menunggu tombol bayar.
    if (inputTanggal && inputTanggal.value) {
        periksaTanggal();

        if (inputPukul && inputPukul.value) {
            periksaPukul();
        }
    }


    inputWhatsapp?.addEventListener('change', periksaWhatsapp);

    inputTanggal?.addEventListener('change', () => {
        perbaruiBatasWaktu();
        periksaTanggal();
        periksaPukul();
    });

    inputPukul?.addEventListener('change', periksaPukul);
    inputHalaman.addEventListener('change', periksaHalaman);

    const tombolBayar = document.getElementById('btn-pembayaran');
    const cetakForm = document.getElementById('form-cetak');
    let sedangMengirim = false;

    if (tombolBayar) {
        tombolBayar.addEventListener('click', (event) => {
            if (sedangMengirim) {
                return;
            }

            // WhatsApp hanya ada di formulir terjadwal. Formulir kilat tidak
            // punya kolom itu, jadi pemeriksaannya dilewati.
            const pemeriksaan = [
                { el: inputWhatsapp, periksa: periksaWhatsapp },
                { el: inputTanggal, periksa: periksaTanggal },
                { el: inputPukul, periksa: periksaPukul },
                { el: inputHalaman, periksa: periksaHalaman },
            ].filter((item) => item.el);

            const salah = pemeriksaan.find((item) => item.periksa() === false);

            if (salah) {
                salah.el.scrollIntoView({ block: 'center', behavior: 'smooth' });
                salah.el.focus();
                return;
            }

            if (cetakForm) {
                // event.preventDefault();
                // cetakForm.requestSubmit();

                // Ambil data tersimpan untuk memeriksa custom halaman SEMUA file,
                // bukan hanya file yang sedang tampil di form.
                let localStorageSaved = null;

                try {
                    localStorageSaved = JSON.parse(localStorage.getItem(FORM_STORAGE_KEY));
                } catch (error) {
                    localStorageSaved = null;
                }

                if (!localStorageSaved) {
                    bukaModal('modal-halaman', {
                        type: 'error',
                        title: 'Data formulir tidak ditemukan',
                        message: 'Silakan isi ulang formulir atau upload ulang file Anda.',
                    });
                    return;
                }

                const berkas = Array.isArray(localStorageSaved.files) ? localStorageSaved.files : [];

                // Cadangan: kalau data lama belum punya id_paper, cocokkan dari
                // nama ukuran pada radio kertas.
                const petaPaper = new Map(
                    Array.from(document.querySelectorAll('#grup-ukuran wired-radio')).map((radio) => [
                        (radio.getAttribute('name') || '').toLowerCase(),
                        radio.id,
                    ])
                );

                for (const berkasItem of berkas) {
                    if (!berkasItem.id_paper) {
                        berkasItem.id_paper = petaPaper.get(String(berkasItem.ukuran || '').toLowerCase()) || null;
                    }

                    if (!berkasItem.id_paper) {
                        bukaModal('modal-halaman', {
                            type: 'error',
                            title: 'Ukuran kertas belum dipilih',
                            message: 'Pilih ukuran kertas untuk file "' + (berkasItem.name || 'tanpa nama') + '".',
                        });
                        return;
                    }

                    const pesanHalaman = validasiHalaman(berkasItem.halaman, berkasItem.total_pages);

                    if (pesanHalaman) {
                        bukaModal('modal-halaman', {
                            type: 'error',
                            title: 'Custom halaman tidak sesuai',
                            message: 'File "' + (berkasItem.name || 'tanpa nama') + '": ' + pesanHalaman,
                        });
                        return;
                    }
                }

                Array.from(cetakForm.elements).forEach(el => {
                    if (el.name && el.name !== '_token' && el.name !== '_method') {
                        el.remove();
                    }
                });

                // Kunci tombol supaya klik ganda tidak mengirim dua request.
                sedangMengirim = true;
                tombolBayar.disabled = true;

                const urlParams = new URLSearchParams(window.location.search);
                const dataBaru = {
                    // Formulir kilat bisa dibuka tanpa ?order= (mis. setelah
                    // reload), jadi id pesanan diambil juga dari atribut form.
                    orderid: urlParams.get('order') || (cetakForm && cetakForm.dataset.order) || '',
                    nama: localStorageSaved.nama,
                    files: localStorageSaved.files
                };

                // Tanggal & pukul hanya ada di formulir terjadwal. Formulir
                // kilat langsung diproses, jadi server memakai waktu sekarang.
                if (inputTanggal && inputPukul) {
                    dataBaru.tanggal_ambil = toIsoWithOffset(localStorageSaved.tanggal, localStorageSaved.pukul);
                }

                // Hanya formulir terjadwal yang punya pilihan cara mencetak.
                const grupCetak = document.getElementById('grup-cetak');

                if (grupCetak && grupCetak.selected) {
                    dataBaru.mode_cetak = grupCetak.selected;
                }

                // no_wa hanya dikirim kalau formulir memang punya kolom WhatsApp.
                if (localStorageSaved.whatsapp) {
                    dataBaru.no_wa = localStorageSaved.whatsapp;
                }

                console.log(dataBaru)
                for (const [key, value] of Object.entries(dataBaru)) {
                    if (key === 'files' && Array.isArray(value)) {
                        // Handle array of objects khusus untuk 'files'
                        value.forEach((fileObj, index) => {
                            for (const [fileKey, fileValue] of Object.entries(fileObj)) {
                                // Array (mis. paket) harus dikirim sebagai array sungguhan:
                                // files[0][paket][] = id layanan.
                                if (Array.isArray(fileValue)) {
                                    fileValue.forEach((item) => {
                                        const input = document.createElement('input');
                                        input.type = 'hidden';
                                        input.name = `files[${index}][${fileKey}][]`;
                                        input.value = item;
                                        cetakForm.appendChild(input);
                                    });
                                    continue;
                                }

                                const input = document.createElement('input');
                                input.type = 'hidden';
                                // Format name wajib: files[0][orientasi], files[0][ukuran], dst.
                                input.name = `files[${index}][${fileKey}]`;
                                input.value = fileValue;

                                cetakForm.appendChild(input);
                            }
                        });
                    } else {
                        // Untuk field biasa (nama, no_wa, dll)
                        const input = document.createElement('input');
                        input.type = 'hidden';
                        input.name = key;
                        input.value = value;
                        cetakForm.appendChild(input);
                    }
                }
                cetakForm.requestSubmit();
                // console.log(dataBaru);
            }
        });
    }
}

/* ---------- Formulir belum dikirim ke mana pun ---------- */



