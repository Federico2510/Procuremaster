import { spawn } from 'node:child_process'
import mammoth from 'mammoth'
import * as XLSX from 'xlsx'

// pdf-parse (via its pdf.js dependency) fails with "bad XRef entry" on
// perfectly valid PDFs whenever it runs in the same process as an
// @supabase/supabase-js Storage download — confirmed by isolating the two
// libraries: identical bytes parse fine alone, but fail after any
// admin.storage.from().download() call has happened earlier in the same
// process, even parsing an unrelated buffer. The exact internal conflict
// wasn't worth chasing further; running the parse in a fresh child process
// sidesteps whatever module-level state gets corrupted, and is reliable in
// every case tested. Uses spawn() with manual stdin write/end rather than
// execFile's `input` option, which was observed to hang indefinitely in this
// environment instead of closing the child's stdin stream.
async function extractPdfTextIsolated(buffer: Buffer): Promise<string> {
  const script = `
    const pdfParse = require('pdf-parse/lib/pdf-parse.js');
    let chunks = [];
    process.stdin.on('data', (c) => chunks.push(c));
    process.stdin.on('end', () => {
      pdfParse(Buffer.concat(chunks)).then((r) => {
        process.stdout.write(JSON.stringify({ text: r.text }));
      }).catch((e) => {
        process.stderr.write(e.message || String(e));
        process.exitCode = 1;
      });
    });
  `

  const { stdout, stderr, code } = await new Promise<{ stdout: string; stderr: string; code: number | null }>(
    (resolve, reject) => {
      const child = spawn('node', ['-e', script], { stdio: ['pipe', 'pipe', 'pipe'] })
      let stdout = ''
      let stderr = ''
      child.stdout.on('data', (d: Buffer) => {
        stdout += d.toString('utf-8')
      })
      child.stderr.on('data', (d: Buffer) => {
        stderr += d.toString('utf-8')
      })
      child.on('error', reject)
      child.on('close', (code) => resolve({ stdout, stderr, code }))
      child.stdin.write(buffer)
      child.stdin.end()
    }
  )

  if (code !== 0) {
    throw new Error(stderr || 'PDF parsing failed')
  }

  const parsed = JSON.parse(stdout) as { text: string }
  return parsed.text.trim()
}

export async function extractText(buffer: Buffer, fileType: 'pdf' | 'docx' | 'xlsx'): Promise<string> {
  if (fileType === 'pdf') {
    return extractPdfTextIsolated(buffer)
  }

  if (fileType === 'docx') {
    const result = await mammoth.extractRawText({ buffer })
    return result.value.trim()
  }

  // xlsx
  const workbook = XLSX.read(buffer, { type: 'buffer' })
  const parts: string[] = []
  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName]
    if (!sheet) continue
    parts.push(`--- Sheet: ${sheetName} ---`)
    parts.push(XLSX.utils.sheet_to_csv(sheet))
  }
  return parts.join('\n').trim()
}
