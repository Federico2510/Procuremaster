import { GoogleGenerativeAI } from '@google/generative-ai'

// gemini-1.5-pro-latest (Tech Stack doc's pinned model) has been retired by
// Google. gemini-flash-latest is the current model confirmed working with
// this project's API key — it has the same 1M-token context window that
// was the original rationale for picking a "pro" tier model, letting long
// vendor contracts be processed in a single call without chunking.
const MODEL_NAME = 'gemini-flash-latest'

let genAI: GoogleGenerativeAI | null = null

function getClient() {
  if (!genAI) {
    genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!)
  }
  return genAI
}

export function getGeminiModel() {
  return getClient().getGenerativeModel({
    model: MODEL_NAME,
    generationConfig: {
      responseMimeType: 'application/json',
    },
  })
}

/**
 * Calls Gemini with a prompt and parses the response as JSON. Gemini is
 * instructed (via responseMimeType) to return JSON only, but model output
 * is never trusted blindly — a parse failure surfaces as a clear error
 * rather than corrupting downstream data.
 */
export async function generateJson<T>(prompt: string): Promise<T> {
  const model = getGeminiModel()
  const result = await model.generateContent(prompt)
  const text = result.response.text()

  try {
    return JSON.parse(text) as T
  } catch {
    throw new Error(`Gemini returned non-JSON output: ${text.slice(0, 200)}`)
  }
}
