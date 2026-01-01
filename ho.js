// ho.js

/**
 * Fungsi utama untuk menangani semua pesan masuk.
 * @param {import('@whiskeysockets/baileys').WASocket} sock - Objek koneksi Baileys.
 * @param {import('@whiskeysockets/baileys').WAMessageUpsert} m - Objek pembaruan pesan (messages.upsert).
 */
export async function handleMessage(sock, m) {
    // 1. Ekstrak pesan dan metadata
    const msg = m.messages[0];
    if (!msg.message) return; // Abaikan pesan yang tidak mengandung konten (misal: pesan status)

    // Dapatkan ID pengirim (Sender JID)
    const jid = msg.key.remoteJid; 
    
    // Dapatkan teks pesan (teks atau caption)
    const textMessage = msg.message.extendedTextMessage?.text || 
                        msg.message.conversation ||
                        msg.message.imageMessage?.caption ||
                        msg.message.videoMessage?.caption || '';

    // Filter pesan yang dikirim oleh bot itu sendiri (PENTING!)
    if (msg.key.fromMe) return;

    // Bersihkan teks (trim, lowercase untuk membandingkan perintah)
    const command = textMessage.trim().toLowerCase();

    // Log pesan masuk (opsional, untuk debugging)
    console.log(`[Pesan Masuk] Dari: ${jid.split('@')[0]} | Teks: ${command}`);

    // ===================================================
    //                  LOGIKA BOT DIMULAI DI SINI
    // ===================================================

    // Contoh 1: Perintah sederhana
    if (command === '!ping') {
        await sock.sendMessage(jid, { text: 'Pong!' });
    } 
    
    // Contoh 2: Perintah Menu
    else if (command === '!menu') {
        const menuText = `Halo! Saya Bot Layanan Anda.
Silakan gunakan perintah berikut:
!ping - Cek status bot
!menu - Tampilkan menu ini
!order - Mulai proses pemesanan`;
        await sock.sendMessage(jid, { text: menuText });
    }

    // Contoh 3: Perintah yang belum dikenali
    else if (command.startsWith('!')) {
        await sock.sendMessage(jid, { text: 'Perintah tidak dikenal. Ketik !menu untuk melihat daftar perintah.' });
    }
    
    // Catatan: Logika untuk Button, Payment, dan database akan dimasukkan di file ini.
}