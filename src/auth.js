import fs from 'fs'
import readline from 'readline'
import { google } from 'googleapis'

const SCOPES = ['https://www.googleapis.com/auth/drive.file']
const TOKEN_PATH = './src/token.json'
const CREDENTIALS_PATH = './src/credentials.json'

const credentials = JSON.parse(fs.readFileSync(CREDENTIALS_PATH))
const { client_id, client_secret, redirect_uris } = credentials.installed

const oAuth2Client = new google.auth.OAuth2(
  client_id,
  client_secret,
  redirect_uris[0]
)

async function authorize() {
  if (fs.existsSync(TOKEN_PATH)) {
    console.log('✅ token.json sudah ada')
    return
  }

  const authUrl = oAuth2Client.generateAuthUrl({
    access_type: 'offline',
    scope: SCOPES,
  })

  console.log('🔑 Buka URL ini di browser:\n')
  console.log(authUrl)

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  })

  rl.question('\nMasukkan code dari Google: ', async (code) => {
    rl.close()
    const { tokens } = await oAuth2Client.getToken(code)
    oAuth2Client.setCredentials(tokens)

    fs.writeFileSync(TOKEN_PATH, JSON.stringify(tokens, null, 2))
    console.log('\n✅ token.json berhasil dibuat')
  })
}

authorize().catch(console.error)