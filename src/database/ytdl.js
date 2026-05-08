import axios from 'axios';

// Fungsi untuk mendapatkan CSRF Token
async function getCsrfToken() {
 try {
 const response = await axios.get('https://www.clipto.com/api/csrf', {
 headers: {
 'accept': 'application/json, text/plain, */*',
 'accept-language': 'id-ID',
 'sec-ch-ua': '"Chromium";v="127", "Not)A;Brand";v="99", "Microsoft Edge Simulate";v="127", "Lemur";v="127"',
 'sec-ch-ua-mobile': '?1',
 'sec-ch-ua-platform': '"Android"',
 'sec-fetch-dest': 'empty',
 'sec-fetch-mode': 'cors',
 'sec-fetch-site': 'same-origin',
 'Referer': 'https://www.clipto.com/id/media-downloader/youtube-downloader',
 'Referrer-Policy': 'strict-origin-when-cross-origin',
 },
 });
 return response.data.csrfToken;
 } catch (error) {
 console.error('Gagal mendapatkan CSRF Token:', error.message);
 return null;
 }
}

// Fungsi untuk mengambil data video dari Clipto
async function fetchVideoData(url, csrfToken) {
 try {
 const response = await axios.post(
 'https://www.clipto.com/api/youtube',
 { url },
 {
 headers: {
 'accept': 'application/json, text/plain, */*',
 'accept-language': 'id-ID',
 'content-type': 'application/json',
 'sec-ch-ua': '"Chromium";v="127", "Not)A;Brand";v="99", "Microsoft Edge Simulate";v="127", "Lemur";v="127"',
 'sec-ch-ua-mobile': '?1',
 'sec-ch-ua-platform': '"Android"',
 'sec-fetch-dest': 'empty',
 'sec-fetch-mode': 'cors',
 'sec-fetch-site': 'same-origin',
 'Referer': 'https://www.clipto.com/id/media-downloader/youtube-downloader',
 'Referrer-Policy': 'strict-origin-when-cross-origin',
 'Cookie': `XSRF-TOKEN=${csrfToken}`,
 },
 }
 );
 return response.data;
 } catch (error) {
 console.error('Gagal mengambil data video:', error.message);
 return null;
 }
}

// Contoh penggunaan
const youtubeUrl = 'https://youtu.be/A1u9_AHHgHg?si=XK85CNHVlVFA33cT';
const csrfToken = await getCsrfToken();
if (csrfToken) {
 const videoData = await fetchVideoData(youtubeUrl, csrfToken);
 console.log(videoData);
}