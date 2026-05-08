import axios from "axios"
import FormData from "form-data"
import fs from "fs"

const GhibliStyle = async (imagePath) => {
  try {
    const form = new FormData()
    form.append("image", fs.createReadStream(imagePath))

    const res = await axios.post("https://aighiblistyle.com/api/generate-image", form, {
      headers: {
        ...form.getHeaders(),
        accept: "application/json, text/plain, */*",
        "accept-language": "id-ID",
        origin: "https://aighiblistyle.com",
        referer: "https://aighiblistyle.com/en/studio-ghibli-generate",
        "user-agent":
          "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/127.0.0.0 Mobile Safari/537.36"
      }
    })

    if (res.data.success && res.data.image) {
      return { success: true, base64: res.data.image, message: res.data.message }
    } else {
      return { success: false, error: "Response API tidak valid" }
    }
  } catch (err) {
    return { success: false, error: err.response?.data || err.message }
  }
}

export default GhibliStyle

/*
// 🧪 Contoh penggunaan
import GhibliStyle from "../scraper/GhibliStyle.js"

const result = await GhibliStyle("./thumbnail.jpg")
console.log(result)
*/