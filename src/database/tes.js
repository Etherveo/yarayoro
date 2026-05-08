import fetch from "node-fetch"

const getPvZStockData = async () => {
 try {
 const fetchJson = async (url) => {
 const res = await fetch(url, {
 headers: {
 accept: "*/*",
 "accept-language": "id-ID",
 priority: "u=1, i",
 Referer: "https://plantsvsbrainrots.com/stock",
 },
 method: "GET"
 })
 return res.json()
 }

 const [weatherData, stockData] = await Promise.all([
 fetchJson("https://plantsvsbrainrots.com/api/latest-message?channel=weather"),
 fetchJson("https://plantsvsbrainrots.com/api/latest-message?channel=stock")
 ])

 const cleanText = (text = "") => text
 .replace(/<:[^>]+>/g, "")
 .replace(/<t:\d+:R>/g, "")
 .replace(/\*\*/g, "")
 .replace(/`/g, "")
 .replace(/Weather expires in:/gi, "")
 .replace(/Stock Changes in:/gi, "")
 .trim()

 const latestWeather = weatherData[0]
 const latestWeatherEmbed = latestWeather?.embeds?.[0]
 const latestWeatherText = cleanText(latestWeatherEmbed?.description || "")
 const latestWeatherTime = latestWeather
 ? new Date(latestWeather.createdAt).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })
 : null

 const latestStock = stockData[0]
 const stockEmbed = latestStock?.embeds?.[0] || {}
 const stockDesc = cleanText(stockEmbed.description || "")
 const stockTime = latestStock
 ? new Date(latestStock.createdAt).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })
 : "-"

 const stockHistory = (stockData.slice(1) || []).map((item, i) => {
 const embed = item.embeds?.[0]
 const desc = cleanText(embed?.description || "")
 if (!desc) return null
 const date = new Date(item.createdAt).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })
 return `📦 *Stock #${i + 1}*\n🕒 ${date}\n${desc}`
 }).filter(Boolean)

 let sections = []

 if (latestWeatherText) {
 sections.push(`🌦️ *Latest Weather*\n────────────────────\n🌦️ ${latestWeatherText}\n🕒 ${latestWeatherTime}`)
 } else {
 sections.push(`🌦️ *Latest Weather*`)
 }

 if (stockDesc) {
 sections.push(`🌿 *Latest Stock*\n────────────────────\n🕒 Updated (WIB): ${stockTime}\n\n${stockDesc}`)
 }

 if (stockHistory.length > 0) {
 sections.push(`🧾 *Stock History*\n────────────────────\n${stockHistory.join("\n\n────────────────────\n\n")}`)
 }

 const output = sections.join("\n\n").replace(/\n{3,}/g, "\n\n").trim()
 console.log(output)
 } catch (err) {
 console.error("❌ Error:", err)
 }
}

getPvZStockData()