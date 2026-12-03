const runBotRagQuery = require('../ia/telegram/bot-rag.js')

const services = {
  ragTelegramChatService: new (require('../services/telegram-chat-service'))({
    userEntity: 'user',
    telegramBotToken: process.env.TELEGRAM_RAG_BOT_TOKEN,
    chatId: null,
    requiresVerification: false,
    onTextCallback: async (userText) => {
      return await runBotRagQuery(userText)
    }
  }),
  errorsTelegramChatService: new (require('../services/telegram-chat-service'))({
    userEntity: 'user',
    telegramBotToken: process.env.TELEGRAM_ERROR_BOT_TOKEN,
    chatId: null,
    requiresVerification: false,
    onTextCallback: null
  })
}

function createServiceMiddleware(serviceName) {
  return (req, res, next) => {
    req[serviceName] = services[serviceName]
    next()
  }
}

module.exports = Object.keys(services).reduce((middlewares, serviceName) => {
  middlewares[`${serviceName}Middleware`] = createServiceMiddleware(serviceName)
  return middlewares
}, {})