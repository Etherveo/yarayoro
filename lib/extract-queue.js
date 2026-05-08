import fs from 'fs'
import path from 'path'
import { extractUniversal } from './extracter.js'

const DB_PATH = path.resolve('./src/database/extract-queue.json')

let isProcessing = false
let queue = []

// ============================
// Load & Save
// ============================

function loadQueue() {
    if (!fs.existsSync(DB_PATH)) return []
    try {
        const data = JSON.parse(fs.readFileSync(DB_PATH))
        // Validasi agar data selalu array
        return Array.isArray(data) ? data : []
    } catch {
        return []
    }
}

function saveQueue() {
    fs.writeFileSync(DB_PATH, JSON.stringify(queue, null, 2))
}

function delay(ms) {
    return new Promise(res => setTimeout(res, ms))
}

// ============================
// Tambah ke Queue
// ============================

export async function addToExtractQueue({ filePath, fileSize, chatId, conn }) {
    // Reload queue terbaru untuk menghindari race condition data lama
    queue = loadQueue()

    // Cek file duplikat di antrian (berdasarkan path)
    const duplicate = queue.find(q => q.filePath === filePath)
    if (duplicate) {
        return { duplicate: true, position: queue.indexOf(duplicate) + 1 }
    }

    // Push data baru
    queue.push({ filePath, fileSize, chatId })
    saveQueue()

    const position = queue.length

    // Trigger proses (jangan await ini agar return position langsung jalan)
    processQueue(conn)

    return { position }
}

// ============================
// Proses Queue
// ============================

async function processQueue(conn) {
    if (isProcessing) return
    if (!queue.length) return

    isProcessing = true

    // Loop selama antrian masih ada
    while (queue.length > 0) {
        // Ambil item pertama tanpa menghapusnya dulu (peek)
        const current = queue[0]
        const fileName = path.basename(current.filePath)

        try {
            // Notifikasi Mulai
            await conn.sendMessage(current.chatId, {
                text: `🏗️ *Mengekstrak...*\n📦 File: ${fileName}\n⏳ Mohon tunggu sebentar.`
            })
            
            await delay(2000)

            // Proses Ekstraksi Universal (RAR/ZIP)
            await extractUniversal(current.filePath)

            // Notifikasi Sukses
            await conn.sendMessage(current.chatId, {
                text: `✅ *Ekstraksi Selesai!*\n📂 Lokasi: ${path.dirname(current.filePath)}`
            })

        } catch (err) {
            console.error(err)
            // Notifikasi Gagal
            await conn.sendMessage(current.chatId, {
                text: `❌ *Gagal Ekstraksi*\nFile: ${fileName}\nError: ${err.message || err}`
            })
        }

        // Hapus item yang sudah selesai diproses dari array & save
        queue.shift()
        saveQueue()

        // Jeda sedikit agar CPU nafas
        await delay(2000)

        // Notifikasi ke antrian berikutnya (jika ada)
        if (queue.length > 0) {
            const next = queue[0]
            await conn.sendMessage(next.chatId, {
                text: `🔔 *Giliran Anda!* \nSistem mulai memproses file Anda sekarang.`
            })
        }
        await delay(2000)
    }

    isProcessing = false
}