const { Bot: TelegramBot } = require('node-telegram-bot-api')
const MongoService = require('./mongodb-service')
// const sequelizeDb = require('../models/sequelize')
// const Bot = sequelizeDb.Bot
// const BotManager = sequelizeDb.BotManager
// const { capitalize } = require('../helpers/data-helpers')

module.exports = class TelegramChatService {
  constructor({
    userEntity,
    telegramBotToken,
    chatId = null,
    requiresVerification = false,
    onTextCallback = null
  }) {
    this.userEntity = userEntity
    this.telegramBotToken = telegramBotToken
    this.chatId = chatId
    this.onTextCallback = onTextCallback
    this.requiresVerification = requiresVerification

    this.bot = new TelegramBot(this.telegramBotToken)
    this.mongoService = new MongoService({
      uri: process.env.MONGODB_URI,
      dbName: process.env.MONGODB_DB
    })

    this.verificationByChat = new Map()

    this.bot.on('message', async (ctx) => {
      const msg = ctx.message
      const chatId = this.chatId || msg.chat.id
      const text = (msg.text || '').trim()

      if (!text) return

      console.log(text)

      if (this.requiresVerification) {
        const verified = await this.isChatVerified(chatId)

        if (!verified) {
          if (text.startsWith('/login')) {
            const ok = await this.handleLogin(chatId, text)
            this.setChatVerified(chatId, ok)
            return
          }

          await this.sendMessage(chatId, this.getLoginInstructionsMessage())
          return
        }
      }

      if (text.startsWith('/buscar')) {
        await this.handleSearch(chatId, text)
      }
    })

    this.bot.startPolling().catch((error) => {
      console.error('Error en el polling de Telegram:', error)
    })
  }

  async isChatVerified(chatId) {
    if (this.verificationByChat.get(String(chatId)) === true) {
      return true
    } else {
      return await this.verificateUser(chatId)
    }
  }

  setChatVerified(chatId, value) {
    this.verificationByChat.set(String(chatId), Boolean(value))
  }

  getLoginInstructionsMessage() {
    return (
      'Necesitas verificar tu usuario antes de poder realizar búsquedas.\n\n' +
      'Envía el comando /login con el correo electrónico con el que te registraste y el código de verificación, con el formato:\n\n' +
      '/login correo@electronico.com:codigo'
    )
  }

  async handleLogin(chatId, text) {
    const payload = text.replace('/login', '').trim()

    const [emailRaw, verificationCodeRaw] = payload.split(':')
    const email = (emailRaw || '').trim()
    const verificationCode = (verificationCodeRaw || '').trim()

    if (!email || !verificationCode) {
      await this.sendMessage(chatId, this.getLoginInstructionsMessage())
      return false
    }

    const customer = await sequelizeDb[capitalize(this.userEntity)].findOne({
      where: { email }
    })

    const botManager = await BotManager.findOne({
      where: { entityId: customer.id, verificationCode }
    })

    if (!customer || !botManager || botManager.length === 0) {
      await this.sendMessage(chatId, 'Usuario no encontrado.')
      return false
    }

    if (botManager.verifiedAt) {
      await this.sendMessage(chatId, 'Este usuario ya estaba verificado.')
      return true
    }

    botManager.verifiedAt = new Date()
    botManager.chatId = chatId
    await botManager.save()

    await this.sendMessage(chatId, 'Usuario verificado correctamente.')
    return true
  }

  async handleSearch(chatId, text) {
    if (!this.onTextCallback) {
      await this.sendMessage(chatId, 'No hay servicio de búsqueda configurado.')
      return
    }

    const userQuery = text.replace('/buscar', '').trim()

    if (!userQuery) {
      await this.sendMessage(chatId, 'Indica una consulta después de /buscar. Ejemplo: /buscar pisos en Palma')
      return
    }

    const thread = await this.mongoService.insertOne('threads', {
      userQuery,
      semanticAnswer: true,
      createdAt: new Date(),
      updatedAt: new Date()
    })

    const result = await this.onTextCallback({
      userQuery,
      semanticAnswer: true,
      threadId: thread.insertedId,
      origin: 'telegram'
    })

    await this.sendMessage(chatId, result || 'No se pudo procesar tu solicitud.')
  }

  async verificateUser(chatId) {
    try {
      const botInfo = await this.bot.api.getMe()
      const bot = await Bot.findOne({ where: { name: botInfo.username } })
      const user = await BotManager.findOne({ where: { chatId, botId: bot.id } })

      if (!user) {
        return false
      }

      return true
    } catch (error) {
      console.error('Error al verificar usuario:', error)
      return false
    }
  }

  async sendMessage(chatId, message) {
    try {
      await this.bot.api.sendMessage({ chat_id: chatId, text: message })
    } catch (error) {
      console.error('Error al enviar mensaje:', error)
    }
  }

  async sendMessageToEntity(entity, message) {
    try {
      const users = await BotManager.findAll({
        where: {
          entity
        }
      })

      for (const user of users) {
        await this.bot.api.sendMessage({ chat_id: user.chatId, text: message })
      }
    } catch (error) {
      console.error('Error al enviar mensaje:', error)
    }
  }

  async sendLongTelegramMessage(telegramService, entity, message) {
    const maxLength = 3500

    for (let i = 0; i < message.length; i += maxLength) {
      const chunk = message.slice(i, i + maxLength)
      await telegramService.sendMessageToEntity(entity, chunk)
    }
  }
}