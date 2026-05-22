import { execSync } from 'child_process'
import fs from 'fs'
import path from 'path'

function getModifiedFiles() {
  try {
    const stdout = execSync('git status --porcelain', { encoding: 'utf8' })
    const files = []
    const lines = stdout.split('\n')
    for (const line of lines) {
      if (!line.trim()) continue
      const status = line.slice(0, 2)
      const filePath = line.slice(3).trim()

      // Only process existing JS/TS files
      if (
        (filePath.endsWith('.ts') ||
          filePath.endsWith('.tsx') ||
          filePath.endsWith('.js') ||
          filePath.endsWith('.jsx')) &&
        fs.existsSync(filePath)
      ) {
        files.push(filePath)
      }
    }
    return files
  } catch (err) {
    return []
  }
}

function checkDensity(filePath) {
  try {
    const content = fs.readFileSync(filePath, 'utf8')
    const lines = content.split(/\r?\n/)
    let totalLines = 0
    let commentLines = 0
    let inJSDoc = false
    let inBlockComment = false

    for (let line of lines) {
      const trimmed = line.trim()
      if (!trimmed) continue

      totalLines++

      if (inJSDoc) {
        if (trimmed.includes('*/')) {
          inJSDoc = false
        }
        continue
      }

      if (inBlockComment) {
        commentLines++
        if (trimmed.includes('*/')) {
          inBlockComment = false
        }
        continue
      }

      if (trimmed.startsWith('/**')) {
        if (!trimmed.includes('*/')) {
          inJSDoc = true
        }
        continue
      }

      if (trimmed.startsWith('/*')) {
        commentLines++
        if (!trimmed.includes('*/')) {
          inBlockComment = true
        }
        continue
      }

      if (trimmed.startsWith('//')) {
        // Directive comments are exempt
        if (
          /^\/\/\s*(eslint-disable|@ts-|prettier-ignore|noinspection|NOLINT|nosec|nolint|istanbul)/.test(
            trimmed
          )
        ) {
          continue
        }
        commentLines++
      }
    }

    if (totalLines < 10) return null

    const ratio = Math.round((commentLines * 100) / totalLines)
    if (ratio > 30) {
      return {
        fileName: path.basename(filePath),
        ratio,
        commentLines,
        totalLines,
      }
    }
  } catch (e) {
    // ignore read errors
  }
  return null
}

function main() {
  const files = getModifiedFiles()
  const warnings = []
  for (const file of files) {
    const result = checkDensity(file)
    if (result) {
      warnings.push(
        `WARNING: ${result.fileName} has ${result.ratio}% comment density (${result.commentLines}/${result.totalLines} non-blank lines). Comments exceeding 30% often indicate AI slop -- restating what code obviously does. Remove comments that add no value beyond what the code communicates. JSDoc/docstrings for public APIs and directive comments are already excluded from this count.`
      )
    }
  }
  if (warnings.length > 0) {
    console.log(warnings.join('\n\n'))
  }
}

main()
