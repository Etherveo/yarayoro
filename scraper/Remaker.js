import axios from "axios";
import FormData from "form-data";
import fs from "fs";

/**
 * Scraper Remaker Enhance
 * @param {string} imagePath - Path gambar lokal (contoh: "./thumbnail.jpg")
 * @returns {Promise<{status: boolean, url?: string, message?: string}>}
 */
async function Remaker(imagePath) {
  try {
    const form = new FormData();
    form.append("type", "Enhancer");
    form.append("original_image_file", fs.createReadStream(imagePath));

    const create = await axios.post(
      "https://api.remaker.ai/api/pai/v4/ai-enhance/create-job-new",
      form,
      {
        headers: {
          ...form.getHeaders(),
          origin: "https://remaker.ai",
          referer: "https://remaker.ai/",
          "user-agent":
            "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/127.0.0.0 Mobile Safari/537.36",
          "product-code": "067003",
          "product-serial": "c118e3cb265c62a963fbab332f5fe46c",
        },
      }
    );

    const job_id = create.data?.result?.job_id;
    if (!job_id) return { status: false, message: "Gagal dapat job_id" };

    // === Cek hasil ===
    let resultUrl = null;
    for (let i = 0; i < 20; i++) {
      const res = await axios.get(
        `https://api.remaker.ai/api/pai/v4/ai-enhance/get-job/${job_id}`,
        {
          headers: {
            accept: "*/*",
            origin: "https://remaker.ai",
            referer: "https://remaker.ai/",
            "user-agent":
              "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/127.0.0.0 Mobile Safari/537.36",
            "product-code": "067003",
          },
        }
      );

      const url = res.data?.result?.output?.[0];
      if (url) {
        resultUrl = url;
        break;
      }

      await new Promise((r) => setTimeout(r, 3000)); // delay 3 detik
    }

    if (!resultUrl)
      return { status: false, message: "Timeout: hasil belum keluar" };

    return { status: true, url: resultUrl };
  } catch (err) {
    return { status: false, message: err.message };
  }
}

/* ✅ Export file */
export { Remaker };

/* === Contoh penggunaan langsung ===
(async () => {
  const result = await Remaker("./thumbnail.jpg");
  console.log(result);
})();
*/