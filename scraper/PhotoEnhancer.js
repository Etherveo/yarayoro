import axios from "axios";
import FormData from "form-data";
import fs from "fs";

export default async function PhotoEnhancer(imagePath) {
  try {
    const form = new FormData();
    form.append("image", fs.createReadStream(imagePath));
    form.append("enable_quality_check", "true");
    form.append("output_format", "jpg");

    const res = await axios.post(
      "https://photoenhancer.pro/api/fast-enhancer",
      form,
      {
        headers: {
          ...form.getHeaders(),
          "origin": "https://photoenhancer.pro",
          "referer":
            "https://photoenhancer.pro/upload?tool=enhance&mode=fast",
          "user-agent":
            "Mozilla/5.0 (Linux; Android 10) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/127.0.0.0 Mobile Safari/537.36",
        },
        maxBodyLength: Infinity,
        maxContentLength: Infinity,
      }
    );

    if (!res.data || !res.data.success) throw new Error("Gagal enhance gambar");

    return {
      success: true,
      url: `https://photoenhancer.pro${res.data.url}`,
      originalName: imagePath.split("/").pop(),
    };
  } catch (e) {
    return {
      success: false,
      error: e.message,
    };
  }
}

/*
Contoh penggunaan

import PhotoEnhancer from './path/to/this/file.js';

(async () => {
  try {
    const hasil = await PhotoEnhancer('./15345b25fb27d41a84edbfd89f471e46.jpg');
    console.log(hasil);
  } catch (err) {
    console.error(err);
  }
})();
*/