# Laravel Setup Guide

Panduan setup environment dan menjalankan project Laravel (PHP 8.4, Composer, Bun/Node.js, Redis) beserta `printerClient`.

## Daftar Isi

- [Requirements](#requirements)
- [1. Install PHP 8.4](#1-install-php-84)
- [2. Install Composer](#2-install-composer)
- [3. Install Node.js atau Bun](#3-install-nodejs-atau-bun)
- [4. Setup project](#4-setup-project)
- [5. Database dan Redis](#5-database-dan-redis)
- [6. Frontend dependencies](#6-frontend-dependencies)
- [7. Menjalankan aplikasi](#7-menjalankan-aplikasi)
- [8. printerClient](#8-printerclient)
- [Command reference](#command-reference)
- [Troubleshooting](#troubleshooting)
- [Referensi](#referensi)

---

## Requirements

| Tool | Versi | Keterangan |
|------|-------|------------|
| PHP | 8.4 | Dengan ekstensi yang dibutuhkan Laravel |
| Composer | 2.x | Package manager PHP |
| Node.js | 20 LTS+ | Alternatif Bun |
| Bun | 1.1+ | Alternatif Node.js untuk Laravel, wajib untuk `printerClient` |
| Database | MySQL / MariaDB / PostgreSQL / SQLite | Pilih salah satu |
| Redis | 7.x | Opsional: cache, session, queue. Butuh ekstensi `php8.4-redis` |
| Git | Terbaru | Clone repository |
| Rust + Cargo | Stable | Opsional: build `tauri-qr` (fitur scan QR `printerClient`) |
| Tauri | 2.x | Opsional: build `tauri-qr` |
| CUPS (Linux) / SumatraPDF (Windows) | Terbaru | Cetak PDF lewat `printerClient` |

Untuk sisi Laravel cukup salah satu antara Node.js (npm) atau Bun. Khusus `printer-webapp/printerClient`, Bun wajib. Rust, Cargo, dan Tauri hanya dibutuhkan kalau mau build fitur scan QR (lihat [8.9](#89-scan-qr-opsional)).

---

## 1. Install PHP 8.4

### Ubuntu / Debian

```bash
sudo apt update
sudo apt install -y software-properties-common ca-certificates lsb-release apt-transport-https curl unzip git
sudo add-apt-repository ppa:ondrej/php -y
sudo apt update

sudo apt install -y php8.4 php8.4-cli php8.4-common php8.4-mbstring php8.4-xml \
  php8.4-curl php8.4-zip php8.4-bcmath php8.4-intl php8.4-gd \
  php8.4-mysql php8.4-pgsql php8.4-sqlite3 php8.4-redis
```

Di Debian, pakai repository Sury sebagai pengganti PPA Ondřej.

### macOS (Homebrew)

```bash
brew install php@8.4
echo 'export PATH="/opt/homebrew/opt/php@8.4/bin:$PATH"' >> ~/.zshrc
source ~/.zshrc
```

### Windows

Opsi A: php.new (PowerShell sebagai Administrator). Script ini memasang PHP 8.4, Composer, dan Laravel Installer sekaligus.

```powershell
Set-ExecutionPolicy Bypass -Scope Process -Force; [System.Net.ServicePointManager]::SecurityProtocol = [System.Net.ServicePointManager]::SecurityProtocol -bor 3072; iex ((New-Object System.Net.WebClient).DownloadString('https://php.new/install/windows/8.4'))
```

Opsi B: [Laragon](https://laragon.org/download/). Ganti versi PHP ke 8.4 lewat *Menu > PHP > Version*.

### Verifikasi

```bash
php -v
php -m
```

Versi harus `PHP 8.4.x`, dan ekstensi berikut harus ada: `mbstring`, `xml`, `curl`, `zip`, `bcmath`, `intl`, `pdo`, serta `redis` kalau pakai Redis.

---

## 2. Install Composer

### Linux / macOS

```bash
curl -sS https://getcomposer.org/installer -o composer-setup.php
php composer-setup.php
sudo mv composer.phar /usr/local/bin/composer
rm composer-setup.php
```

### Windows

Jalankan installer resmi: <https://getcomposer.org/Composer-Setup.exe>. Lewati kalau sudah pakai php.new atau Laragon.

### Verifikasi

```bash
composer --version
```

---

## 3. Install Node.js atau Bun

Pilih salah satu.

### Node.js (via nvm)

```bash
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.1/install.sh | bash
source ~/.bashrc    # atau ~/.zshrc

nvm install --lts
nvm use --lts

node -v
npm -v
```

Di Windows, pakai installer dari <https://nodejs.org> atau [nvm-windows](https://github.com/coreybutler/nvm-windows).

### Bun

```bash
curl -fsSL https://bun.sh/install | bash
source ~/.bashrc    # atau ~/.zshrc
bun -v
```

Windows (PowerShell):

```powershell
powershell -c "irm bun.sh/install.ps1 | iex"
```

---

## 4. Setup project

### Clone project yang sudah ada

```bash
git clone <url-repository> nama-project
cd nama-project
composer install
cp .env.example .env
php artisan key:generate
```

Windows (CMD): ganti `cp` dengan `copy .env.example .env`.

### Project Laravel baru

```bash
composer create-project laravel/laravel nama-project
cd nama-project
```

Atau lewat Laravel Installer:

```bash
composer global require laravel/installer
laravel new nama-project
```

---

## 5. Database dan Redis

Edit `.env`.

### MySQL / MariaDB

```env
DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=nama_database
DB_USERNAME=root
DB_PASSWORD=
```

### PostgreSQL

```env
DB_CONNECTION=pgsql
DB_HOST=127.0.0.1
DB_PORT=5432
DB_DATABASE=nama_database
DB_USERNAME=postgres
DB_PASSWORD=
```

### SQLite

```bash
touch database/database.sqlite
```

```env
DB_CONNECTION=sqlite
```

Hapus atau komentari `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD`.

### Migrasi

```bash
php artisan migrate

# dengan seeder
php artisan migrate --seed
```

### Redis (opsional)

Di `.env.example`, `CACHE_STORE`, `SESSION_DRIVER`, dan `QUEUE_CONNECTION` default-nya `database`. Ganti ke `redis` kalau mau cache/session/queue lewat Redis.

#### Install Redis server

Ubuntu / Debian:

```bash
sudo apt install -y redis-server
sudo systemctl enable --now redis-server
```

macOS:

```bash
brew install redis
brew services start redis
```

Windows: Redis tidak tersedia native. Pakai WSL2 (ikuti langkah Ubuntu), Laragon (menu *Menu > Redis*), atau Docker.

Docker (semua OS):

```bash
docker run -d --name redis -p 6379:6379 redis:7-alpine
```

Cek koneksi, harus membalas `PONG`:

```bash
redis-cli ping
```

#### Ekstensi PHP Redis

`.env.example` memakai `REDIS_CLIENT=phpredis`, jadi ekstensi `redis` wajib terpasang.

```bash
# Ubuntu / Debian
sudo apt install -y php8.4-redis

# macOS
pecl install redis

# verifikasi
php -m | grep redis
```

Kalau tidak mau pasang ekstensi, pakai Predis:

```bash
composer require predis/predis
```

Lalu set `REDIS_CLIENT=predis` di `.env`.

#### Konfigurasi `.env`

```env
REDIS_CLIENT=phpredis
REDIS_HOST=127.0.0.1
REDIS_PASSWORD=null
REDIS_PORT=6379

CACHE_STORE=redis
SESSION_DRIVER=redis
QUEUE_CONNECTION=redis
```

Tiga baris terakhir bisa dipilih satu per satu, misalnya cukup `CACHE_STORE=redis`. Kalau Redis pakai password (`requirepass` di `/etc/redis/redis.conf`), isi `REDIS_PASSWORD`.

Clear config cache, lalu tes lewat tinker:

```bash
php artisan config:clear
php artisan tinker
```

```php
Illuminate\Support\Facades\Redis::ping();
Cache::put('tes', 'halo', 60);
Cache::get('tes');
```

Kalau `QUEUE_CONNECTION=redis`, jalankan worker:

```bash
php artisan queue:work
```

Note: pindah `SESSION_DRIVER` ke `redis` akan me-logout semua user yang sedang login.

### Variabel `.env` lain

| Variabel | Contoh | Keterangan |
|----------|--------|------------|
| `APP_TIMEZONE` | `Asia/Jakarta` | Timezone aplikasi |
| `DB_TIMEZONE` | `+07:00` | Timezone koneksi database |
| `PHP_CLI_SERVER_WORKERS` | `10` | Jumlah worker `php artisan serve`. Satu koneksi SSE (printer client) menahan satu worker selama koneksi hidup, jadi isi dengan jumlah printer ditambah beberapa worker untuk halaman web |
| `MIDTRANS_SERVER_KEY` / `MIDTRANS_CLIENT_KEY` | | Diambil dari dashboard Midtrans |
| `MIDTRANS_IS_PRODUCTION` | `false` | `false` untuk sandbox |

`PHP_CLI_SERVER_WORKERS` hanya berlaku kalau server dijalankan dengan `php artisan serve --no-reload` (lihat [bagian 7](#7-menjalankan-aplikasi)).

---

## 6. Frontend dependencies

Pakai sesuai tool yang terpasang.

```bash
# npm
npm install
npm run build

# bun
bun install
bun run build
```

---

## 7. Menjalankan aplikasi

### 7.1 Sebelum menjalankan `php artisan serve`

Setup awal (sekali, setelah clone). Urutannya:

```bash
# 1. dependency PHP
composer install

# 2. file env + app key
cp .env.example .env
php artisan key:generate

# 3. edit .env dulu: DB_*, PHP_CLI_SERVER_WORKERS, MIDTRANS_*, dan REDIS_* kalau pakai Redis

# 4. database
php artisan migrate --seed

# 5. symlink storage
php artisan storage:link

# 6. dependency frontend
bun install      # atau: npm install
```

Pastikan service yang dibutuhkan sudah jalan sebelum serve:

```bash
# database (sesuaikan: mysql / mariadb / postgresql)
sudo systemctl status mysql

# Redis (kalau pakai)
redis-cli ping
```

Setiap habis `git pull`:

```bash
composer install
bun install      # atau: npm install
php artisan migrate
php artisan optimize:clear
```

Checklist singkat sebelum serve:

| Cek | Command |
|-----|---------|
| Versi PHP 8.4 | `php -v` |
| Dependency PHP terpasang | `composer install` |
| `.env` ada dan `APP_KEY` terisi | `php artisan key:generate` |
| Koneksi database OK | `php artisan migrate:status` |
| Redis hidup (kalau dipakai) | `redis-cli ping` |
| Dependency frontend terpasang | `bun install` / `npm install` |
| Cache config bersih setelah ubah `.env` | `php artisan optimize:clear` |

### 7.2 Menjalankan dev server

Jalankan di terminal terpisah.

Terminal 1, Laravel server:

```bash
php artisan serve --no-reload
```

`--no-reload` wajib supaya `PHP_CLI_SERVER_WORKERS` terbaca. Tanpa flag ini server hanya punya 1 worker, dan satu koneksi SSE dari printer client bisa membuat request lain macet.

Terminal 2, Vite dev server:

```bash
# bun
bun run dev

# npm
npm run dev
```

Terminal 3, queue worker (kalau `QUEUE_CONNECTION` bukan `sync`):

```bash
php artisan queue:work
```

Aplikasi jalan di <http://localhost:8000>.

### 7.3 Satu command (`composer run dev`)

Laravel versi terbaru punya script `dev` yang menjalankan server, queue, dan Vite sekaligus:

```bash
composer run dev
```

Cek isi `scripts.dev` di `composer.json`. Script default memakai `php artisan serve` dan `npm run dev`. Ubah ke `php artisan serve --no-reload` (supaya multi worker jalan) dan `bun run dev` kalau pakai Bun.

### 7.4 Scheduler (cron)

Task terjadwal didefinisikan di `routes/console.php` (Laravel 11+) atau `app/Console/Kernel.php` (Laravel 10 ke bawah), contoh:

```php
use Illuminate\Support\Facades\Schedule;

Schedule::command('inspire')->hourly();
```

Command yang menjalankan scheduler adalah `php artisan schedule:run`. Command ini harus dipanggil setiap menit, dan Laravel yang menentukan task mana yang jatuh tempo.

Lihat daftar task terjadwal:

```bash
php artisan schedule:list
```

#### Development

Jalankan `schedule:work` di terminal terpisah. Command ini memanggil `schedule:run` otomatis tiap menit selama masih jalan:

```bash
php artisan schedule:work
```

Untuk tes sekali jalan:

```bash
php artisan schedule:run
```

Output `No scheduled commands are ready to run.` normal kalau belum ada task yang jatuh tempo.

#### Production (Linux / macOS): cron

```bash
crontab -e
```

Tambahkan satu baris (sesuaikan path project dan path PHP dari `which php`):

```cron
* * * * * cd /var/www/nama-project && /usr/bin/php8.4 artisan schedule:run >> /dev/null 2>&1
```

Jalankan sebagai user yang punya akses ke `storage/` dan `bootstrap/cache`, misalnya `www-data`:

```bash
sudo crontab -u www-data -e
```

Verifikasi:

```bash
crontab -l                      # atau: sudo crontab -u www-data -l
sudo systemctl status cron      # di beberapa distro namanya crond
```

Kalau perlu debug, arahkan output ke file log sementara:

```cron
* * * * * cd /var/www/nama-project && /usr/bin/php8.4 artisan schedule:run >> storage/logs/cron.log 2>&1
```

#### Production (Windows): Task Scheduler

```powershell
schtasks /create /tn "Laravel Scheduler" /sc minute /mo 1 /tr "cmd /c cd /d C:\path\nama-project && php artisan schedule:run"
```

Hapus task:

```powershell
schtasks /delete /tn "Laravel Scheduler" /f
```

Kalau task yang dijadwalkan mem-dispatch job ke queue, `php artisan queue:work` tetap harus jalan.

### 7.5 Build frontend untuk production

```bash
bun run build      # atau: npm run build
```

---

## 8. printerClient

`printer-webapp/printerClient` adalah Node Printer Client: program kecil yang menghubungkan printer di komputer toko dengan server aplikasi. Berjalan sebagai daemon, menerima perintah lewat SSE (`print`, `download`, `delete`), lalu mengunduh PDF dan mencetaknya. Support Windows dan Linux.

### 8.1 Prasyarat

| Kebutuhan | Keterangan |
|-----------|------------|
| [Bun](https://bun.sh) 1.1+ | Wajib (install dan build) |
| Windows | Printer terpasang di Windows + [SumatraPDF portable](https://www.sumatrapdfreader.org/download-free-pdf-viewer) |
| Linux | CUPS terpasang dan printer sudah ada di antrean CUPS |
| Rust + Cargo + Tauri | Hanya untuk fitur scan QR (`build:qr`), lihat [8.9](#89-scan-qr-opsional) |

Linux (Debian/Ubuntu), install CUPS:

```bash
sudo apt install cups cups-client
lpstat -p    # harus menampilkan daftar printer
```

Bun belum terpasang? Lihat [bagian 3](#3-install-nodejs-atau-bun).

### 8.2 Build

```bash
cd printer-webapp/printerClient
bun install

# Windows -> dist/node-printer.exe
bun run build:win

# Linux -> dist/node-printer
bun run build:linux
```

`bun run build` tetap ada dan sama dengan `build:win`. Output ada di `dist/` (tidak di-commit).

### 8.3 Menjalankan

Windows:

```powershell
.\dist\node-printer.exe
```

Linux:

```bash
./dist/node-printer
```

Tanpa argumen, aplikasi memastikan daemon berjalan lalu membuka menu setup (pairing server, pilih printer, scan QR, uninstall).

Command lain:

```bash
node-printer --daemon          # jalankan daemon saja
node-printer --setup           # menu setup saja
node-printer qr                # tampilkan QR (butuh binary tauri-qr)
node-printer autostart on|off  # jalan otomatis saat login
node-printer stop              # hentikan daemon (config tetap disimpan)
node-printer status            # cek daemon dan status SSE
node-printer uninstall         # hapus daemon, config, dan file aplikasi
```

Development:

```bash
bun run dev
bun run daemon
```

### 8.4 Menghentikan daemon

```bash
node-printer stop
node-printer status    # pastikan sudah mati
```

Kalau binary yang terpasang masih versi lama (belum ada command `stop`), matikan manual:

```bash
pkill -f "node-printer --daemon"

# atau cek PID dulu
pgrep -af node-printer
cat ~/.node-printer/status.json
```

Kalau jalan lewat systemd:

```bash
sudo systemctl stop node-printer
```

Di Windows, daemon juga bisa dihentikan dari ikon system tray (klik kanan > Keluar) atau lewat menu setup > Hentikan daemon.

### 8.5 Perbedaan Windows dan Linux

| Bagian | Windows | Linux |
|--------|---------|-------|
| Daftar printer | PowerShell `Win32_Printer` | CUPS `lpstat -p` |
| Cetak PDF | SumatraPDF portable | CUPS `lp` |
| System tray | Ya (PowerShell NotifyIcon) | Tidak (daemon headless) |
| Auto-start | Registry `HKCU\...\Run` | `~/.config/autostart/node-printer.desktop` |
| Uninstall file aplikasi | Dijadwalkan setelah proses tutup | Dihapus setelah proses tutup |

### 8.6 Windows: SumatraPDF

Taruh `SumatraPDF.exe` (versi portable) di folder yang sama dengan `node-printer.exe`, atau set env var:

```powershell
$env:NODE_PRINTER_SUMATRA = "C:\path\SumatraPDF.exe"
```

### 8.7 Linux: CUPS

Pastikan user yang menjalankan aplikasi boleh mencetak:

```bash
lpstat -p
lp -d NAMA_PRINTER file.pdf
```

Nama printer di menu Printer adalah nama antrean CUPS (contoh `EPSON_L3210_Series`), bukan nama tampilan seperti di Windows.

Mapping opsi cetak ke CUPS:

| Pilihan | Opsi CUPS |
|---------|-----------|
| Ukuran kertas | `-o media=...` |
| Orientasi | `-o portrait` / `-o landscape` |
| Warna | `-o print-color-mode=color\|monochrome` |
| Halaman | `-o page-ranges=...` |
| Jumlah salinan | `-n ...` |

### 8.8 Linux: autostart saat boot (systemd)

`node-printer autostart on` memakai autostart desktop, cocok untuk komputer dengan login desktop. Untuk server headless, pakai systemd.

`/etc/systemd/system/node-printer.service`:

```ini
[Unit]
Description=Node Printer Client
After=network-online.target
Wants=network-online.target

[Service]
ExecStart=/path/ke/dist/node-printer --daemon
Restart=on-failure
User=NAMA_USER

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now node-printer
```

### 8.9 Scan QR (opsional)

Window QR memakai aplikasi Tauri terpisah (`tauri-qr`), jadi Rust, Cargo, dan Tauri hanya dibutuhkan di sini. Di server Linux headless bagian ini bisa dilewati.

#### Install Rust dan Cargo

Cargo ikut terpasang bersama Rust lewat `rustup`.

Linux / macOS:

```bash
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
source "$HOME/.cargo/env"
```

Windows: jalankan `rustup-init.exe` dari <https://rustup.rs>.

```bash
rustc --version
cargo --version
```

Setelah install, buka ulang terminal supaya `cargo` ada di PATH.

#### Dependency sistem Tauri

Ubuntu / Debian:

```bash
sudo apt update
sudo apt install -y libwebkit2gtk-4.1-dev build-essential curl wget file \
  libxdo-dev libssl-dev libayatana-appindicator3-dev librsvg2-dev
```

macOS:

```bash
xcode-select --install
```

Windows:

- Install [Microsoft C++ Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/) (workload *Desktop development with C++*)
- WebView2 biasanya sudah ada di Windows 10/11. Kalau belum: [download](https://developer.microsoft.com/microsoft-edge/webview2/)

#### Build tauri-qr

```bash
bun run build:qr
```

Output ada di `tauri-qr/src-tauri/target/release/` (`tauri-qr.exe` di Windows, `tauri-qr` di Linux). Taruh di sebelah binary utama, atau set `NODE_PRINTER_QR_BIN`. Di Linux:

```bash
chmod +x tauri-qr
```

Build Rust pertama kali cukup lama karena Cargo mengunduh dan compile semua crate. Build berikutnya lebih cepat.

### 8.10 Lokasi config

Config, token, dan log disimpan di:

```
~/.node-printer/
```

Log ada di `node-printer.log` di folder aplikasi. Lokasinya bisa diubah dengan `NODE_PRINTER_LOG_DIR`.

### 8.11 Troubleshooting printerClient

**`lpstat -p` kosong (Linux)**
Cek CUPS jalan (`sudo systemctl status cups`), lalu tambah printer lewat <http://localhost:631>.

**PDF tidak tercetak di Windows**
Pastikan `SumatraPDF.exe` ada di folder yang sama dengan `node-printer.exe`, atau set `NODE_PRINTER_SUMATRA`.

**Daemon masih jalan setelah `stop`**

```bash
pgrep -af node-printer
pkill -f "node-printer --daemon"
```

**`tauri-qr` tidak bisa dijalankan (Linux)**

```bash
chmod +x tauri-qr
```

**`cargo: command not found`**

```bash
source "$HOME/.cargo/env"
```

Atau buka ulang terminal.

**`Package webkit2gtk-4.1 was not found` (Linux)**
Install dependency sistem di [8.9](#dependency-sistem-tauri).

**`error: linker 'cc' not found` (Linux)**

```bash
sudo apt install build-essential
```

**`link.exe not found` (Windows)**
Install Microsoft C++ Build Tools (lihat [8.9](#dependency-sistem-tauri)), lalu restart terminal.

**Build cache Rust bermasalah**

```bash
cd tauri-qr/src-tauri
cargo clean
```

---

## Command reference

| Command | Fungsi |
|---------|--------|
| `php artisan serve --no-reload` | Jalankan dev server (multi worker) |
| `php artisan migrate` | Jalankan migrasi |
| `php artisan migrate:fresh --seed` | Reset database + seeder |
| `php artisan make:model Nama -mcr` | Buat model + migration + resource controller |
| `php artisan route:list` | Daftar route |
| `php artisan optimize:clear` | Clear semua cache |
| `php artisan storage:link` | Buat symlink storage |
| `php artisan tinker` | REPL |
| `php artisan queue:work` | Jalankan queue worker |
| `php artisan schedule:work` | Jalankan scheduler (dev, foreground) |
| `php artisan schedule:run` | Jalankan task terjadwal yang jatuh tempo (dipanggil cron tiap menit) |
| `php artisan schedule:list` | Daftar task terjadwal |
| `redis-cli ping` | Cek Redis (balasan `PONG`) |
| `composer dump-autoload` | Regenerate autoload |
| `bun run build:win` | Build `node-printer.exe` |
| `bun run build:linux` | Build `node-printer` (Linux) |
| `bun run build:qr` | Build `tauri-qr` |
| `node-printer status` | Cek daemon dan status SSE |
| `node-printer stop` | Hentikan daemon printerClient |

---

## Troubleshooting

**`Your PHP version does not satisfy the requirement`**
Cek `php -v`. Kalau masih versi lama, ganti default PHP:

```bash
sudo update-alternatives --set php /usr/bin/php8.4
```

**`The requested PHP extension ext-xxx is missing`**
Install ekstensinya, contoh:

```bash
sudo apt install php8.4-mbstring php8.4-xml php8.4-curl
```

**`No application encryption key has been specified`**

```bash
php artisan key:generate
```

**Permission error di `storage` atau `bootstrap/cache` (Linux)**

```bash
sudo chown -R $USER:www-data storage bootstrap/cache
chmod -R 775 storage bootstrap/cache
```

**`Vite manifest not found`**
Jalankan `npm run build` / `bun run build`, atau nyalakan dev server (`npm run dev` / `bun run dev`).

**Perubahan `.env` tidak terbaca**

```bash
php artisan config:clear
```

**`Class "Redis" not found`**
Ekstensi PHP Redis belum terpasang. Install `php8.4-redis` (lihat [bagian 5](#5-database-dan-redis)) lalu restart PHP, atau pindah ke `REDIS_CLIENT=predis`.

**`Connection refused [tcp://127.0.0.1:6379]`**
Redis server belum jalan:

```bash
sudo systemctl start redis-server
redis-cli ping
```

**Scheduler tidak jalan**
Cek urutan ini:

```bash
php artisan schedule:list          # task terdaftar?
php artisan schedule:run           # jalan manual?
crontab -l                         # entri cron ada?
sudo systemctl status cron         # service cron aktif?
```

Pastikan path project dan path PHP di crontab absolut, dan user cron punya akses tulis ke `storage/`. Kalau masih gagal, arahkan output cron ke `storage/logs/cron.log` (lihat [7.4](#74-scheduler-cron)).

**Request lain macet saat printer client terhubung (SSE)**
Naikkan `PHP_CLI_SERVER_WORKERS` di `.env`, lalu jalankan `php artisan serve --no-reload`.

**Port 8000 sudah dipakai**

```bash
php artisan serve --no-reload --port=8080
```

---

## Referensi

- [Laravel](https://laravel.com/docs)
- [Composer](https://getcomposer.org/doc/)
- [PHP 8.4](https://www.php.net/releases/8.4/en.php)
- [Node.js](https://nodejs.org/docs/latest/api/)
- [Bun](https://bun.sh/docs)
- [Vite](https://vite.dev/guide/)
- [Redis](https://redis.io/docs/)
- [Rust](https://www.rust-lang.org/learn)
- [Tauri](https://tauri.app/start/prerequisites/)
- [CUPS](https://www.cups.org/)
- [SumatraPDF](https://www.sumatrapdfreader.org/)
