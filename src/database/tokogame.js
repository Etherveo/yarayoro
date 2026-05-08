import fetch from 'node-fetch';
import QRCode from 'qrcode';
import axios from 'axios';
import FormData from 'form-data';

async function createOrder() {
 const url = "https://api.tokogame.com/core/v1/orders/create-order";
 const headers = {
 "accept": "application/json, text/plain, */*",
 "accept-language": "id-ID",
 "content-type": "application/json",
 "priority": "u=1, i",
 "sec-ch-ua": "\"Chromium\";v=\"127\", \"Not)A;Brand\";v=\"99\", \"Microsoft Edge Simulate\";v=\"127\", \"Lemur\";v=\"127\"",
 "sec-ch-ua-mobile": "?1",
 "sec-ch-ua-platform": "\"Android\"",
 "sec-fetch-dest": "empty",
 "sec-fetch-mode": "cors",
 "sec-fetch-site": "same-site",
 "x-app-instance-id": "5b41e9d0800f454182ac539051b61f40",
 "x-channel-id": "undefined",
 "x-currency": "IDR",
 "x-language": "ID",
 "x-original-url": "https://www.tokogame.com/id-id/digital/dana-top-up-murah?gad_source=1&gad_campaignid=22596211094&gbraid=0AAAAA-lL83VfvHAwSsht3YEeuj9Fscg33&gclid=EAIaIQobChMIsvTqhuz6jwMVXSqDAx1DgAa7EAAYASAAEgKbnvD_BwE",
 "x-region": "ID",
 "x-request-id": "fada29fe-0275-4048-b273-8d9653e57415",
 "x-secret-id": "73c56182388c2c5dc52a1baabeb35650f16c710e7063c2badd1faa352b1d9793",
 "cookie": "_gcl_gs=2.1.k1$i1759041495$u258901519; _gcl_au=1.1.658015035.1759041508; _gcl_aw=GCL.1759041509.EAIaIQobChMIsvTqhuz6jwMVXSqDAx1DgAa7EAAYASAAEgKbnvD_BwE; _tt_enable_cookie=1; _ttp=01K67GPNGK6EW40H3F1PST7QJC_.tt.1; _uetsid=be7239209c3511f0aecab90f55f9d8a2; _uetvid=be72dee09c3511f0a3e317c73bfbb93c; _clck=r8e6q4%5E2%5Efzp%5E0%5E2097; _clsk=1e54q4l%5E1759041510877%5E1%5E1%5Eo.clarity.ms%2Fcollect; ttcsid=1759041508900::4FjGHXXLagLoVsnS7wlL.1.1759041539774.0; ttcsid_CI1G3L3C77U0O25F1RSG=1759041508897::My8v_TSCAbqrJ9FKxnO9.1.1759041539776.0",
 "Referer": "https://www.tokogame.com/",
 "Referrer-Policy": "origin-when-cross-origin"
 };

 const body = {
 "contact": {
 "emailAddress": "",
 "phoneNumber": "+6283849737975"
 },
 "paymentMethod": "QRIS_ID_BNC",
 "productId": "67ca818d93cbad5184377578",
 "productPackageCode": "20000",
 "questionnaireAnswers": [
 {
 "questionnaire": {
 "code": "userid",
 "inputType": "STRING",
 "regexValidation": {
 "regex": "^08\\d{8,12}$",
 "errorMessages": [
 {
 "language": "ID",
 "title": "Format Nomor HP Salah",
 "body": "Format nomor HP salah. Mohon masukkan nomor yang dimulai dengan 08 dan memiliki 10 hingga 14 digit, tanpa spasi. Mohon benarkan lalu dicoba lagi ya ka :D"
 },
 {
 "language": "EN",
 "title": "Invalid Phone Number",
 "body": "Phone number is not valid. Please enter a number starting with 08 and containing 10 to 14 digits, without any spaces. Please fix and try again :D"
 }
 ]
 },
 "translations": [
 {
 "language": "ID",
 "question": "Masukkan No. HP",
 "description": "Nomor HP",
 "choices": []
 }
 ]
 },
 "answer": "083849737975"
 }
 ]
 };

 try {
 console.log("🔍 Membuat order...");
 const response = await fetch(url, {
 method: "POST",
 headers: headers,
 body: JSON.stringify(body),
 });
 const result = await response.json();

 // Menampilkan informasi penting
 console.log("\n✅ Order berhasil dibuat!");
 console.log("----------------------------------------");
 console.log("ID Order:", result.data.id);
 console.log("Kode Order:", result.data.code);
 console.log("Status Pembayaran:", result.data.paymentStatus);
 console.log("Status Proses:", result.data.processingStatus);
 console.log("Nomor HP:", result.data.contact.phoneNumber);
 console.log("Metode Pembayaran:", result.data.paymentMethodDisplayText);
 console.log("Produk:", result.data.product.translations[0].title);
 console.log("Paket:", result.data.productPackage.translations[0].title);
 console.log("Total Harga:", `Rp ${(result.data.totalPriceInCents / 100).toLocaleString('id-ID')}`);
 console.log("Waktu Kedaluwarsa:", result.data.expiryDate);

 // Generate QR code sebagai buffer (tanpa menyimpan ke file)
 const qrString = result.data.checkoutUrl.qr;
 const qrBuffer = await QRCode.toBuffer(qrString);

 // Upload QR code buffer langsung ke CodeTeam
 const qrUrl = await uploadQRCodeBuffer(qrBuffer, "qrcode.png");
 console.log("\n🔗 Link QR Code:", qrUrl);
 } catch (error) {
 console.error("\n⚠️ Error:", error.message);
 }
}

async function uploadQRCodeBuffer(buffer, fileName) {
 try {
 const form = new FormData();
 form.append("file", buffer, {
 filename: fileName,
 contentType: "image/png",
 });
 form.append("duration", "24h");

 const res = await axios.post("https://cloud.codeteam.my.id/api/upload", form, {
 headers: {
 ...form.getHeaders(),
 "accept": "*/*",
 "accept-language": "id-ID",
 "origin": "https://cloud.codeteam.my.id",
 "priority": "u=1, i",
 "referer": "https://cloud.codeteam.my.id/",
 "sec-ch-ua": '"Chromium";v="127", "Not)A;Brand";v="99", "Microsoft Edge Simulate";v="127", "Lemur";v="127"',
 "sec-ch-ua-mobile": "?1",
 "sec-ch-ua-platform": '"Android"',
 "sec-fetch-dest": "empty",
 "sec-fetch-mode": "cors",
 "sec-fetch-site": "same-origin",
 "user-agent": "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/127.0.0.0 Mobile Safari/537.36"
 }
 });

 if (res.data.success) {
 const qrUrl = "https://cloud.codeteam.my.id" + res.data.files[0].url;
 console.log("✅ QR code berhasil di-upload!");
 return qrUrl;
 } else {
 console.log("❌ Upload QR code gagal:", res.data);
 return null;
 }
 } catch (err) {
 console.error("⚠️ Error upload QR code:", err.message);
 return null;
 }
}

createOrder();