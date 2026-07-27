import puppeteer, { type Browser } from 'puppeteer-core'
import chromium from '@sparticuz/chromium'
import fs from 'node:fs'

// @sparticuz/chromium only ships a Linux binary, which is correct for
// Vercel's serverless runtime (per Tech Stack Document 10.1) but does not
// run on a local Windows/Mac dev machine. Fall back to a locally installed
// Chrome/Edge for `npm run dev` so PDF export is actually testable outside
// of production.
const LOCAL_CHROME_CANDIDATES = [
  process.env.PUPPETEER_EXECUTABLE_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
]

export async function launchBrowser(): Promise<Browser> {
  const isServerless = !!process.env.VERCEL || !!process.env.AWS_LAMBDA_FUNCTION_NAME

  if (isServerless) {
    return puppeteer.launch({
      args: chromium.args,
      executablePath: await chromium.executablePath(),
      headless: true,
    })
  }

  const localExecutable = LOCAL_CHROME_CANDIDATES.find((p) => p && fs.existsSync(p))
  if (!localExecutable) {
    throw new Error(
      'No local Chrome/Edge installation found for PDF export in development. Set PUPPETEER_EXECUTABLE_PATH to a Chrome/Edge binary.'
    )
  }

  return puppeteer.launch({ executablePath: localExecutable, headless: true })
}
