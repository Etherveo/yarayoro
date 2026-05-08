import axios from 'axios'

export async function scrapeBlackbox(prompt) {
  const url = 'https://www.blackbox.ai/api/chat'

  const headers = {
    'authority': 'www.blackbox.ai',
    'accept': '*/*',
    'accept-language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7',
    'content-type': 'application/json',
    'cookie': 'sessionId=1ef130b0-ffe7-4e75-ae34-51867f22bb04; render_app_version_affinity=dep-d1qdojjipnbc738ulm6g;',
    'origin': 'https://www.blackbox.ai',
    'referer': 'https://www.blackbox.ai/',
    'user-agent': 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Mobile Safari/537.36',
    'sec-ch-ua': '"Chromium";v="137", "Not/A)Brand";v="24"',
    'sec-ch-ua-mobile': '?1',
    'sec-ch-ua-platform': '"Android"',
    'sec-fetch-dest': 'empty',
    'sec-fetch-mode': 'cors',
    'sec-fetch-site': 'same-origin'
  }

  const data = {
    messages: [{
      role: 'user',
      content: prompt,
      id: 'Cw0hPk9'
    }],
    id: 'NMxpOEZ',
    previewToken: null,
    userId: null,
    codeModelMode: true,
    trendingAgentMode: {},
    isMicMode: false,
    userSystemPrompt: null,
    maxTokens: 1024,
    playgroundTopP: null,
    playgroundTemperature: null,
    isChromeExt: false,
    githubToken: '',
    clickedAnswer2: false,
    clickedAnswer3: false,
    clickedForceWebSearch: false,
    visitFromDelta: true,
    isMemoryEnabled: false,
    mobileClient: false,
    userSelectedModel: null,
    userSelectedAgent: 'VscodeAgent',
    validated: 'a38f5889-8fef-46d4-8ede-bf4668b6a9bb',
    imageGenerationMode: false,
    imageGenMode: 'autoMode',
    webSearchModePrompt: false,
    deepSearchMode: false,
    domains: null,
    vscodeClient: false,
    codeInterpreterMode: false,
    customProfile: {
      name: '',
      occupation: '',
      traits: [],
      additionalInfo: '',
      enableNewChats: false
    },
    webSearchModeOption: {
      autoMode: true,
      webMode: false,
      offlineMode: false
    },
    session: null,
    isPremium: false,
    subscriptionCache: null,
    beastMode: false,
    reasoningMode: false,
    designerMode: false,
    workspaceId: '',
    asyncMode: false,
    integrations: {},
    isTaskPersistent: false,
    selectedElement: null
  }

  const res = await axios.post(url, data, { headers })
  return res.data
}