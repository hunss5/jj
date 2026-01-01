// index.js

import { 
    makeWASocket, 
    useMultiFileAuthState, 
    DisconnectReason,
    fetchLatestBaileysVersion 
} from '@whiskeysockets/baileys';
import pino from 'pino';
import * as readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import chalk from 'chalk'; // Tambahkan chalk untuk pewarnaan header

// Pastikan Anda sudah menginstal: npm install chalk

// IMPOR FUNGSI HANDLER DARI FILE HO.JS
import { handleMessage } from './ho.js'; 

// >>> MODIFIKASI LOGGER <<<
// Menggunakan pino-pretty untuk output yang lebih mudah dibaca saat debugging (HANYA UNTUK DEV)
const logger = pino({ 
    level: 'info' // Atur ke 'info' atau 'debug' saat DEVELOPMENT
}, pino.transport({
    target: 'pino-pretty',
    options: {
        colorize: true,
        ignore: 'pid,hostname', // Abaikan ID proses dan hostname
        translateTime: 'SYS:HH:MM:ss Z',
    }
}));


// ===================================================
//              HELPER FUNCTIONS (READLINE & STYLING)
// ===================================================

/** Menampilkan Header Bot */
function displayHeader(version) {
    console.clear(); // Bersihkan terminal
    console.log(chalk.red.bold('========================================'));
    console.log(chalk.cyan.bold('      🤖 WHATSAPP BOT INTERFACE 🤖     '));
    console.log(chalk.yellow(`      Status: Menghubungkan...`));
    console.log(chalk.magenta(`      Baileys Version: ${version}`));
    console.log(chalk.red.bold('========================================'));
}


async function getLoginChoice() {
    const rl = readline.createInterface({ input, output });

    console.log(chalk.blue.bold('\n\n[PROMPT] Pilih Metode Login:'));
    console.log(chalk.green('  1.') + ' QR Code (Pindai sesi)');
    console.log(chalk.green('  2.') + ' Pairing Code (Masukkan kode 8 digit)');
    console.log(chalk.red('  3.') + ' Keluar');

    let choice = await rl.question(chalk.yellow.bold('=> Masukkan Pilihan (1/2/3): '));
    rl.close();
    
    // Validasi pilihan
    if (choice !== '1' && choice !== '2' && choice !== '3') {
        console.log(chalk.red.bold('Pilihan tidak valid. Menggunakan default: QR Code.'));
        return '1';
    }
    
    return choice;
}

async function getPhoneNumber() {
    const rl = readline.createInterface({ input, output });
    
    let number = await rl.question(chalk.yellow.bold('=> Masukkan Nomor WA Anda (Format: 628xxxx): '));
    rl.close();
    
    return number.replace(/[^0-9]/g, '');
}


// ===================================================
//              FUNGSI KONEKSI UTAMA
// ===================================================

async function connectToWhatsApp() {
    
    const { state, saveCreds } = await useMultiFileAuthState('auth_info_baileys');
    const { version } = await fetchLatestBaileysVersion();
    
    // Tampilkan header saat start
    displayHeader(version.join('.'));

    let socketOptions = { /* ... */ };
    let numberForPairing = '';
    
    // --- Proses Login Hanya Jika Belum Terdaftar ---
    if (!state.creds.registered) {
        
        const choice = await getLoginChoice();

        if (choice === '3') {
            console.log(chalk.red.bold('\n[EXIT] Program dihentikan oleh pengguna.'));
            process.exit(0); // Keluar dari program
        }
        
        if (choice === '1') {
            // QR Code
            socketOptions.printQRInTerminal = true;
            logger.info('Pilihan QR Code: Siapkan HP Anda untuk memindai.');
        } else {
            // Pairing Code
            socketOptions.printQRInTerminal = false;
            socketOptions.pairingCode = true;
            
            numberForPairing = await getPhoneNumber();
            socketOptions.phoneNumber = numberForPairing;
        }
    } else {
        logger.info('Sesi Ditemukan. Mencoba menyambungkan ulang...');
    }
    
    // 3. Membuat koneksi socket WhatsApp
    const sock = makeWASocket({
        ...socketOptions, // Gabungkan semua opsi
        auth: state,
        browser: ['Custom Bot', 'safari', '1.0.0'],
        logger: logger, // Gunakan logger yang sudah diatur
    });

    // Tampilkan Pairing Code jika dipilih
    if (!sock.authState.creds.registered && numberForPairing) {
        const code = await sock.requestPairingCode(numberForPairing); 
        
        console.log(chalk.green.bold(`\n[SUCCESS] Kode Pairing Anda: ${chalk.yellow.bold.underline(code)}`));
        console.log(chalk.dim('   Gunakan kode ini di HP Anda (Pengaturan > Perangkat Tertaut > Tautkan dengan nomor telepon)'));
    }

    // --- EVENT HANDLERS ---
    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('connection.update', (update) => {
        const { connection, lastDisconnect } = update;

        if (connection === 'close') {
            const statusCode = lastDisconnect.error?.output?.statusCode;
            const shouldReconnect = statusCode !== DisconnectReason.loggedOut;
            
            logger.warn(`Koneksi ditutup (Kode: ${statusCode}). Coba sambung ulang: ${shouldReconnect}`);
            
            if (shouldReconnect) {
                // Beri jeda sebentar sebelum mencoba sambung ulang
                setTimeout(() => connectToWhatsApp(), 5000); 
            } else {
                logger.error('Sesi terputus total (Logged Out). Hapus folder auth_info_baileys dan jalankan ulang.');
            }
        } else if (connection === 'open') {
            console.log(chalk.green.bold('\n[CONNECTED] Bot Berhasil Terhubung!'));
            logger.info('Bot berjalan dan siap menerima pesan.');
        }
    });

    sock.ev.on('messages.upsert', async (m) => {
        await handleMessage(sock, m); 
    });

    return sock;
}

// Jalankan fungsi koneksi
connectToWhatsApp();