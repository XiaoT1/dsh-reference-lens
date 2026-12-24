import assert from 'node:assert/strict'
import test from 'node:test'
import {
  extractMessageReferences,
  foldReferenceLensEvent,
  initialReferenceLensState,
  referenceLensSchema,
  STATE_VERSION,
} from '../extract.js'

const CWD = 'D:/work/demo'

function message(id, content) {
  return { id, role: 'assistant', content }
}

function event(seq, msg) {
  return {
    type: 'assistant/message',
    seq,
    time: seq * 10,
    data: { turn: 2, step: 3, message: msg },
    surfaceOp: 'append',
  }
}

test('markdown links, inline paths, @ paths, and absolute paths are extracted', () => {
  const text = [
    '结论来自 [止盈规则](<01-规则系统/止盈规则.md#L12-L18>) 与 `config/app.json`，',
    '还请看 @docs/README.md 和 D:/work/demo/reports/result.md。',
    '外部链接 https://example.com/doc.md 不属于文件引用。',
    '```md',
    '这是示例，不该被当成引用：examples/fake.md',
    '```',
  ].join('\n')
  const { refs } = extractMessageReferences(message('m1', [{ type: 'text', text }]), CWD)
  assert.deepEqual(refs.map(ref => ref.displayPath), [
    '01-规则系统/止盈规则.md',
    'config/app.json',
    'docs/README.md',
    'reports/result.md',
  ])
  const rule = refs[0]
  assert.equal(rule.kind, 'rule')
  assert.equal(rule.line, 12)
  assert.equal(rule.endLine, 18)
  assert.equal(rule.label, '止盈规则')
  assert.match(rule.replyQuote, /止盈规则/)
  assert.equal(refs[1].kind, 'file')
  assert.equal(refs[2].replyQuote.includes('docs/README.md'), true)
})

test('file URLs and spaces in angle-bracket destinations are understood', () => {
  const text = '参考 [工作记录](<file:///D:/work/demo/notes/weekly%20notes.md#L7>)。'
  const { refs } = extractMessageReferences(message('m2', [{ type: 'text', text }]), CWD)
  assert.equal(refs.length, 1)
  assert.equal(refs[0].displayPath, 'notes/weekly notes.md')
  assert.equal(refs[0].line, 7)
})

test('office documents and PDFs are file references too', () => {
  const text = '参考 [周报](<reports/weekly.docx#L2>) 和 `notes/plan.docx`、`data/sheet.xlsx`、`slides/deck.pptx`、`papers/readme.pdf`。'
  const { refs } = extractMessageReferences(message('m2a', [{ type: 'text', text }]), CWD)
  assert.deepEqual(refs.map(ref => ref.displayPath), [
    'reports/weekly.docx',
    'notes/plan.docx',
    'data/sheet.xlsx',
    'slides/deck.pptx',
    'papers/readme.pdf',
  ])
  assert.equal(refs[0].line, 2)
  assert.equal(refs.every(ref => ref.kind === 'file'), true)
})

test('file tools stay separate from reply citations and merge by path', () => {
  const msg = message('m3', [
    { type: 'text', text: '细节见 `docs/README.md`。' },
    {
      type: 'tool-call',
      id: 'c1',
      name: 'read',
      arguments: JSON.stringify({ file_path: 'docs/README.md', offset: 25, limit: 40 }),
    },
    {
      type: 'tool-call',
      id: 'c2',
      name: 'read',
      arguments: JSON.stringify({
        file_path: 'C:\\Users\\demo\\.dsh\\skills\\demo\\SKILL.md',
        offset: 10,
        limit: 8,
      }),
    },
    {
      type: 'tool-call',
      id: 'c3',
      name: 'grep',
      arguments: JSON.stringify({ path: 'docs/README.md', pattern: 'Install' }),
    },
    {
      type: 'tool-call',
      id: 'c4',
      name: 'pwsh',
      arguments: JSON.stringify({ command: 'cat secret/not-a-reference.md' }),
    },
  ])
  const { refs } = extractMessageReferences(msg, CWD)
  assert.equal(refs.length, 3)
  assert.equal(refs[0].tools[0], 'read')
  assert.equal(refs[0].tools.includes('grep'), true)
  assert.equal(refs[0].line, 25)
  assert.equal(refs[0].endLine, 64)
  assert.equal(refs[0].replyQuote !== null, true)
  assert.equal(refs[1].name, 'SKILL.md')
  assert.equal(refs[1].kind, 'rule')
  assert.equal(refs[1].replyQuote, null)
  assert.equal(refs[2].name, 'not-a-reference.md')
  assert.deepEqual(refs[2].tools, ['pwsh'])
})

test('search, write, patch edits, and shell paths become file activity', () => {
  const msg = message('m5', [
    { type: 'tool-call', id: 't1', name: 'grep', arguments: JSON.stringify({ path: 'src/rules.ts', pattern: 'rule' }) },
    { type: 'tool-call', id: 't2', name: 'write', arguments: JSON.stringify({ file_path: 'notes/output.md', content: 'hi' }) },
    {
      type: 'tool-call', id: 't3', name: 'apply_patch',
      arguments: JSON.stringify({
        input: '*** Begin Patch\n*** Add File: docs/new.md\n+hello\n*** Update File: docs/old.md\n@@\n-old\n+new\n*** End Patch',
      }),
    },
    {
      type: 'tool-call', id: 't4', name: 'pwsh',
      arguments: JSON.stringify({
        command: 'python tools/run.py --out data/result.json https://example.com/a.json --name plain.md',
      }),
    },
    { type: 'tool-call', id: 't5', name: 'glob', arguments: JSON.stringify({ pattern: '**/*.json' }) },
  ])
  const { refs } = extractMessageReferences(msg, CWD)
  assert.deepEqual(refs.map(ref => ref.name), [
    'rules.ts', 'output.md', 'new.md', 'old.md', 'run.py', 'result.json',
  ])
  assert.deepEqual(refs.map(ref => ref.tools), [
    ['grep'], ['write'], ['apply_patch'], ['apply_patch'], ['pwsh'], ['pwsh'],
  ])
})

test('only finalized assistant messages change the projection state', () => {
  let state = initialReferenceLensState({ cwd: CWD })
  const other = { type: 'turn/start', seq: 0, time: 1, data: { turn: 1 } }
  assert.equal(foldReferenceLensEvent(state, other), state)
  state = foldReferenceLensEvent(state, event(7, message('m4', [
    { type: 'text', text: '见 [说明](docs/README.md)。' },
  ])))
  assert.equal(state.messages.length, 1)
  assert.equal(state.messages[0].id, 'm4')
  assert.equal(state.messages[0].refs[0].displayPath, 'docs/README.md')
  assert.equal(state.messages[0].seq, 7)
  assert.equal(referenceLensSchema.parse(state), state)
  assert.equal(referenceLensSchema.parse(state).version, STATE_VERSION)
})

test('state schema rejects malformed cache data', () => {
  assert.throws(() => referenceLensSchema.parse({ version: 99, cwd: '', messages: [] }), /version/)
  assert.throws(() => referenceLensSchema.parse({
    version: STATE_VERSION,
    cwd: '',
    messages: [{
      id: 'm', seq: 0, turn: 1, step: 1, time: 0, preview: '',
      refs: [{ key: 'a', path: 'a', displayPath: 'a', name: 'a', kind: 'mystery', line: null, endLine: null, replyQuote: null, label: null, tools: [] }],
    }],
  }), /kind/)
})
