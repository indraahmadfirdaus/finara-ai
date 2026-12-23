import OpenAI from 'openai'

export const DEEPSEEK_MODEL = process.env.DEEPSEEK_MODEL || 'deepseek-flash'

let _client: OpenAI | null = null

export function getDeepseekClient(): OpenAI {
  if (!_client) {
    _client = new OpenAI({
      baseURL: 'https://api.deepseek.com',
      apiKey: process.env.DEEPSEEK_API_KEY ?? 'placeholder',
    })
  }
  return _client
}
