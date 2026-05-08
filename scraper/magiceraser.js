import axios from 'axios'
import FormData from 'form-data'
import fs from 'fs'

function randomProductCode() {
  const randomNum = Math.floor(Math.random() * 900000) + 100000
  return '06' + String(randomNum).slice(2)
}

function randomUUID() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = Math.random() * 16 | 0
    const v = c === 'x' ? r : (r & 0x3 | 0x8)
    return v.toString(16)
  })
}

export async function removeWatermark(imagePath) {
  try {
    const form = new FormData()
    form.append('original_image_file', fs.createReadStream(imagePath))
    const productCode = randomProductCode()
    const productSerial = randomUUID()
    const createRes = await axios.post(
      'https://api.magiceraser.org/api/magiceraser/v3/ai-image-watermark-remove-auto/create-job',
      form,
      {
        headers: {
          ...form.getHeaders(),
          'accept': '*/*',
          'origin': 'https://magiceraser.org',
          'referer': 'https://magiceraser.org/',
          'user-agent': 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/127.0.0.0 Mobile Safari/537.36',
          'product-code': productCode,
          'product-serial': productSerial
        }
      }
    )
    const jobId = createRes.data?.result?.job_id
    if (!jobId) throw new Error('Gagal membuat job.')
    const statusUrl = `https://api.magiceraser.org/api/magiceraser/v2/ai-remove-object/get-job/${jobId}`
    let jobResult = null
    for (let i = 0; i < 10; i++) {
      const res = await axios.get(statusUrl, {
        headers: {
          'accept': '*/*',
          'origin': 'https://magiceraser.org',
          'referer': 'https://magiceraser.org/',
          'user-agent': 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/127.0.0.0 Mobile Safari/537.36'
        }
      })
      if (res.data?.result?.output_url?.length) {
        jobResult = res.data.result
        break
      }
      await new Promise(r => setTimeout(r, 2000))
    }
    if (!jobResult) throw new Error('Gagal mendapatkan hasil job.')
    return {
      status: true,
      job_id: jobId,
      product_code: productCode,
      product_serial: productSerial,
      input_url: jobResult.input_url,
      output_url: jobResult.output_url[0],
      message: 'Berhasil menghapus watermark 🎉'
    }
  } catch (err) {
    return {
      status: false,
      error: err.message,
      message: 'Terjadi error saat proses watermark 😢'
    }
  }
}
/*
const hasil = await removeWatermark('./thumbnail.jpg')
console.log(hasil)
*/