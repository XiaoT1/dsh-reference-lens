/**
 * Pure extraction logic for the reference lens.
 *
 * This module is deliberately dependency-free: the projection's fold must be
 * synchronous, deterministic, and derived only from the committed assistant
 * message. Reading the referenced file happens separately in the browser,
 * through the Host's session-authorized workspaceFiles Remote.
 */

export const PROJECTION_KEY = 'referenceLens'
export const STATE_VERSION = 3

const MAX_MESSAGES = 160
const MAX_REFS_PER_MESSAGE = 48
const MAX_QUOTE = 240
const MAX_PREVIEW = 110

const FILE_EXTENSIONS = new Set([
  'md', 'markdown', 'mdx', 'txt', 'text', 'rst', 'adoc', 'org',
  'json', 'jsonl', 'json5', 'jsonc', 'yml', 'yaml', 'toml', 'ini', 'cfg', 'conf', 'env',
  'ts', 'tsx', 'mts', 'cts', 'js', 'jsx', 'mjs', 'cjs', 'py', 'pyi', 'rb', 'go', 'rs',
  'java', 'kt', 'kts', 'cs', 'c', 'h', 'cc', 'cpp', 'hpp', 'swift', 'scala', 'php', 'lua',
  'css', 'scss', 'sass', 'less', 'html', 'htm', 'xml', 'svg', 'vue', 'svelte', 'astro',
  'csv', 'tsv', 'sql', 'graphql', 'gql', 'proto', 'sh', 'bash', 'zsh', 'fish', 'ps1', 'bat', 'cmd',
  'ipynb', 'tex', 'r', 'dart', 'vue', 'srt', 'log',
  'doc', 'docx', 'rtf', 'odt', 'pages',
  'xls', 'xlsx', 'ods', 'numbers',
  'ppt', 'pptx', 'odp', 'key',
  'pdf',
])

const SPECIAL_NAMES = /^(?:readme|license|licence|dockerfile|makefile|procfile|gemfile|rakefile)$/i
const RULE_BASENAME = /^(?:agents?|claude|gemini|rules?|guidelines?|skills?|skill|\.?cursorrules|\.?windsurfrules|\.?clinerules)\.(?:md|mdc|txt)$/i
const RULE_SEGMENT = /^(?:\.?rules?|guidelines?|polic(?:y|ies)|skills?|prompts?|instructions?|standards?|规范|规则|制度|约束|sop)$/i
const RULE_SEGMENT_LOOSE = /规则|规范|制度|约束|规则系统|guideline|rules?|policies|policy|sop/i
const FILE_READ_TOOL = /^(?:read|read_file|file_read|view_file|view_text_file|open_file|read_text_file|read_many_files|read_multiple_files|cat)$/i
const FILE_SEARCH_TOOL = /^(?:grep|grep_search|search_files|find_in_files|ripgrep|rg)$/i
const FILE_WRITE_TOOL = /^(?:write|write_file|file_write|edit|edit_file|file_edit|multi_edit|create_file|create_text_file|patch_file)$/i
const PATCH_TOOL = /^(?:apply_patch|patch)$/i
const SHELL_TOOL = /^(?:pwsh|bash|powershell|shell|cmd|sh|zsh|exec_command|run_command)$/i
const SHELL_PATH_TOKEN = /(?:[A-Za-z]:[\\/]|\.{1,2}[\\/]|\/)?(?:[\p{L}\p{N}_.@()+~\-]+[\\/])*[\p{L}\p{N}_.@()+~\-]+\.(?:[A-Za-z0-9]{1,8})/gu
const URL_TOKEN = /\b(?:https?|ftp|mailto|data|dsh-resource):[^\s<>"'`]+/g
const FILE_ARG_KEYS = [
  'file_path', 'filePath', 'path', 'filepath', 'file', 'filename', 'target_file',
  'targetFile', 'source_path', 'sourcePath', 'files', 'paths',
]

function normalizeSlashes(value) {
  return String(value).replace(/\\/g, '/')
}

function stripTrailing(value) {
  return normalizeSlashes(value).replace(/\/+$/, '')
}

function decodeSafe(value) {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

function toPositiveInteger(value) {
  const number = typeof value === 'number' ? value : Number.parseInt(String(value ?? ''), 10)
  return Number.isInteger(number) && number > 0 ? number : null
}

function isAbsolutePath(path) {
  return /^[A-Za-z]:\//.test(path) || path.startsWith('/')
}

function isExternalUrl(value) {
  if (/^[A-Za-z]:[\\/]/.test(value)) return false
  return /^[A-Za-z][A-Za-z0-9+.-]*:/.test(value)
}

function isRulePath(path) {
  const parts = normalizeSlashes(path).split('/').filter(Boolean)
  const base = parts[parts.length - 1] ?? ''
  if (RULE_BASENAME.test(base)) return true
  return parts.some(part => RULE_SEGMENT.test(part) || RULE_SEGMENT_LOOSE.test(part))
}

function extensionOf(base) {
  const index = base.lastIndexOf('.')
  return index > 0 ? base.slice(index + 1).toLowerCase() : ''
}

function looksLikePath(value, options = {}) {
  if (typeof value !== 'string') return false
  const path = value.trim()
  if (path.length === 0 || path.length > 2048) return false
  if (/[\r\n\t\0]/.test(path)) return false
  if (path.startsWith('#') || isExternalUrl(path)) return false
  const clean = stripTrailing(path)
  const base = clean.split('/').pop() ?? ''
  if (base.length === 0) return false
  if (SPECIAL_NAMES.test(base) || RULE_BASENAME.test(base) || isRulePath(clean)) return true
  if (FILE_EXTENSIONS.has(extensionOf(base))) return true
  if (options.permissive && (isAbsolutePath(clean) || clean.includes('/')) && base.includes('.')) return true
  return false
}

function normalizeCandidatePath(raw, trimPunctuation = false) {
  if (typeof raw !== 'string') return null
  let value = raw.trim()
  if (value.length === 0 || value.length > 2048) return null
  if (value.startsWith('<') && value.endsWith('>')) value = value.slice(1, -1).trim()
  if ((value.startsWith('`') && value.endsWith('`')) || (value.startsWith('"') && value.endsWith('"'))) {
    value = value.slice(1, -1).trim()
  }
  value = decodeSafe(value)
  value = normalizeSlashes(value)
  if (value.startsWith('./')) value = value.slice(2)
  if (trimPunctuation) {
    value = value.replace(/[\s"'`]+$/u, '')
    value = value.replace(/[.,;:!?，。；：！？、]+$/u, '')
    value = value.replace(/[)\]}>」』】）]+$/u, '')
  }
  value = value.replace(/\/+$/, '')
  if (!looksLikePath(value)) return null
  return value
}

function parseMarkdownTarget(raw) {
  let value = raw.trim()
  if (value.startsWith('<') && value.endsWith('>')) value = value.slice(1, -1).trim()
  let line = null
  let endLine = null
  const anchor = value.match(/#L(\d+)(?:-L?(\d+))?$/i)
  if (anchor !== null) {
    line = toPositiveInteger(anchor[1])
    endLine = toPositiveInteger(anchor[2]) ?? line
    value = value.slice(0, anchor.index)
  }
  if (/^file:\/\//i.test(value)) {
    value = value.replace(/^file:\/\//i, '')
    value = decodeSafe(value)
    if (/^\/[A-Za-z]:\//.test(value)) value = value.slice(1)
    if (value.startsWith('localhost/')) value = value.slice('localhost'.length)
  } else {
    value = decodeSafe(value)
  }
  value = normalizeSlashes(value).trim().replace(/\/+$/, '')
  if (value.length === 0 || isExternalUrl(value) || !looksLikePath(value)) return null
  return { path: value, line, endLine: endLine === null ? line : Math.max(endLine, line ?? endLine) }
}

function findMarkdownLinks(text, ignored) {
  const links = []
  let cursor = 0
  while (cursor < text.length) {
    const close = text.indexOf('](', cursor)
    if (close < 0) break
    let open = close - 1
    let depth = 1
    while (open >= 0) {
      if (text[open] === ']') depth += 1
      else if (text[open] === '[') {
        depth -= 1
        if (depth === 0) break
      }
      open -= 1
    }
    if (open < 0 || inside(ignored, open)) {
      cursor = close + 2
      continue
    }
    const label = text.slice(open + 1, close)
    let p = close + 2
    while (p < text.length && /\s/.test(text[p])) p += 1
    let destination = ''
    let destinationEnd = p
    if (text[p] === '<') {
      const end = text.indexOf('>', p + 1)
      if (end < 0) {
        cursor = close + 2
        continue
      }
      destination = text.slice(p + 1, end)
      destinationEnd = end + 1
    } else {
      let q = p
      let parentheses = 0
      while (q < text.length) {
        const char = text[q]
        if (char === '\\') {
          q += 2
          continue
        }
        if (char === '(') {
          parentheses += 1
          q += 1
          continue
        }
        if (char === ')') {
          if (parentheses === 0) break
          parentheses -= 1
          q += 1
          continue
        }
        if (/\s/.test(char) && parentheses === 0) break
        q += 1
      }
      destination = text.slice(p, q)
      destinationEnd = q
    }
    let closing = destinationEnd
    while (closing < text.length && /\s/.test(text[closing])) closing += 1
    if (text[closing] === '"' || text[closing] === "'") {
      const quote = text[closing]
      closing += 1
      while (closing < text.length && text[closing] !== quote) {
        if (text[closing] === '\\') closing += 1
        closing += 1
      }
      if (text[closing] === quote) closing += 1
      while (closing < text.length && /\s/.test(text[closing])) closing += 1
    } else if (text[closing] === '(') {
      let parentheses = 0
      while (closing < text.length) {
        if (text[closing] === '(') parentheses += 1
        else if (text[closing] === ')') {
          parentheses -= 1
          if (parentheses === 0) {
            closing += 1
            break
          }
        }
        closing += 1
      }
      while (closing < text.length && /\s/.test(text[closing])) closing += 1
    }
    if (text[closing] !== ')') {
      cursor = close + 2
      continue
    }
    const end = closing + 1
    links.push({ label, destination, start: open, end })
    ignored.push([open, end])
    cursor = end
  }
  return links
}

function overlaps(ranges, start, end) {
  for (const [from, to] of ranges) {
    if (start < to && end > from) return true
  }
  return false
}

function inside(ranges, index) {
  for (const [from, to] of ranges) {
    if (index >= from && index < to) return true
  }
  return false
}

function readContext(text, start, end, maxLength) {
  const before = text.slice(Math.max(0, start - 72), start)
  const after = text.slice(end, Math.min(text.length, end + 96))
  let value = `${before}${text.slice(start, end)}${after}`
  value = value
    .replace(/\r?\n/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .trim()
  if (start > 72) value = `…${value}`
  if (end + 96 < text.length) value = `${value}…`
  if (value.length > maxLength) value = `${value.slice(0, maxLength - 1)}…`
  return value
}

function makePreview(text) {
  if (typeof text !== 'string' || text.length === 0) return ''
  let value = text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/~~~[\s\S]*?~~~/g, ' ')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[`*_>#]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (value.length > MAX_PREVIEW) value = `${value.slice(0, MAX_PREVIEW - 1)}…`
  return value
}

function shellFileCandidates(command) {
  if (typeof command !== 'string' || command.length === 0) return []
  const ignored = []
  for (const match of command.matchAll(URL_TOKEN)) ignored.push([match.index, match.index + match[0].length])
  const candidates = []
  for (const match of command.matchAll(SHELL_PATH_TOKEN)) {
    if (overlaps(ignored, match.index, match.index + match[0].length)) continue
    // A bare file name in a shell command has no reliable base directory.
    // The write call that created it already records its real path.
    if (!/[/\\]/.test(match[0])) continue
    if (looksLikePath(match[0])) candidates.push(match[0])
  }
  return candidates
}

function patchFileCandidates(args) {
  const patch = args && (typeof args.input === 'string' ? args.input
    : typeof args.patch === 'string' ? args.patch : '')
  if (typeof patch !== 'string' || patch.length === 0) return []
  const candidates = []
  for (const match of patch.matchAll(/^\*\*\* (?:Add|Update|Delete) File: (.+?)\s*$/gm)) candidates.push(match[1])
  for (const match of patch.matchAll(/^\*\*\* Move to: (.+?)\s*$/gm)) candidates.push(match[1])
  return candidates
}

function keyFor(displayPath) {
  return displayPath.replace(/\/+$/, '').replace(/\/+/g, '/').toLowerCase()
}

function displayPathFor(path, cwd) {
  let p = normalizeSlashes(path)
  const c = stripTrailing(cwd ?? '')
  if (c.length > 0) {
    const pFold = /^[A-Za-z]:/.test(p) ? p.toLowerCase() : p
    const cFold = /^[A-Za-z]:/.test(c) ? c.toLowerCase() : c
    if (pFold.startsWith(`${cFold}/`)) p = p.slice(c.length + 1)
  }
  return p
}

function baseName(path) {
  const clean = path.replace(/\/+$/, '')
  return clean.split('/').pop() || clean
}

/**
 * The empty-log state for one Session. `cwd` is the initial working directory
 * snapshot; the browser prefers the live working-directory projections when
 * resolving a relative reference to the absolute path required by workspaceFiles.
 */
export function initialReferenceLensState(header) {
  return {
    version: STATE_VERSION,
    cwd: typeof header?.cwd === 'string' ? stripTrailing(header.cwd) : '',
    messages: [],
  }
}

/**
 * Extract the explicit references in one finalized assistant message.
 *
 * A reference can come from visible reply text (Markdown links, inline code,
 * @-paths, absolute paths) or from a read-like tool call attached to the same
 * message. The two origins stay distinguishable so the panel can foreground
 * citations and tuck incidental research away.
 */
export function extractMessageReferences(message, cwd = '') {
  const blocks = Array.isArray(message?.content) ? message.content : []
  const text = blocks
    .filter(block => block && block.type === 'text' && typeof block.text === 'string')
    .map(block => block.text)
    .join('\n')
  const pending = []
  const ignored = []
  const pushText = (raw, start, end, line = null, endLine = null, label = null) => {
    const path = normalizeCandidatePath(raw, true)
    if (path === null) return
    pending.push({ pos: start, path, line, endLine, quote: readContext(text, start, end, MAX_QUOTE), label, tools: [] })
  }

  // Fenced examples are not citations. Mask them before parsing any syntax.
  const fence = /```[\s\S]*?```|~~~[\s\S]*?~~~/g
  for (const match of text.matchAll(fence)) ignored.push([match.index, match.index + match[0].length])

  // Inline code commonly carries a literal path.
  const inline = /`([^`\n]+)`/g
  for (const match of text.matchAll(inline)) {
    const start = match.index
    const end = start + match[0].length
    if (overlaps(ignored, start, end)) continue
    ignored.push([start, end])
    pushText(match[1], start, end)
  }

  // Markdown links to local files are the strongest citation signal.
  for (const link of findMarkdownLinks(text, ignored)) {
    const target = parseMarkdownTarget(link.destination)
    if (target === null) continue
    pending.push({
      pos: link.start,
      path: target.path,
      line: target.line,
      endLine: target.endLine,
      quote: readContext(text, link.start, link.end, MAX_QUOTE),
      label: link.label.trim() || null,
      tools: [],
    })
  }

  // Plain URLs must not be mistaken for a POSIX absolute path inside them.
  const url = /\b(?:https?|ftp|mailto|data|dsh-resource):[^\s<>"'`]+/g
  for (const match of text.matchAll(url)) ignored.push([match.index, match.index + match[0].length])

  // Explicit @ paths use the same grammar as the composer's file mentions.
  const mention = /(^|[\s(（\[【「『])(@(?:<([^>\n]+)>|([^\s，。；：、！？）)\]】」』]+)))/gm
  for (const match of text.matchAll(mention)) {
    const start = match.index + match[1].length
    const end = start + match[2].length
    if (overlaps(ignored, start, end)) continue
    pushText(match[3] ?? match[4], start, end)
  }

  // Bare absolute paths still count when they are not inside another construct.
  const absolute = /(?<![\w/\\-])(?:\.{1,2}[\\/])?(?:[A-Za-z]:[\\/]|\/)[^\s`"'<>|]+/g
  for (const match of text.matchAll(absolute)) {
    const start = match.index
    const end = start + match[0].length
    if (overlaps(ignored, start, end)) continue
    if (/^https?:/i.test(text.slice(Math.max(0, start - 8), start))) continue
    pushText(match[0], start, end)
  }

  // Tool calls attached to the same assistant message show what was consulted.
  let toolIndex = 0
  const addToolPath = (candidate, toolName, line = null, endLine = null) => {
    const path = normalizeCandidatePath(candidate, false)
    if (path === null) return
    pending.push({
      pos: text.length + 100000 + toolIndex++,
      path,
      line,
      endLine,
      quote: null,
      label: null,
      tools: [toolName],
    })
  }
  for (const block of blocks) {
    if (!block || block.type !== 'tool-call') continue
    const toolName = String(block.name ?? '')
    const isRead = FILE_READ_TOOL.test(toolName)
    const isSearch = FILE_SEARCH_TOOL.test(toolName)
    const isWrite = FILE_WRITE_TOOL.test(toolName)
    const isPatch = PATCH_TOOL.test(toolName)
    const isShell = SHELL_TOOL.test(toolName)
    if (!isRead && !isSearch && !isWrite && !isPatch && !isShell) continue
    let args
    try {
      args = JSON.parse(block.arguments)
    } catch {
      continue
    }
    if (args === null || typeof args !== 'object') continue

    if (isPatch) {
      for (const candidate of patchFileCandidates(args)) addToolPath(candidate, toolName)
      continue
    }
    if (isShell) {
      const commands = []
      for (const key of ['command', 'script']) {
        const value = args[key]
        if (typeof value === 'string') commands.push(value)
        else if (Array.isArray(value)) {
          for (const item of value) if (typeof item === 'string') commands.push(item)
        }
      }
      for (const command of commands) {
        for (const candidate of shellFileCandidates(command)) addToolPath(candidate, toolName)
      }
      continue
    }

    const candidates = []
    for (const key of FILE_ARG_KEYS) {
      const value = args[key]
      if (typeof value === 'string') candidates.push(value)
      else if (Array.isArray(value)) for (const item of value) if (typeof item === 'string') candidates.push(item)
    }
    if (candidates.length === 0) continue
    const line = isSearch ? null : toPositiveInteger(args.offset ?? args.line ?? args.start_line ?? args.startLine)
    const limit = isSearch ? null : toPositiveInteger(args.limit ?? args.length ?? args.count)
    const explicitEnd = isSearch ? null : toPositiveInteger(args.end_line ?? args.endLine ?? args.endLineNumber)
    const endLine = explicitEnd ?? (line !== null && limit !== null ? line + limit - 1 : line)
    for (const candidate of candidates) addToolPath(candidate, toolName, line, endLine)
  }

  pending.sort((left, right) => left.pos - right.pos)
  const byKey = new Map()
  const ordered = []
  for (const item of pending) {
    const displayPath = displayPathFor(item.path, cwd)
    const key = keyFor(displayPath)
    let ref = byKey.get(key)
    if (ref === undefined) {
      ref = {
        key,
        path: item.path,
        displayPath,
        name: baseName(displayPath),
        kind: isRulePath(displayPath) || isRulePath(item.path) ? 'rule' : 'file',
        line: item.line,
        endLine: item.endLine ?? item.line,
        replyQuote: item.quote,
        label: item.label,
        tools: [...item.tools],
      }
      byKey.set(key, ref)
      ordered.push(ref)
      if (ordered.length >= MAX_REFS_PER_MESSAGE) break
      continue
    }
    if (ref.line === null && item.line !== null) {
      ref.line = item.line
      ref.endLine = item.endLine ?? item.line
    }
    if (ref.replyQuote === null && item.quote !== null) ref.replyQuote = item.quote
    if (ref.label === null && item.label !== null) ref.label = item.label
    for (const tool of item.tools) if (!ref.tools.includes(tool)) ref.tools.push(tool)
    if (ref.kind !== 'rule' && isRulePath(item.path)) ref.kind = 'rule'
  }
  return { text, preview: makePreview(text), refs: ordered }
}

/**
 * Fold one committed Session event. Only a finalized assistant message can
 * change this state; every other event returns the exact same reference.
 */
export function foldReferenceLensEvent(state, event) {
  if (event?.type !== 'assistant/message') return state
  const message = event.data?.message
  if (message === null || typeof message !== 'object') return state
  const extracted = extractMessageReferences(message, state.cwd)
  const entry = {
    id: typeof message.id === 'string' ? message.id : `seq-${event.seq}`,
    seq: event.seq,
    turn: event.data?.turn ?? 0,
    step: event.data?.step ?? 0,
    time: event.time ?? 0,
    preview: extracted.preview,
    refs: extracted.refs,
  }
  const messages = state.messages.concat([entry])
  if (messages.length > MAX_MESSAGES) messages.splice(0, messages.length - MAX_MESSAGES)
  return { ...state, messages }
}

export function viewReferenceLensState(state) {
  return state
}

function fail(path, expectation) {
  throw new TypeError(`referenceLens state invalid at ${path}: expected ${expectation}`)
}

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function isNullablePositiveInteger(value) {
  return value === null || (Number.isInteger(value) && value > 0)
}

/** Structural validation used by both the state and wire schemas. */
export function validateReferenceLensState(value) {
  if (!isRecord(value)) fail('$', 'object')
  if (value.version !== STATE_VERSION) fail('$.version', String(STATE_VERSION))
  if (typeof value.cwd !== 'string') fail('$.cwd', 'string')
  if (!Array.isArray(value.messages)) fail('$.messages', 'array')
  for (let m = 0; m < value.messages.length; m += 1) {
    const message = value.messages[m]
    const path = `$.messages[${m}]`
    if (!isRecord(message)) fail(path, 'object')
    for (const key of ['id', 'preview']) if (typeof message[key] !== 'string') fail(`${path}.${key}`, 'string')
    for (const key of ['seq', 'turn', 'step', 'time']) {
      if (typeof message[key] !== 'number' || !Number.isFinite(message[key])) fail(`${path}.${key}`, 'finite number')
    }
    if (!Array.isArray(message.refs)) fail(`${path}.refs`, 'array')
    for (let r = 0; r < message.refs.length; r += 1) {
      const ref = message.refs[r]
      const refPath = `${path}.refs[${r}]`
      if (!isRecord(ref)) fail(refPath, 'object')
      for (const key of ['key', 'path', 'displayPath', 'name']) {
        if (typeof ref[key] !== 'string' || ref[key].length === 0) fail(`${refPath}.${key}`, 'non-empty string')
      }
      if (ref.kind !== 'rule' && ref.kind !== 'file') fail(`${refPath}.kind`, '"rule" or "file"')
      if (!isNullablePositiveInteger(ref.line)) fail(`${refPath}.line`, 'positive integer or null')
      if (!isNullablePositiveInteger(ref.endLine)) fail(`${refPath}.endLine`, 'positive integer or null')
      if (ref.replyQuote !== null && typeof ref.replyQuote !== 'string') fail(`${refPath}.replyQuote`, 'string or null')
      if (ref.label !== null && typeof ref.label !== 'string') fail(`${refPath}.label`, 'string or null')
      if (!Array.isArray(ref.tools) || ref.tools.some(tool => typeof tool !== 'string')) fail(`${refPath}.tools`, 'string array')
    }
  }
  return value
}

export const referenceLensSchema = {
  parse: validateReferenceLensState,
  safeParse(value) {
    try {
      return { success: true, data: validateReferenceLensState(value) }
    } catch (error) {
      return { success: false, error }
    }
  },
}
