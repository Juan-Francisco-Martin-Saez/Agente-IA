module.exports = async function runBotRagQuery({ userQuery, semanticAnswer, threadId, origin }) {
  try {
    return "hello"
  } catch (error) {
    console.error('Error en runQuery:', error)
    return null
  }
}