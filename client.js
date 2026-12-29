window.__ModuleLoader__.load({
  id: 'dsh-reference-lens',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const NS = 'referenceLens'
    const TAB_ID = 'dsh-reference-lens'
    const KIND = 'reference-lens'
    const PROJECTION_KEY = 'referenceLens'

    const FORMAT_BY_EXTENSION = new Map()
    for (const [format, extensions] of Object.entries({
      markdown: ['md', 'markdown', 'mdx', 'rst', 'adoc', 'org'],
      code: [
        'ts', 'tsx', 'mts', 'cts', 'js', 'jsx', 'mjs', 'cjs', 'py', 'pyi', 'rb', 'go', 'rs',
        'java', 'kt', 'kts', 'cs', 'c', 'h', 'cc', 'cpp', 'hpp', 'swift', 'scala', 'php', 'lua',
        'css', 'scss', 'sass', 'less', 'html', 'htm', 'xml', 'svg', 'vue', 'svelte', 'astro',
        'sh', 'bash', 'zsh', 'fish', 'ps1', 'bat', 'cmd', 'sql', 'graphql', 'gql', 'proto',
        'dart', 'ipynb', 'tex', 'r',
      ],
      text: ['txt', 'text', 'log', 'srt'],
      word: ['doc', 'docx', 'rtf', 'odt', 'pages'],
      spreadsheet: ['xls', 'xlsx', 'ods', 'csv', 'tsv', 'numbers'],
      slides: ['ppt', 'pptx', 'odp', 'key'],
      pdf: ['pdf'],
      data: ['json', 'jsonl', 'json5', 'jsonc', 'yml', 'yaml', 'toml', 'ini', 'cfg', 'conf', 'env'],
    })) {
      for (const extension of extensions) FORMAT_BY_EXTENSION.set(extension, format)
    }

    function formatOfRef(ref) {
      const name = String(ref && (ref.name || ref.displayPath || ref.path) || '')
      const dot = name.lastIndexOf('.')
      const extension = dot > 0 ? name.slice(dot + 1).toLowerCase() : ''
      return FORMAT_BY_EXTENSION.get(extension) || 'other'
    }

    function formatLabel(t, format) {
      switch (format) {
        case 'markdown': return t('formatMarkdown')
        case 'code': return t('formatCode')
        case 'text': return t('formatText')
        case 'word': return t('formatWord')
        case 'spreadsheet': return t('formatSpreadsheet')
        case 'slides': return t('formatSlides')
        case 'pdf': return t('formatPdf')
        case 'data': return t('formatData')
        default: return t('formatOther')
      }
    }

    function normalisePath(value) {
      return String(value || '').replace(/\\/g, '/')
    }

    // DSH 0.4 Workspace Files requires an absolute location. Reference records
    // keep the user-facing relative path, so resolve it against the Session's
    // live working directory before asking the Host to read it.
    function resolveReferencePath(rawPath, basePath) {
      const path = normalisePath(rawPath)
      if (path === '') return ''
      if (path.startsWith('/') || /^[A-Za-z]:\//.test(path)) return path
      const base = normalisePath(basePath).replace(/\/+$/, '')
      if (base === '') return path
      const combined = `${base}/${path}`
      let prefix = ''
      let rest = combined
      const drive = /^[A-Za-z]:\//.exec(combined)
      if (drive !== null) {
        prefix = drive[0]
        rest = combined.slice(prefix.length)
      } else if (combined.startsWith('//')) {
        prefix = '//'
        rest = combined.slice(2)
      } else if (combined.startsWith('/')) {
        prefix = '/'
        rest = combined.slice(1)
      }
      const parts = []
      for (const part of rest.split('/')) {
        if (part === '' || part === '.') continue
        if (part === '..') {
          parts.pop()
          continue
        }
        parts.push(part)
      }
      return prefix + parts.join('/')
    }

    function workspaceLocationFor(ref, basePath, hostId) {
      const path = resolveReferencePath(ref.path, basePath)
      return hostId === undefined || hostId === null || hostId === ''
        ? { path }
        : { path, hostId }
    }

    // Keep these tool-name patterns in step with extract.js. A file can be
    // both a citation and an edit (read first, changed later).
    const FILE_READ_TOOL = /^(?:read|read_file|file_read|view_file|view_text_file|open_file|read_text_file|read_many_files|read_multiple_files|cat)$/i
    const FILE_SEARCH_TOOL = /^(?:grep|grep_search|search_files|find_in_files|ripgrep|rg)$/i
    const FILE_EDIT_TOOL = /^(?:write|write_file|file_write|edit|edit_file|file_edit|multi_edit|create_file|create_text_file|patch_file|apply_patch|patch)$/i
    const EMPTY_REF_COUNTS = { citations: 0, edits: 0, other: 0 }

    function isCitedReference(ref) {
      if (ref.replyQuote !== null) return true
      return Array.isArray(ref.tools)
        && ref.tools.some(tool => FILE_READ_TOOL.test(tool) || FILE_SEARCH_TOOL.test(tool))
    }

    function isEditedReference(ref) {
      return Array.isArray(ref.tools) && ref.tools.some(tool => FILE_EDIT_TOOL.test(tool))
    }

    function countsForRefs(refs) {
      const counts = { citations: 0, edits: 0, other: 0 }
      for (const ref of refs) {
        if (isCitedReference(ref)) counts.citations += 1
        if (isEditedReference(ref)) counts.edits += 1
        if (!isCitedReference(ref) && !isEditedReference(ref)) counts.other += 1
      }
      return counts
    }

    function sameRefCounts(left, right) {
      return left !== null && right !== null
        && left.citations === right.citations
        && left.edits === right.edits
        && left.other === right.other
    }

    function refCountNodes(t, counts) {
      const nodes = []
      if (counts.citations > 0) {
        nodes.push(h('span', { key: 'cite', className: 'dsrl-count dsrl-count-cite' }, t('citationCount', { n: counts.citations })))
      }
      if (counts.edits > 0) {
        nodes.push(h('span', { key: 'edit', className: 'dsrl-count dsrl-count-edit' }, t('editCount', { n: counts.edits })))
      }
      if (counts.other > 0) {
        nodes.push(h('span', { key: 'command', className: 'dsrl-count dsrl-count-command' }, t('otherCount', { n: counts.other })))
      }
      return nodes.flatMap((node, index) => index === 0
        ? [node]
        : [h('span', { key: `sep-${index}`, className: 'dsrl-count-sep' }, ' · '), node])
    }

    // Steps that only ran tools have no reply text for `message.preview`; the
    // file names they touched still make a useful one-line description.
    function refsSummaryPreview(t, refs) {
      const names = []
      for (const ref of refs) {
        const name = ref.name || ref.displayPath
        if (name && !names.includes(name)) names.push(name)
      }
      if (names.length === 0) return ''
      const shown = names.slice(0, 3).join('、')
      return t('stepFilesPreview', { n: names.length, files: names.length > 3 ? `${shown}…` : shown })
    }

    // One frame for all visible reasoning rows. This keeps a long process
    // expansion from scheduling (and laying out) one animation frame per step.
    const measurementQueue = new Set()
    let measurementFrame = 0
    function queueMeasurement(callback) {
      measurementQueue.add(callback)
      if (typeof requestAnimationFrame !== 'function') {
        measurementQueue.delete(callback)
        callback()
        return
      }
      if (measurementFrame !== 0) return
      measurementFrame = requestAnimationFrame(() => {
        measurementFrame = 0
        const callbacks = [...measurementQueue]
        measurementQueue.clear()
        for (const run of callbacks) run()
      })
    }
    function unqueueMeasurement(callback) {
      measurementQueue.delete(callback)
    }

    function seqForTurn(turnOutline, turn) {
      if (!Array.isArray(turnOutline)) return undefined
      const entry = turnOutline.find(item => item && item.turn === turn)
      return entry !== undefined && Number.isInteger(entry.seq) ? entry.seq : undefined
    }

    function chatElementVisible(element) {
      return element !== null && element !== undefined && element.getClientRects().length > 0
    }

    function topLevelChatFlows() {
      if (typeof document === 'undefined') return []
      const flows = []
      for (const element of document.querySelectorAll('[data-chat-flow]')) {
        const parent = element.parentElement
        if (parent !== null && parent.closest('[data-chat-flow]') !== null) continue
        if (!chatElementVisible(element)) continue
        flows.push(element)
      }
      return flows
    }

    function findTurnTop(turn) {
      for (const flow of topLevelChatFlows()) {
        for (const element of flow.querySelectorAll('[data-chat-turn]')) {
          if (Number(element.getAttribute('data-chat-turn')) !== turn) continue
          if (chatElementVisible(element)) return element
        }
      }
      return null
    }

    function scrollToTurnTop(turn) {
      const top = findTurnTop(turn)
      if (top === null) return false
      top.scrollIntoView({ behavior: chatScrollBehavior(), block: 'start', inline: 'nearest' })
      flashChatTarget(top)
      return true
    }

    function findStepRoot(turn, step) {
      for (const flow of topLevelChatFlows()) {
        let fallback = null
        for (const root of flow.querySelectorAll(`[data-dsrl-turn="${turn}"][data-dsrl-step="${step}"]`)) {
          if (root.getAttribute('data-dsrl-group-part') === 'reasoning') return root
          if (fallback === null) fallback = root
        }
        if (fallback !== null) return fallback
      }
      return null
    }

    function findTurnProcessButton(turn) {
      for (const flow of topLevelChatFlows()) {
        const button = flow.querySelector(`[data-turn-process="${turn}"]`)
        if (button !== null) return button
      }
      return null
    }

    function waitForVisual(predicate, timeoutMs) {
      return new Promise(resolve => {
        const started = typeof performance !== 'undefined' ? performance.now() : Date.now()
        const tick = () => {
          let found = false
          try {
            found = predicate()
          } catch {}
          if (found) {
            resolve(true)
            return
          }
          const now = typeof performance !== 'undefined' ? performance.now() : Date.now()
          if (now - started >= timeoutMs) {
            resolve(false)
            return
          }
          requestAnimationFrame(tick)
        }
        requestAnimationFrame(tick)
      })
    }

    function chatScrollBehavior() {
      try {
        return window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
      } catch {
        return 'smooth'
      }
    }

    let activeChatHighlight = null
    let activeChatHighlightTimer = 0
    function flashChatTarget(element) {
      if (element === null || element === undefined) return
      if (activeChatHighlightTimer !== 0) clearTimeout(activeChatHighlightTimer)
      if (activeChatHighlight !== null) activeChatHighlight.classList.remove('dsrl-locate-highlight')
      element.classList.remove('dsrl-locate-highlight')
      // Restart the one-shot animation when the same row is chosen twice.
      void element.offsetWidth
      element.classList.add('dsrl-locate-highlight')
      activeChatHighlight = element
      activeChatHighlightTimer = window.setTimeout(() => {
        element.classList.remove('dsrl-locate-highlight')
        if (activeChatHighlight === element) {
          activeChatHighlight = null
          activeChatHighlightTimer = 0
        }
      }, 2000)
    }

    // The sidebar and the Chat are two separate slot trees. Reveal uses the
    // stable Chat data attributes to address a turn/step and clicks the official
    // disclosure controls, so the Chat's own store remains the source of truth.
    async function revealChatSelection({ turn, step, seq, loadThrough, isCurrent }) {
      if (!Number.isInteger(turn) || topLevelChatFlows().length === 0) return false
      const hasStep = Number.isInteger(step)
      let target = hasStep ? findStepRoot(turn, step) : findTurnTop(turn)
      if (target === null && Number.isInteger(seq) && typeof loadThrough === 'function') {
        try {
          await loadThrough(seq)
        } catch {}
        if (!isCurrent()) return false
        await waitForVisual(
          () => (hasStep ? findStepRoot(turn, step) : findTurnTop(turn)) !== null,
          2200,
        )
        if (!isCurrent()) return false
        target = hasStep ? findStepRoot(turn, step) : findTurnTop(turn)
      }
      if (target === null) return scrollToTurnTop(turn)
      if (!hasStep) {
        return scrollToTurnTop(turn)
      }

      const processButton = findTurnProcessButton(turn)
      if (processButton !== null && processButton.getAttribute('aria-expanded') === 'false') {
        processButton.click()
        await waitForVisual(() => {
          const current = findStepRoot(turn, step)
          if (current === null) return false
          const group = current.closest('[data-chat-group-key]')
          return chatElementVisible(group === null ? current : group)
        }, 1800)
        if (!isCurrent()) return false
        target = findStepRoot(turn, step)
        if (target === null) return scrollToTurnTop(turn)
      }

      const headerButtons = []
      let group = target.closest('[data-chat-group-key]')
      while (group !== null) {
        const header = group.firstElementChild === null
          ? null
          : group.firstElementChild.querySelector('button[data-process-activity], button[aria-expanded]')
        if (header !== null && header.getAttribute('aria-expanded') === 'false') headerButtons.push(header)
        group = group.parentElement === null ? null : group.parentElement.closest('[data-chat-group-key]')
      }
      for (const header of headerButtons.reverse()) {
        if (header.isConnected && header.getAttribute('aria-expanded') === 'false') header.click()
      }
      if (headerButtons.length > 0) {
        await waitForVisual(() => {
          const current = findStepRoot(turn, step)
          return current !== null && chatElementVisible(current)
        }, 1800)
        if (!isCurrent()) return false
        target = findStepRoot(turn, step)
        if (target === null) return scrollToTurnTop(turn)
      }

      const think = target.querySelector('[data-variant="think"]')
      const scrollTarget = think !== null && chatElementVisible(think) ? think : target
      if (!chatElementVisible(scrollTarget)) {
        return scrollToTurnTop(turn)
      }
      scrollTarget.scrollIntoView({ behavior: chatScrollBehavior(), block: 'center', inline: 'nearest' })
      flashChatTarget(scrollTarget)
      return true
    }

    const zh = {
      eyebrow: 'REFERENCE LENS',
      title: '引用',
      intro: '自动收集助手每一步提到、查阅或编辑过的文件，并区分引用与编辑；整轮汇总或单步查看时，都能在这里核对对应原文。',
      historyLabel: '选择整轮或单个步骤',
      historyAria: '选择要查看的整轮或助手步骤',
      replyMeta: '第 {turn} 轮 · 步骤 {step}',
      turnGroup: '第 {turn} 轮',
      turnAllOption: '本轮全部步骤',
      stepOption: '步骤 {step} — {n} 条记录',
      stepOnly: '步骤 {step}',
      stepFilesPreview: '涉及 {n} 个文件：{files}',
      turnAllTitle: '第 {turn} 轮 · 全部步骤',
      stepCount: '{n} 个步骤有记录',
      appearedInSteps: '出现于步骤 {steps}',
      refCount: '{n} 条记录',
      replySection: '回复中引用',
      alsoRead: '工具查阅了 {n} 条引用',
      thoughtBadgeTitle: '这条思考有 {n} 条引用，点击在右侧查看',
      turnTotalTitle: '本轮共 {n} 条引用，点击在右侧查看',
      citationCount: '引用 {n}',
      editCount: '编辑 {n}',
      otherCount: '命令 {n}',
      editLabel: '编辑',
      editRecords: '编辑了 {n} 个文件',
      otherLabel: '命令',
      otherRecords: '命令行涉及 {n} 条（不计入引用或编辑）',
      thoughtEditBadgeTitle: '这条思考编辑了 {n} 个文件，点击在右侧查看',
      turnEditTotalTitle: '本轮共编辑 {n} 个文件，点击在右侧查看',
      thoughtOtherBadgeTitle: '这条思考在命令行中涉及 {n} 个文件（无法判断读或写），点击在右侧查看',
      turnOtherTotalTitle: '本轮命令行涉及 {n} 个文件，点击在右侧查看',
      formatMarkdown: 'Markdown',
      formatCode: '代码',
      formatText: '文本',
      formatWord: 'Word',
      formatSpreadsheet: '表格',
      formatSlides: '演示文稿',
      formatPdf: 'PDF',
      formatData: '数据',
      formatOther: '文件',
      replyContext: '回复上下文',
      readWith: '工具：{tools}',
      source: '文件中的原文',
      startOfFile: '文件开头',
      lineSingle: '第 {line} 行',
      lineRange: '第 {start}–{end} 行',
      excerpt: '仅显示节选',
      snapshotNote: '显示的是文件当前内容，可能和回复当时不同。',
      editedVersionNote: '这是当前磁盘内容，可能已包含后续修改；插件不会重建编辑当时的版本或差异。',
      loadingSource: '正在读取原文…',
      loadFailed: '暂时无法读取原文',
      notText: '这类文档（如 Word、Excel、PPT、PDF）不能在这里直接显示正文，请在 DSH 的文件预览中打开。',
      tooLarge: '文件过大，无法在这里显示原文。',
      missingFile: '文件当前不可读，可能已被移动、删除，或超出了可读范围。',
      outsideWorkspace: '无法读取这个位置。',
      noContentHere: '当前文件中的这个位置没有内容。',
      emptyFile: '文件是空的。',
      emptyDirectory: '文件夹里没有内容。',
      directoryHint: '这是一个文件夹，下面是它当前包含的内容。',
      listTruncated: '这里只列出了部分内容。',
      moreEntries: '还有 {n} 项未显示',
      retry: '重试',
      copyPath: '复制路径',
      copied: '已复制',
      copyFailed: '复制失败',
      openHeader: '查看引用',
      openMessage: '查看本轮全部引用记录（{n}）',
      openLabel: '引用',
      guideDescription: '查看每轮及每个步骤的文件引用与原文',
      loadingProjection: '正在整理这条会话的引用…',
      slowProjectionHint: '如果一直停在这里，可以刷新页面，或在插件管理中确认「引用」已启用。',
      noMessagesTitle: '还没有可展示的引用记录',
      noMessagesHint: '助手在回复中提到、读取或操作文件后，这里会自动出现对应原文。',
      noMatchTitle: '找不到这组引用记录',
      noMatchHint: '它可能已超出保留范围。可以先查看最近一轮的引用。',
      backToLatest: '查看最近引用',
      emptyMessageTitle: '这个步骤没有可展示的引用',
      emptyMessageHint: '可以切换上方选项查看其他步骤或整轮引用。',
      filterLabel: '按类型筛选',
      filterAll: '全部',
      filterCite: '引用',
      filterEdit: '编辑',
      filterCommand: '命令',
      collapseAll: '收起全部',
      jumpToCited: '定位引用行',
      about: '面板说明',
      stepsCountTag: '{n} 步',
      directory: '文件夹',
      uncategorized: '其他内容',
    }

    const en = {
      eyebrow: 'REFERENCE LENS',
      title: 'References',
      intro: 'Files the assistant mentioned, read, or edited at any step are collected automatically, with references and edits counted separately. Inspect a whole turn or one step, with its source text below.',
      historyLabel: 'CHOOSE A TURN OR A STEP',
      historyAria: 'Choose a turn or an assistant step to inspect',
      replyMeta: 'Turn {turn} · step {step}',
      turnGroup: 'Turn {turn}',
      turnAllOption: 'All steps in this turn',
      stepOption: 'Step {step} — {n} records',
      stepOnly: 'Step {step}',
      stepFilesPreview: '{n} files: {files}',
      turnAllTitle: 'Turn {turn} · all steps',
      stepCount: '{n} steps with records',
      appearedInSteps: 'Seen in steps {steps}',
      refCount: '{n} records',
      replySection: 'Cited in this reply',
      alsoRead: 'Also consulted {n} references',
      thoughtBadgeTitle: 'This thought has {n} references. Click to view them on the right.',
      turnTotalTitle: 'This turn has {n} references. Click to view them on the right.',
      citationCount: '{n} references',
      editCount: '{n} edits',
      otherCount: '{n} via shell',
      editLabel: 'Edits',
      editRecords: 'Edited {n} files',
      otherLabel: 'Shell',
      otherRecords: 'Shell-related records ({n}) — not counted as references or edits',
      thoughtEditBadgeTitle: 'This thought edited {n} files. Click to view them on the right.',
      turnEditTotalTitle: 'This turn edited {n} files. Click to view them on the right.',
      thoughtOtherBadgeTitle: 'This thought references {n} files via shell commands (read vs. write is unknown). Click to view them on the right.',
      turnOtherTotalTitle: 'This turn references {n} files via shell commands (read vs. write is unknown). Click to view them on the right.',
      formatMarkdown: 'Markdown',
      formatCode: 'Code',
      formatText: 'Text',
      formatWord: 'Word',
      formatSpreadsheet: 'Spreadsheet',
      formatSlides: 'Slides',
      formatPdf: 'PDF',
      formatData: 'Data',
      formatOther: 'File',
      replyContext: 'Context in the reply',
      readWith: 'Tool: {tools}',
      source: 'From the file',
      startOfFile: 'Start of file',
      lineSingle: 'Line {line}',
      lineRange: 'Lines {start}–{end}',
      excerpt: 'Excerpt only',
      snapshotNote: 'This is the file’s current content; it may differ from what the reply saw.',
      editedVersionNote: 'This is the current file on disk and may already include later changes; the plugin does not reconstruct the edited version or its diff.',
      loadingSource: 'Reading the source…',
      loadFailed: 'Couldn’t read the source',
      notText: 'Documents such as Word, Excel, PowerPoint, and PDF files cannot be rendered as text here. Open the file in DSH’s preview instead.',
      tooLarge: 'This file is too large to show here.',
      missingFile: 'The file isn’t readable right now. It may have moved, been deleted, or fallen outside the readable area.',
      outsideWorkspace: 'This location cannot be read.',
      noContentHere: 'There is no content at this position in the current file.',
      emptyFile: 'The file is empty.',
      emptyDirectory: 'The folder is empty.',
      directoryHint: 'This is a folder. Here is what it currently contains.',
      listTruncated: 'Only part of the contents is listed.',
      moreEntries: '{n} more entries are not shown',
      retry: 'Retry',
      copyPath: 'Copy path',
      copied: 'Copied',
      copyFailed: 'Copy failed',
      openHeader: 'Open references',
      openMessage: 'See all reference records from this turn ({n})',
      openLabel: 'Refs',
      guideDescription: 'See the file references and source text behind each turn and step',
      loadingProjection: 'Gathering this session’s references…',
      slowProjectionHint: 'If this stays here, refresh the page or confirm that Reference Lens is enabled in Plugins.',
      noMessagesTitle: 'No references to show yet',
      noMessagesHint: 'When the assistant mentions, reads, or changes a file, its source text will appear here automatically.',
      noMatchTitle: 'These references aren’t available',
      noMatchHint: 'They may be beyond the retained history. You can open the latest turn that has references.',
      backToLatest: 'Show latest references',
      emptyMessageTitle: 'This step didn’t explicitly cite a file',
      emptyMessageHint: 'Use the selector above to inspect another step or the whole turn.',
      filterLabel: 'Filter by type',
      filterAll: 'All',
      filterCite: 'References',
      filterEdit: 'Edits',
      filterCommand: 'Shell',
      collapseAll: 'Collapse all',
      jumpToCited: 'Jump to cited line',
      about: 'About this panel',
      stepsCountTag: '{n} steps',
      directory: 'Folder',
      uncategorized: 'Other content',
    }

    const CSS = `
      /* 青石 Slate 的变量：面板内所有颜色 / 字体 / 圆角 / 阴影都从这里取 */
      .dsrl-root {
        --dsrl-bg: #f3f5f8;
        --dsrl-surface: #ffffff;
        --dsrl-surface-2: #eceff3;
        --dsrl-text: #17202b;
        --dsrl-muted: #536073;
        --dsrl-line: #dce1e8;
        --dsrl-line-strong: #a9b3c0;
        --dsrl-primary: #2d5e91;
        --dsrl-primary-hover: #244d78;
        --dsrl-primary-soft: #e5edf6;
        --dsrl-success: #1c7a4d;
        --dsrl-success-soft: #e2f2e9;
        --dsrl-warning: #8f6000;
        --dsrl-warning-soft: #fbf0d6;
        --dsrl-warning-fill: #d09a1e;
        --dsrl-danger: #bf3b30;
        --dsrl-danger-soft: #fbe8e5;
        --dsrl-radius-sm: 4px;
        --dsrl-radius-md: 6px;
        --dsrl-radius-lg: 8px;
        --dsrl-radius-xl: 12px;
        --dsrl-radius-full: 999px;
        --dsrl-shadow-sm: 0 1px 2px rgb(16 24 40 / 0.06);
        --dsrl-shadow-md: 0 1px 2px rgb(16 24 40 / 0.05), 0 4px 12px -2px rgb(16 24 40 / 0.1);
        --dsrl-shadow-lg: 0 2px 6px rgb(16 24 40 / 0.06), 0 18px 40px -8px rgb(16 24 40 / 0.24);
        --dsrl-ring: 0 0 0 3px rgb(45 94 145 / 0.32);
        --dsrl-font: system-ui, "PingFang SC", "HarmonyOS Sans SC", "MiSans", "Noto Sans SC", "Microsoft YaHei", sans-serif;
        --dsrl-mono: "JetBrains Mono", "SF Mono", Menlo, Consolas, monospace;
        --dsrl-fs-12: 12px;
        --dsrl-fs-13: 13px;
        --dsrl-fs-14: 14px;
        --dsrl-fs-16: 16px;
        --dsrl-dur: 160ms;
        --dsrl-ease: cubic-bezier(0.2, 0.8, 0.2, 1);
        height: 100%;
        overflow: auto;
        background: var(--dsrl-bg);
        color: var(--dsrl-text);
        font: 400 13px/1.55 var(--dsrl-font);
        -webkit-font-smoothing: antialiased;
      }
      [data-ds-dark-theme] .dsrl-root {
        --dsrl-bg: #0f141b;
        --dsrl-surface: #161d26;
        --dsrl-surface-2: #1d2631;
        --dsrl-text: #e6ebf1;
        --dsrl-muted: #97a3b3;
        --dsrl-line: #2a3542;
        --dsrl-line-strong: #45525f;
        --dsrl-primary: #7aaee3;
        --dsrl-primary-hover: #97c1eb;
        --dsrl-primary-soft: #1c3048;
        --dsrl-success: #5cc795;
        --dsrl-success-soft: #15301f;
        --dsrl-warning: #e3b451;
        --dsrl-warning-soft: #33280f;
        --dsrl-warning-fill: #d7a73e;
        --dsrl-danger: #f2837a;
        --dsrl-danger-soft: #3a1b19;
        --dsrl-shadow-sm: 0 1px 2px rgb(0 0 0 / 0.4);
        --dsrl-shadow-md: 0 1px 2px rgb(0 0 0 / 0.4), 0 6px 16px -4px rgb(0 0 0 / 0.5);
        --dsrl-shadow-lg: 0 2px 6px rgb(0 0 0 / 0.4), 0 18px 40px -8px rgb(0 0 0 / 0.6);
        --dsrl-ring: 0 0 0 3px rgb(122 174 227 / 0.4);
      }
      .dsrl-inner {
        display: flex;
        flex-direction: column;
        box-sizing: border-box;
        width: 100%;
        min-height: 100%;
      }

      /* ── 标题栏 ── */
      .dsrl-titlebar {
        position: sticky;
        top: 0;
        z-index: 14;
        display: flex;
        align-items: center;
        gap: 8px;
        box-sizing: border-box;
        height: 46px;
        padding: 0 10px 0 14px;
        border-bottom: 1px solid var(--dsrl-line);
        background: var(--dsrl-surface);
      }
      .dsrl-titlebar-icon {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex: none;
        color: var(--dsrl-primary);
      }
      .dsrl-title {
        margin: 0;
        font-size: var(--dsrl-fs-14);
        font-weight: 600;
        letter-spacing: 0.01em;
        line-height: 1.2;
        color: var(--dsrl-text);
      }
      .dsrl-title-total {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex: none;
        min-width: 22px;
        height: 20px;
        padding: 0 7px;
        border-radius: var(--dsrl-radius-sm);
        background: var(--dsrl-surface-2);
        color: var(--dsrl-muted);
        font-size: var(--dsrl-fs-12);
        font-variant-numeric: tabular-nums;
      }
      .dsrl-titlebar-actions {
        display: flex;
        align-items: center;
        gap: 2px;
        margin-left: auto;
      }
      .dsrl-iconbtn {
        appearance: none;
        -webkit-appearance: none;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex: none;
        width: 28px;
        height: 28px;
        padding: 0;
        border: 0;
        border-radius: var(--dsrl-radius-md);
        background: transparent;
        color: var(--dsrl-muted);
        cursor: pointer;
        transition: background-color var(--dsrl-dur) var(--dsrl-ease), color var(--dsrl-dur) var(--dsrl-ease);
      }
      .dsrl-iconbtn:hover {
        background: var(--dsrl-surface-2);
        color: var(--dsrl-text);
      }
      .dsrl-iconbtn[aria-expanded='true'] {
        background: var(--dsrl-primary-soft);
        color: var(--dsrl-primary);
      }
      .dsrl-iconbtn:focus-visible {
        outline: 2px solid var(--dsrl-primary);
        outline-offset: -2px;
      }
      .dsrl-description {
        margin: 0;
        padding: 9px 12px 10px;
        border-bottom: 1px solid var(--dsrl-line);
        background: var(--dsrl-surface);
        color: var(--dsrl-muted);
        font-size: var(--dsrl-fs-12);
        line-height: 1.65;
      }

      /* ── 工具栏：步骤选择 + 类型筛选 ── */
      .dsrl-nav {
        position: sticky;
        top: 46px;
        z-index: 13;
        display: flex;
        flex-direction: column;
        gap: 8px;
        box-sizing: border-box;
        padding: 10px 14px 12px;
        background: var(--dsrl-surface);
        border-bottom: 1px solid var(--dsrl-line);
      }
      .dsrl-nav-row { display: flex; align-items: stretch; gap: 6px; }
      .dsrl-picker { position: relative; flex: 1; min-width: 0; }
      .dsrl-picker-trigger {
        appearance: none;
        -webkit-appearance: none;
        display: flex;
        align-items: center;
        gap: 8px;
        box-sizing: border-box;
        width: 100%;
        height: 40px;
        padding: 0 10px 0 12px;
        border: 1px solid var(--dsrl-line-strong);
        border-radius: var(--dsrl-radius-md);
        background: var(--dsrl-surface);
        color: var(--dsrl-text);
        font: inherit;
        text-align: left;
        cursor: pointer;
        box-shadow: var(--dsrl-shadow-sm);
        transition: border-color var(--dsrl-dur) var(--dsrl-ease), background-color var(--dsrl-dur) var(--dsrl-ease);
      }
      .dsrl-picker-trigger:hover { background: var(--dsrl-surface-2); }
      .dsrl-picker-trigger:focus-visible {
        outline: none;
        border-color: var(--dsrl-primary);
        box-shadow: var(--dsrl-ring);
      }
      .dsrl-picker-value {
        flex: none;
        max-width: 58%;
        overflow: hidden;
        font-size: var(--dsrl-fs-13);
        font-weight: 600;
        line-height: 1.4;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .dsrl-picker-sub {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        color: var(--dsrl-muted);
        font-size: var(--dsrl-fs-12);
        font-variant-numeric: tabular-nums;
        line-height: 1.4;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .dsrl-picker-chevron {
        flex: none;
        color: var(--dsrl-muted);
        pointer-events: none;
        transition: transform var(--dsrl-dur) var(--dsrl-ease);
      }
      .dsrl-picker-trigger[aria-expanded='true'] .dsrl-picker-chevron { transform: rotate(180deg); }
      .dsrl-picker-menu {
        position: absolute;
        top: calc(100% + 4px);
        right: 0;
        left: 0;
        z-index: 20;
        box-sizing: border-box;
        max-height: min(52vh, 360px);
        overflow-y: auto;
        padding: 4px;
        border: 1px solid var(--dsrl-line);
        border-radius: var(--dsrl-radius-lg);
        background: var(--dsrl-surface);
        box-shadow: var(--dsrl-shadow-md);
      }
      .dsrl-picker-group + .dsrl-picker-group {
        margin-top: 4px;
        padding-top: 4px;
        border-top: 1px solid var(--dsrl-line);
      }
      .dsrl-picker-group-toggle {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        box-sizing: border-box;
        width: 100%;
        margin: 0;
        padding: 4px 7px;
        border: 0;
        border-radius: var(--dsrl-radius-sm);
        background: transparent;
        color: var(--dsrl-muted);
        font: inherit;
        font-size: var(--dsrl-fs-12);
        font-weight: 600;
        letter-spacing: 0.04em;
        line-height: 1.4;
        text-align: left;
        cursor: pointer;
      }
      .dsrl-picker-group-toggle:hover {
        background: var(--dsrl-surface-2);
        color: var(--dsrl-text);
      }
      .dsrl-picker-group-toggle:focus-visible {
        outline: none;
        box-shadow: var(--dsrl-ring);
      }
      .dsrl-picker-group-label {
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .dsrl-picker-group-count {
        flex: none;
        margin-left: auto;
        color: var(--dsrl-muted);
        font-weight: 400;
        letter-spacing: 0;
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
      }
      .dsrl-picker-group-chevron {
        flex: none;
        color: var(--dsrl-muted);
        transition: transform var(--dsrl-dur) var(--dsrl-ease);
      }
      .dsrl-picker-group-toggle[aria-expanded='false'] .dsrl-picker-group-chevron {
        transform: rotate(-90deg);
      }
      .dsrl-picker-group-body {
        display: flex;
        flex-direction: column;
      }
      .dsrl-picker-group-body[hidden] { display: none; }
      .dsrl-picker-option {
        display: flex;
        flex-direction: column;
        gap: 1px;
        box-sizing: border-box;
        width: 100%;
        margin: 0;
        padding: 5px 7px;
        border: 0;
        border-radius: var(--dsrl-radius-sm);
        background: transparent;
        color: var(--dsrl-text);
        font: inherit;
        font-size: var(--dsrl-fs-13);
        text-align: left;
        cursor: pointer;
      }
      .dsrl-picker-option:hover { background: var(--dsrl-surface-2); }
      .dsrl-picker-option:focus-visible {
        outline: none;
        box-shadow: var(--dsrl-ring);
      }
      .dsrl-picker-option[aria-current='true'] {
        background: var(--dsrl-primary-soft);
      }
      .dsrl-picker-option-row {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        gap: 10px;
        min-width: 0;
      }
      .dsrl-picker-option-title {
        min-width: 0;
        overflow: hidden;
        font-size: var(--dsrl-fs-13);
        font-weight: 600;
        line-height: 1.45;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .dsrl-picker-option-count {
        flex: none;
        color: var(--dsrl-muted);
        font-size: var(--dsrl-fs-12);
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
      }
      .dsrl-picker-option-preview {
        display: block;
        overflow: hidden;
        color: var(--dsrl-muted);
        font-size: var(--dsrl-fs-12);
        line-height: 1.45;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .dsrl-count { font-variant-numeric: tabular-nums; }
      .dsrl-count-cite { color: var(--dsrl-primary); }
      .dsrl-count-edit { color: var(--dsrl-warning); }
      .dsrl-count-command { color: var(--dsrl-success); }
      .dsrl-count-sep { color: var(--dsrl-muted); }

      /* 分段筛选 */
      .dsrl-filters {
        display: grid;
        grid-auto-flow: column;
        grid-auto-columns: 1fr;
        gap: 2px;
        padding: 3px;
        border: 1px solid var(--dsrl-line);
        border-radius: var(--dsrl-radius-md);
        background: var(--dsrl-surface-2);
      }
      .dsrl-filter {
        appearance: none;
        -webkit-appearance: none;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 5px;
        min-width: 0;
        height: 28px;
        padding: 0 6px;
        border: 0;
        border-radius: var(--dsrl-radius-sm);
        background: transparent;
        color: var(--dsrl-muted);
        font: inherit;
        font-size: var(--dsrl-fs-12);
        line-height: 1;
        white-space: nowrap;
        cursor: pointer;
        transition: background-color var(--dsrl-dur) var(--dsrl-ease), color var(--dsrl-dur) var(--dsrl-ease);
      }
      .dsrl-filter:hover { color: var(--dsrl-text); }
      .dsrl-filter:focus-visible {
        outline: none;
        box-shadow: var(--dsrl-ring);
      }
      .dsrl-filter[aria-pressed='true'] {
        background: var(--dsrl-surface);
        color: var(--dsrl-text);
        font-weight: 600;
        box-shadow: var(--dsrl-shadow-sm);
      }
      .dsrl-filters .dsrl-cat-cite { --dsrl-cat: var(--dsrl-primary); }
      .dsrl-filters .dsrl-cat-edit { --dsrl-cat: var(--dsrl-warning-fill); }
      .dsrl-filters .dsrl-cat-command { --dsrl-cat: var(--dsrl-success); }
      .dsrl-filter-dot {
        flex: none;
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background: var(--dsrl-cat, var(--dsrl-muted));
      }
      .dsrl-filter-count {
        flex: none;
        color: var(--dsrl-muted);
        font-size: var(--dsrl-fs-12);
        font-variant-numeric: tabular-nums;
      }
      .dsrl-filter[aria-pressed='true'] .dsrl-filter-count { color: var(--dsrl-muted); }

      /* 类别色（引用 = 主色，编辑 = 警告，命令 = 成功） */
      .dsrl-cat-cite,
      .dsrl-card[data-category='citation'] {
        --dsrl-cat-color: var(--dsrl-primary);
        --dsrl-cat-soft: var(--dsrl-primary-soft);
        --dsrl-cat-line: color-mix(in oklab, var(--dsrl-primary) 34%, var(--dsrl-surface));
      }
      .dsrl-cat-edit,
      .dsrl-card[data-category='edit'] {
        --dsrl-cat-color: var(--dsrl-warning);
        --dsrl-cat-soft: var(--dsrl-warning-soft);
        --dsrl-cat-line: color-mix(in oklab, var(--dsrl-warning-fill) 45%, var(--dsrl-surface));
      }
      .dsrl-cat-command,
      .dsrl-card[data-category='command'] {
        --dsrl-cat-color: var(--dsrl-success);
        --dsrl-cat-soft: var(--dsrl-success-soft);
        --dsrl-cat-line: color-mix(in oklab, var(--dsrl-success) 34%, var(--dsrl-surface));
      }
      .dsrl-cat-chip {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex: none;
        color: var(--dsrl-cat-color);
      }

      /* ── 内容 ── */
      .dsrl-message { flex: 1; padding: 4px 14px 18px; }
      .dsrl-message-meta { display: none; }
      .dsrl-message-preview {
        display: -webkit-box;
        -webkit-line-clamp: 2;
        -webkit-box-orient: vertical;
        overflow: hidden;
        margin: 8px 2px 2px;
        color: var(--dsrl-muted);
        font-size: var(--dsrl-fs-12);
        line-height: 1.6;
      }
      .dsrl-more { margin-top: 12px; }
      .dsrl-more-toggle {
        display: flex;
        align-items: center;
        gap: 6px;
        box-sizing: border-box;
        width: 100%;
        height: 26px;
        margin: 0;
        padding: 0 2px;
        border: 0;
        background: transparent;
        color: var(--dsrl-muted);
        font: inherit;
        font-size: var(--dsrl-fs-12);
        font-weight: 600;
        letter-spacing: 0.02em;
        line-height: 1;
        text-align: left;
        cursor: pointer;
        transition: color var(--dsrl-dur) var(--dsrl-ease);
      }
      .dsrl-more-toggle:hover { color: var(--dsrl-text); }
      .dsrl-more-toggle:focus-visible {
        outline: none;
        box-shadow: var(--dsrl-ring);
        border-radius: var(--dsrl-radius-sm);
      }
      .dsrl-more-count {
        color: var(--dsrl-muted);
        font-weight: 500;
        font-variant-numeric: tabular-nums;
      }
      .dsrl-more-chevron {
        flex: none;
        margin-left: auto;
        color: var(--dsrl-muted);
        transition: transform var(--dsrl-dur) var(--dsrl-ease);
      }
      .dsrl-more-toggle[aria-expanded='false'] .dsrl-more-chevron { transform: rotate(-90deg); }
      .dsrl-list {
        display: flex;
        flex-direction: column;
        gap: 10px;
        margin: 4px 0 0;
        padding: 0;
        list-style: none;
      }

      /* ── 卡片 ── */
      .dsrl-card {
        position: relative;
        border: 1px solid var(--dsrl-line);
        border-radius: var(--dsrl-radius-lg);
        background: var(--dsrl-surface);
        transition: border-color var(--dsrl-dur) var(--dsrl-ease), box-shadow var(--dsrl-dur) var(--dsrl-ease);
      }
      .dsrl-card:hover { border-color: var(--dsrl-line-strong); }
      .dsrl-card[data-open='true'] {
        border-color: var(--dsrl-line-strong);
        box-shadow: var(--dsrl-shadow-md);
      }
      .dsrl-ref {
        display: flex;
        align-items: center;
        gap: 8px;
        box-sizing: border-box;
        width: 100%;
        padding: 11px 12px 0;
        border: 0;
        border-radius: var(--dsrl-radius-lg) var(--dsrl-radius-lg) 0 0;
        background: transparent;
        color: inherit;
        font: inherit;
        text-align: left;
        cursor: pointer;
      }
      .dsrl-ref:focus-visible {
        outline: 2px solid var(--dsrl-primary);
        outline-offset: -2px;
      }
      .dsrl-chevron {
        flex: none;
        color: var(--dsrl-muted);
        transform: rotate(-90deg);
        transition: transform var(--dsrl-dur) var(--dsrl-ease);
      }
      .dsrl-card[data-open='true'] .dsrl-chevron { transform: rotate(0deg); }
      .dsrl-filechip {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex: none;
        width: 28px;
        height: 28px;
        border-radius: var(--dsrl-radius-md);
        background: var(--dsrl-cat-soft, var(--dsrl-surface-2));
        color: var(--dsrl-cat-color, var(--dsrl-muted));
      }
      .dsrl-name {
        flex: none;
        max-width: 56%;
        overflow: hidden;
        font-size: var(--dsrl-fs-14);
        font-weight: 600;
        line-height: 28px;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .dsrl-tags {
        display: flex;
        align-items: center;
        gap: 4px;
        flex: none;
        margin-left: auto;
      }
      .dsrl-badge {
        flex: none;
        display: inline-flex;
        align-items: center;
        height: 22px;
        padding: 0 8px;
        border-radius: var(--dsrl-radius-sm);
        background: var(--dsrl-surface-2);
        color: var(--dsrl-text);
        font-size: var(--dsrl-fs-12);
        font-weight: 500;
        line-height: 1;
        white-space: nowrap;
      }
      .dsrl-badge.dsrl-cat-badge {
        background: var(--dsrl-cat-soft);
        color: var(--dsrl-cat-color);
      }
      .dsrl-badge.dsrl-cat-badge svg { display: none; }
      .dsrl-path {
        margin: 5px 12px 0 58px;
        overflow: hidden;
        color: var(--dsrl-muted);
        font-family: var(--dsrl-mono);
        font-size: var(--dsrl-fs-12);
        line-height: 1.5;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .dsrl-quote {
        margin: 9px 12px 0 58px;
        padding-left: 10px;
        border-left: 2px solid var(--dsrl-cat-line, var(--dsrl-line));
        color: var(--dsrl-text);
        font-size: var(--dsrl-fs-13);
        line-height: 1.65;
        display: -webkit-box;
        -webkit-line-clamp: 2;
        -webkit-box-orient: vertical;
        overflow: hidden;
      }
      .dsrl-card[data-open='true'] .dsrl-quote {
        display: block;
        -webkit-line-clamp: unset;
        overflow: visible;
      }
      .dsrl-meta {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 4px 10px;
        margin: 9px 12px 12px 58px;
        color: var(--dsrl-muted);
        font-size: var(--dsrl-fs-12);
        line-height: 1.5;
      }
      .dsrl-meta-mono {
        color: var(--dsrl-muted);
        font-family: var(--dsrl-mono);
      }
      .dsrl-card[data-open='true'] .dsrl-meta { margin-bottom: 10px; }

      /* ── 展开的原文 ── */
      .dsrl-source {
        margin: 0 10px 10px;
        overflow: hidden;
        border-radius: var(--dsrl-radius-md);
        background: var(--dsrl-surface-2);
      }
      .dsrl-source-bar {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 6px 8px 6px 12px;
        border-bottom: 1px solid var(--dsrl-line);
      }
      .dsrl-source-heading {
        display: flex;
        align-items: center;
        gap: 6px;
        min-width: 0;
        color: var(--dsrl-muted);
        font-size: var(--dsrl-fs-12);
        line-height: 1.5;
      }
      .dsrl-source-title {
        min-width: 0;
        overflow: hidden;
        color: var(--dsrl-muted);
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .dsrl-source-title em {
        margin-left: 6px;
        color: var(--dsrl-muted);
        font-style: normal;
      }
      .dsrl-source-dot { display: none; }
      .dsrl-source-meta { color: var(--dsrl-muted); font-variant-numeric: tabular-nums; }
      .dsrl-source-label { display: none; }
      .dsrl-source-actions {
        display: flex;
        align-items: center;
        gap: 2px;
        flex: none;
        margin-left: auto;
      }
      .dsrl-copy {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        flex: none;
        height: 24px;
        padding: 0 8px;
        border: 1px solid transparent;
        border-radius: var(--dsrl-radius-sm);
        background: transparent;
        color: var(--dsrl-muted);
        font: inherit;
        font-size: var(--dsrl-fs-12);
        line-height: 1;
        white-space: nowrap;
        cursor: pointer;
        transition: background-color var(--dsrl-dur) var(--dsrl-ease), color var(--dsrl-dur) var(--dsrl-ease);
      }
      .dsrl-copy:hover {
        background: var(--dsrl-primary-soft);
        color: var(--dsrl-primary);
      }
      .dsrl-copy:focus-visible {
        outline: none;
        box-shadow: var(--dsrl-ring);
      }
      .dsrl-code {
        margin: 0;
        padding: 6px 0;
        overflow: visible;
        font-family: var(--dsrl-mono);
        font-size: var(--dsrl-fs-12);
        line-height: 1.7;
        color: var(--dsrl-text);
        white-space: pre;
        tab-size: 2;
      }
      .dsrl-line {
        display: grid;
        grid-template-columns: 44px minmax(0, 1fr);
        align-items: start;
        padding-right: 10px;
      }
      .dsrl-line[data-cited='true'] {
        background: color-mix(in oklab, var(--dsrl-primary) 10%, transparent);
        box-shadow: inset 2px 0 0 var(--dsrl-primary);
      }
      .dsrl-lineno {
        padding-right: 11px;
        color: var(--dsrl-muted);
        text-align: right;
        user-select: none;
        font-variant-numeric: tabular-nums;
      }
      .dsrl-line[data-cited='true'] .dsrl-lineno {
        color: var(--dsrl-primary);
        font-weight: 600;
      }
      .dsrl-linetext {
        min-width: 0;
        overflow-wrap: anywhere;
        white-space: pre-wrap;
        color: var(--dsrl-text);
      }
      .dsrl-line[data-heading='true'] .dsrl-linetext { font-weight: 600; }
      .dsrl-note {
        margin: 0;
        padding: 6px 12px 7px;
        border-top: 1px solid var(--dsrl-line);
        color: var(--dsrl-muted);
        font-size: var(--dsrl-fs-12);
        line-height: 1.5;
      }
      .dsrl-note-edit { border-top: 0; padding-top: 0; }

      /* ── 状态与空态 ── */
      .dsrl-state {
        display: flex;
        align-items: flex-start;
        flex-wrap: wrap;
        gap: 5px 8px;
        padding: 12px 10px;
        color: var(--dsrl-muted);
        font-size: var(--dsrl-fs-12);
        line-height: 1.55;
      }
      .dsrl-state-title {
        flex-basis: 100%;
        color: var(--dsrl-text);
        font-size: var(--dsrl-fs-13);
        font-weight: 600;
      }
      .dsrl-state-detail { flex-basis: 100%; color: var(--dsrl-muted); }
      .dsrl-error-code {
        flex-basis: 100%;
        color: var(--dsrl-muted);
        font-family: var(--dsrl-mono);
        font-size: var(--dsrl-fs-12);
      }
      .dsrl-spinner {
        flex: none;
        display: inline-block;
        width: 12px;
        height: 12px;
        margin-top: 2px;
        border: 2px solid var(--dsrl-line);
        border-top-color: var(--dsrl-primary);
        border-radius: 50%;
        animation: dsrl-spin 0.85s linear infinite;
      }
      @keyframes dsrl-spin { to { transform: rotate(360deg); } }
      .dsrl-retry {
        margin: 2px 0 0;
        height: 28px;
        padding: 0 10px;
        border: 1px solid var(--dsrl-line-strong);
        border-radius: var(--dsrl-radius-md);
        background: var(--dsrl-surface);
        color: var(--dsrl-text);
        font: inherit;
        font-size: var(--dsrl-fs-13);
        cursor: pointer;
        transition: background-color var(--dsrl-dur) var(--dsrl-ease);
      }
      .dsrl-retry:hover { background: var(--dsrl-surface-2); }
      .dsrl-retry:focus-visible { outline: none; box-shadow: var(--dsrl-ring); }
      .dsrl-dir-list {
        display: flex;
        flex-direction: column;
        margin: 0;
        padding: 5px 9px;
        list-style: none;
        max-height: min(50vh, 480px);
        overflow: auto;
      }
      .dsrl-dir-row {
        display: flex;
        align-items: center;
        gap: 7px;
        min-width: 0;
        padding: 2px 0;
        color: var(--dsrl-text);
        font-family: var(--dsrl-mono);
        font-size: var(--dsrl-fs-12);
        line-height: 1.6;
      }
      .dsrl-dir-row svg { flex: none; color: var(--dsrl-muted); }
      .dsrl-dir-name { overflow-wrap: anywhere; }
      .dsrl-dir-type {
        margin-left: auto;
        flex: none;
        color: var(--dsrl-muted);
        font-family: inherit;
        font-size: var(--dsrl-fs-12);
      }
      .dsrl-empty {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        padding: 26px 14px 18px;
      }
      .dsrl-empty-art {
        width: 48px;
        height: 48px;
        margin-bottom: 8px;
        color: var(--dsrl-muted);
      }
      .dsrl-empty-title {
        margin: 0 0 4px;
        color: var(--dsrl-text);
        font-size: var(--dsrl-fs-16);
        font-weight: 600;
        line-height: 1.4;
      }
      .dsrl-empty-hint {
        max-width: 46ch;
        margin: 0;
        color: var(--dsrl-muted);
        font-size: var(--dsrl-fs-13);
        line-height: 1.6;
      }
      .dsrl-empty-extra {
        margin-top: 8px;
        color: var(--dsrl-muted);
        font-size: var(--dsrl-fs-12);
        line-height: 1.55;
      }
      .dsrl-linkbtn {
        margin-top: 10px;
        height: 32px;
        padding: 0 12px;
        border: 1px solid var(--dsrl-line-strong);
        border-radius: var(--dsrl-radius-md);
        background: var(--dsrl-surface);
        color: var(--dsrl-text);
        font: inherit;
        font-size: var(--dsrl-fs-13);
        font-weight: 500;
        cursor: pointer;
        box-shadow: var(--dsrl-shadow-sm);
        transition: background-color var(--dsrl-dur) var(--dsrl-ease);
      }
      .dsrl-linkbtn:hover { background: var(--dsrl-surface-2); }
      .dsrl-linkbtn:focus-visible { outline: none; box-shadow: var(--dsrl-ring); }

      /* ── 底部状态栏 ── */
      .dsrl-statusbar {
        position: sticky;
        bottom: 0;
        z-index: 12;
        display: flex;
        align-items: center;
        gap: 12px;
        box-sizing: border-box;
        height: 32px;
        padding: 0 14px;
        border-top: 1px solid var(--dsrl-line);
        background: var(--dsrl-surface);
        color: var(--dsrl-muted);
        font-size: var(--dsrl-fs-12);
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
      }
      .dsrl-status-item {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        min-width: 0;
      }
      .dsrl-status-dot {
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background: var(--dsrl-cat-color, var(--dsrl-muted));
      }
      .dsrl-status-steps {
        margin-left: auto;
        overflow: hidden;
        color: var(--dsrl-muted);
        text-overflow: ellipsis;
      }

      @media (max-width: 420px) {
        .dsrl-name { max-width: 48%; }
        .dsrl-path, .dsrl-quote, .dsrl-meta { margin-left: 12px; }
      }
      @media (prefers-reduced-motion: reduce) {
        .dsrl-ref, .dsrl-chevron, .dsrl-more-chevron, .dsrl-iconbtn,
        .dsrl-filter, .dsrl-copy, .dsrl-retry, .dsrl-linkbtn,
        .dsrl-picker-chevron, .dsrl-picker-group-chevron,
        .dsrl-picker-trigger, .dsrl-card {
          transition: none;
        }
      }
    `

    // This stylesheet must be live whenever Chat is on screen, not only while
    // the Reference Lens sidebar is mounted. The session header provides the
    // single always-present style host for these decorator wrappers.
    const CHAT_CSS = `
      .dsrl-chat-assistant-wrap,
      .dsrl-chat-turn-wrap {
        position: relative;
        min-width: 0;
      }
      .dsrl-chat-assistant-wrap[data-dsrl-badge-count='1'] [data-variant='think'] {
        box-sizing: border-box;
        padding-right: 48px;
      }
      .dsrl-chat-assistant-wrap[data-dsrl-badge-count='2'] [data-variant='think'] {
        box-sizing: border-box;
        padding-right: 98px;
      }
      .dsrl-chat-assistant-wrap[data-dsrl-badge-count='3'] [data-variant='think'] {
        box-sizing: border-box;
        padding-right: 148px;
      }
      .dsrl-thought-badge,
      .dsrl-turn-total {
        flex: none;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 4px;
        box-sizing: border-box;
        height: calc(24px + var(--dsh-content-font-delta, 0px));
        padding: 0 6px;
        border: 0;
        border-radius: var(--dsw-radius-sm);
        background: transparent;
        color: var(--dsw-alias-label-tertiary);
        font: inherit;
        font-size: calc(var(--dsh-content-font-size-secondary, 13px) - 1px);
        font-weight: 400;
        line-height: inherit;
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
        cursor: pointer;
        z-index: 2;
        transition: background-color 100ms ease, color 100ms ease;
      }
      .dsrl-thought-badges,
      .dsrl-turn-badges {
        position: absolute;
        right: 0;
        z-index: 2;
        display: flex;
        align-items: center;
        gap: 2px;
      }
      .dsrl-turn-badges { top: 0; }
      .dsrl-thought-badge.dsrl-cat-cite,
      .dsrl-turn-total.dsrl-cat-cite { --dsrl-badge-color: var(--dsw-alias-brand-primary); }
      .dsrl-thought-badge.dsrl-cat-edit,
      .dsrl-turn-total.dsrl-cat-edit { --dsrl-badge-color: var(--dsw-alias-state-warn-primary); }
      .dsrl-thought-badge.dsrl-cat-command,
      .dsrl-turn-total.dsrl-cat-command { --dsrl-badge-color: var(--dsw-alias-state-success-primary); }
      .dsrl-thought-badge svg,
      .dsrl-turn-total svg {
        flex: none;
        width: 14px;
        height: 14px;
        color: var(--dsrl-badge-color, currentColor);
      }
      .dsrl-thought-badge:hover,
      .dsrl-turn-total:hover,
      .dsrl-thought-badge:focus-visible,
      .dsrl-turn-total:focus-visible {
        background: var(--dsw-alias-interactive-bg-hover);
        color: var(--dsw-alias-label-secondary);
      }
      .dsrl-thought-badge:focus-visible,
      .dsrl-turn-total:focus-visible {
        outline: 2px solid var(--dsw-alias-brand-primary);
        outline-offset: 1px;
      }
      .dsrl-chat-turn-wrap[data-dsrl-badge-count='1'] > [data-turn-process] { padding-right: 96px; }
      .dsrl-chat-turn-wrap[data-dsrl-badge-count='2'] > [data-turn-process] { padding-right: 168px; }
      .dsrl-chat-turn-wrap[data-dsrl-badge-count='3'] > [data-turn-process] { padding-right: 240px; }
      @keyframes dsrl-locate-flash {
        0% {
          background-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 15%, transparent);
          box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--dsw-alias-brand-primary) 38%, transparent);
        }
        55% {
          background-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 8%, transparent);
          box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--dsw-alias-brand-primary) 22%, transparent);
        }
        100% {
          background-color: transparent;
          box-shadow: inset 0 0 0 1px transparent;
        }
      }
      .dsrl-locate-highlight {
        border-radius: 8px;
        animation: dsrl-locate-flash 1.9s ease-out both;
      }
      @media (prefers-reduced-motion: reduce) {
        .dsrl-thought-badge,
        .dsrl-turn-total { transition: none; }
        .dsrl-locate-highlight {
          animation: none;
          background-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 14%, transparent);
          box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--dsw-alias-brand-primary) 30%, transparent);
        }
      }
    `

    function svgProps(size, extra) {
      return Object.assign({
        width: size || 16,
        height: size || 16,
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.65,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': true,
        focusable: false,
      }, extra || {})
    }

    function PaperQuoteIcon({ size = 16 }) {
      return h('svg', svgProps(size),
        h('path', { d: 'M6.5 3.5h7l4.5 4.5v12.5h-11.5V3.5Z' }),
        h('path', { d: 'M13.5 3.5V8H18' }),
        h('path', { d: 'M9.5 13.2c0-1.7.8-2.7 2.3-3.2l.5 1.1c-.9.3-1.3.8-1.4 1.5h1v2.6H9.5v-2Zm3.3 0c0-1.7.8-2.7 2.3-3.2l.5 1.1c-.9.3-1.3.8-1.4 1.5h1v2.6h-2.4v-2Z' })
      )
    }

    function EditIcon({ size = 16 }) {
      return h('svg', svgProps(size),
        h('path', { d: 'M4.5 19.5l1-4.1L16.2 4.7a1.8 1.8 0 0 1 2.5 0l.6.6a1.8 1.8 0 0 1 0 2.5L8.6 18.5l-4.1 1Z' }),
        h('path', { d: 'm15 5.9 3.1 3.1' })
      )
    }

    function CommandIcon({ size = 16 }) {
      return h('svg', svgProps(size),
        h('path', { d: 'm5 7.5 4.5 4.5L5 16.5' }),
        h('path', { d: 'M12 16.5h7' })
      )
    }

    function FileIcon({ size = 16 }) {
      return h('svg', svgProps(size),
        h('path', { d: 'M6.5 3.5h7l4.5 4.5v12.5h-11.5V3.5Z' }),
        h('path', { d: 'M13.5 3.5V8H18' }),
        h('path', { d: 'M9.3 12.2h5.4M9.3 15.5h3.8' })
      )
    }

    function DocIcon({ size = 16 }) {
      return h('svg', svgProps(size),
        h('path', { d: 'M5 5.2c2.2-.8 4.6-.5 7 .9 2.4-1.4 4.8-1.7 7-.9v12.7c-2.2-.8-4.6-.5-7 .9-2.4-1.4-4.8-1.7-7-.9V5.2Z' }),
        h('path', { d: 'M12 6.1v12.7M8 8.7c1-.2 1.7-.1 2.5.2M8 12c1-.2 1.7-.1 2.5.2M13.6 8.9c.8-.3 1.6-.4 2.5-.2M13.6 12.2c.8-.3 1.6-.4 2.5-.2' })
      )
    }

    function CodeIcon({ size = 16 }) {
      return h('svg', svgProps(size),
        h('path', { d: 'm8.5 7-4 5 4 5M15.5 7l4 5-4 5M13.5 4.5l-3 15' })
      )
    }

    function FolderIcon({ size = 16 }) {
      return h('svg', svgProps(size),
        h('path', { d: 'M3.5 7.2A1.7 1.7 0 0 1 5.2 5.5h4l1.8 2.1h7.8v9.7a1.7 1.7 0 0 1-1.7 1.7H5.2a1.7 1.7 0 0 1-1.7-1.7V7.2Z' })
      )
    }

    function ChevronDownIcon({ size = 14, className }) {
      return h('svg', svgProps(size, { className }),
        h('path', { d: 'm6 9 6 6 6-6' })
      )
    }

    function CopyIcon({ size = 12 }) {
      return h('svg', svgProps(size),
        h('rect', { x: 8.5, y: 8.5, width: 10.5, height: 11, rx: 1.8 }),
        h('path', { d: 'M15.5 8.5V6.6a1.8 1.8 0 0 0-1.8-1.8H6.6a1.8 1.8 0 0 0-1.8 1.8v6.9a1.8 1.8 0 0 0 1.8 1.8h2' })
      )
    }

    function CollapseAllIcon({ size = 14 }) {
      return h('svg', svgProps(size),
        h('path', { d: 'm6 4.5 6 6 6-6' }),
        h('path', { d: 'm6 12.5 6 6 6-6' })
      )
    }

    function InfoIcon({ size = 14 }) {
      return h('svg', svgProps(size),
        h('circle', { cx: 12, cy: 12, r: 8.6 }),
        h('path', { d: 'M12 11.2v5' }),
        h('path', { d: 'M12 7.8v.2' })
      )
    }

    function EmptyArt() {
      return h('svg', {
        className: 'dsrl-empty-art',
        width: 156,
        height: 112,
        viewBox: '0 0 156 112',
        fill: 'none',
        'aria-hidden': true,
      },
        h('path', { d: 'M28 17h55l19 19v59H28V17Z', stroke: 'currentColor', strokeWidth: 2, strokeLinejoin: 'round' }),
        h('path', { d: 'M83 17v19h19', stroke: 'currentColor', strokeWidth: 2, strokeLinejoin: 'round' }),
        h('path', { d: 'M42 48h29M42 58h34M42 68h20', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', opacity: '.55' }),
        h('circle', { cx: 108, cy: 72, r: 23, fill: 'var(--dsw-alias-bg-base)', stroke: 'currentColor', strokeWidth: 2 }),
        h('path', { d: 'm125 89 14 14', stroke: 'currentColor', strokeWidth: 3, strokeLinecap: 'round' }),
        h('path', { d: 'M99 66c0-5.8 3-9.3 8.3-10.8l1.5 3.5c-3.3 1-4.8 2.7-5 5.2h3.7v8.5H99V66Zm10.7 0c0-5.8 3-9.3 8.3-10.8l1.5 3.5c-3.3 1-4.8 2.7-5 5.2h3.7v8.5h-8.5V66Z', fill: 'currentColor' }),
        h('path', { d: 'M130 39v-9M141 45l6-6M118 40l-3-7', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', opacity: '.5' })
      )
    }

    function ActionButton({ label, title, count, onClick, showText }) {
      const [hover, setHover] = React.useState(false)
      return h('button', {
        type: 'button',
        title,
        'aria-label': title,
        onClick,
        onMouseEnter: () => setHover(true),
        onMouseLeave: () => setHover(false),
        onFocus: () => setHover(true),
        onBlur: () => setHover(false),
        style: {
          appearance: 'none',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          flex: 'none',
          gap: '5px',
          height: '28px',
          padding: showText ? '0 7px' : '0 5px',
          border: '0',
          borderRadius: '6px',
          background: hover
            ? 'color-mix(in srgb, var(--dsw-alias-label-primary) 7%, transparent)'
            : 'transparent',
          color: hover ? 'var(--dsw-alias-label-primary)' : 'var(--dsw-alias-label-secondary)',
          font: 'inherit',
          fontSize: '12px',
          lineHeight: '1',
          cursor: 'pointer',
        },
      },
        h(PaperQuoteIcon, { size: 16 }),
        showText ? h('span', null, label) : null,
        count > 0 ? h('span', {
          style: {
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            minWidth: '14px',
            height: '15px',
            padding: '0 4px',
            boxSizing: 'border-box',
            borderRadius: '4px',
            background: 'color-mix(in srgb, var(--dsw-alias-brand-primary) 11%, transparent)',
            color: 'var(--dsw-alias-brand-primary)',
            fontSize: '10px',
            fontWeight: 650,
            lineHeight: '1',
            fontVariantNumeric: 'tabular-nums',
          },
        }, count > 99 ? '99+' : String(count)) : null
      )
    }

    function groupMessagesByTurn(messages) {
      const groups = new Map()
      for (const message of messages) {
        if (!message || !Number.isInteger(message.turn) || !Array.isArray(message.refs)) continue
        const list = groups.get(message.turn)
        if (list === undefined) groups.set(message.turn, [message])
        else list.push(message)
      }
      return groups
    }

    function aggregateRefsForTurn(messages) {
      const byKey = new Map()
      const ordered = []
      for (const message of messages) {
        if (!message || !Array.isArray(message.refs)) continue
        for (const ref of message.refs) {
          let aggregate = byKey.get(ref.key)
          if (aggregate === undefined) {
            aggregate = {
              ...ref,
              tools: [...ref.tools],
              steps: [message.step],
            }
            byKey.set(ref.key, aggregate)
            ordered.push(aggregate)
            continue
          }
          if (aggregate.replyQuote === null && ref.replyQuote !== null) {
            aggregate.replyQuote = ref.replyQuote
            if (ref.line !== null) {
              aggregate.line = ref.line
              aggregate.endLine = ref.endLine
            }
          } else if (aggregate.line === null && ref.line !== null) {
            aggregate.line = ref.line
            aggregate.endLine = ref.endLine
          }
          if (aggregate.label === null && ref.label !== null) aggregate.label = ref.label
          for (const tool of ref.tools) if (!aggregate.tools.includes(tool)) aggregate.tools.push(tool)
          if (!aggregate.steps.includes(message.step)) aggregate.steps.push(message.step)
        }
      }
      for (const aggregate of ordered) aggregate.steps.sort((left, right) => left - right)
      return ordered
    }

    function selectionKeyFromParams(params) {
      if (params && typeof params.messageId === 'string' && params.messageId.length > 0) {
        return `step:${params.messageId}`
      }
      if (params && Number.isInteger(params.turn)) return `turn:${params.turn}`
      return null
    }

    function projectedMessageForStep(projection, data) {
      const messages = projection && Array.isArray(projection.messages) ? projection.messages : []
      if (data === null || typeof data !== 'object') return undefined
      const messageId = data.finalNode && typeof data.finalNode.messageId === 'string'
        ? data.finalNode.messageId
        : null
      if (messageId !== null) {
        const direct = messages.find(message => message.id === messageId)
        if (direct !== undefined) return direct
      }
      for (let index = messages.length - 1; index >= 0; index -= 1) {
        const message = messages[index]
        if (message.turn === data.turn && message.step === data.step) return message
      }
      return undefined
    }

    function latestTurnCitationSummary(projection) {
      const messages = projection && Array.isArray(projection.messages) ? projection.messages : []
      const groups = groupMessagesByTurn(messages)
      const turns = [...groups.keys()]
        .filter(turn => aggregateRefsForTurn(groups.get(turn)).length > 0)
        .sort((left, right) => left - right)
      const turn = turns.length > 0 ? turns[turns.length - 1] : null
      return {
        turn,
        ...(turn === null ? EMPTY_REF_COUNTS : countsForRefs(aggregateRefsForTurn(groups.get(turn)))),
      }
    }

    function sameTurnCitationSummary(left, right) {
      return left !== null && right !== null && left.turn === right.turn && sameRefCounts(left, right)
    }

    function createAssistantCitationRenderer(Original, openReferences, citeT) {
      function AssistantCitationRenderer(props) {
        const data = props.node && props.node.data
        const message = props.useProjection(
          PROJECTION_KEY,
          projection => projectedMessageForStep(projection, data)
        )
        const counts = message && Array.isArray(message.refs)
          ? countsForRefs(message.refs)
          : EMPTY_REF_COUNTS
        const citationCount = counts.citations
        const editCount = counts.edits
        const otherCount = counts.other
        const hasCount = citationCount > 0 || editCount > 0 || otherCount > 0
        const badgeCount = (citationCount > 0 ? 1 : 0)
          + (editCount > 0 ? 1 : 0)
          + (otherCount > 0 ? 1 : 0)
        const wrapperRef = React.useRef(null)
        const [tops, setTops] = React.useState([])
        const slotRenderer = props.renderSlot
        const hasVisible = data !== null && typeof data === 'object'
          && (data.status === 'running'
            || data.status === 'interrupted'
            || (Array.isArray(data.blocks) && data.blocks.some(block => block && block.kind !== 'tool-call')))
        const hasReasoning = Array.isArray(data?.blocks)
          && data.blocks.some(block => block && block.kind === 'reasoning')
        const shouldMeasure = hasCount && hasReasoning && props.groupPart !== 'response'
        const compatRenderSlot = React.useCallback((key, owner, opts) => {
          if (key === 'conversation.chat.reasoning.body') {
            return slotRenderer('referenceLens.reasoning.body', owner, opts)
          }
          if (key === 'conversation.chat.message.images') {
            return slotRenderer('referenceLens.message.images', owner, opts)
          }
          return null
        }, [slotRenderer])

        const measure = React.useCallback(() => {
          if (!shouldMeasure) {
            setTops(previous => (previous.length === 0 ? previous : []))
            return
          }
          const host = wrapperRef.current
          if (host === null) return
          if (host.getClientRects().length === 0) return
          const hostRect = host.getBoundingClientRect()
          const next = []
          for (const row of host.querySelectorAll('[data-variant="think"]')) {
            const rect = row.getBoundingClientRect()
            if (rect.width <= 0 || rect.height <= 0) continue
            next.push(Math.round(rect.top - hostRect.top + Math.max(0, (rect.height - 24) / 2)))
          }
          setTops(previous => (
            previous.length === next.length && previous.every((value, index) => value === next[index])
              ? previous
              : next
          ))
        }, [shouldMeasure])

        // Defer reads until after paint and share one animation frame across
        // every step. A layout effect here used to force one layout per step
        // while a long process was expanding.
        const processExpanded = !props.turnProcess
          || props.turnProcess.foldable === false
          || props.turnProcess.open === true
        const measuredBlocks = shouldMeasure ? data?.blocks : null
        const openForMeasure = shouldMeasure && processExpanded
        React.useEffect(() => {
          if (!shouldMeasure) {
            setTops(previous => (previous.length === 0 ? previous : []))
            return undefined
          }
          if (!openForMeasure) return undefined
          queueMeasurement(measure)
          return () => {
            unqueueMeasurement(measure)
          }
        }, [measure, measuredBlocks, data?.status, openForMeasure, shouldMeasure])
        React.useEffect(() => {
          const host = wrapperRef.current
          if (!shouldMeasure || host === null || typeof ResizeObserver === 'undefined') return undefined
          const observer = new ResizeObserver(() => { queueMeasurement(measure) })
          observer.observe(host)
          return () => {
            observer.disconnect()
            unqueueMeasurement(measure)
          }
        }, [measure, shouldMeasure])

        const showBadges = hasCount && tops.length > 0
        if (!hasVisible) return null
        return h('div', {
          ref: wrapperRef,
          className: 'dsrl-chat-assistant-wrap',
          'data-dsrl-has-count': showBadges ? 'true' : undefined,
          'data-dsrl-badge-count': showBadges ? String(badgeCount) : undefined,
          'data-dsrl-turn': Number.isInteger(data?.turn) ? data.turn : undefined,
          'data-dsrl-step': Number.isInteger(data?.step) ? data.step : undefined,
          'data-dsrl-group-part': typeof props.groupPart === 'string' ? props.groupPart : undefined,
        },
          h(Original, { ...props, renderSlot: compatRenderSlot }),
          showBadges
            ? tops.map((top, index) => h('div', {
                key: `${top}-${index}`,
                className: 'dsrl-thought-badges',
                style: { top: `${top}px` },
              },
                citationCount > 0
                  ? h('button', {
                      type: 'button',
                      className: 'dsrl-thought-badge dsrl-cat-cite',
                      title: citeT('thoughtBadgeTitle', { n: citationCount }),
                      'aria-label': citeT('thoughtBadgeTitle', { n: citationCount }),
                      onClick: event => {
                        event.stopPropagation()
                        openReferences({ messageId: message.id })
                      },
                    },
                      h(PaperQuoteIcon, { size: 14 }),
                      h('span', null, String(citationCount))
                    )
                  : null,
                editCount > 0
                  ? h('button', {
                      type: 'button',
                      className: 'dsrl-thought-badge dsrl-cat-edit',
                      title: citeT('thoughtEditBadgeTitle', { n: editCount }),
                      'aria-label': citeT('thoughtEditBadgeTitle', { n: editCount }),
                      onClick: event => {
                        event.stopPropagation()
                        openReferences({ messageId: message.id })
                      },
                    },
                      h(EditIcon, { size: 14 }),
                      h('span', null, String(editCount))
                    )
                  : null,
                otherCount > 0
                  ? h('button', {
                      type: 'button',
                      className: 'dsrl-thought-badge dsrl-cat-command',
                      title: citeT('thoughtOtherBadgeTitle', { n: otherCount }),
                      'aria-label': citeT('thoughtOtherBadgeTitle', { n: otherCount }),
                      onClick: event => {
                        event.stopPropagation()
                        openReferences({ messageId: message.id })
                      },
                    },
                      h(CommandIcon, { size: 14 }),
                      h('span', null, String(otherCount))
                    )
                  : null
              ))
            : null
        )
      }
      AssistantCitationRenderer.dsrlCitationWrapper = true
      return AssistantCitationRenderer
    }

    function createTurnTotalRenderer(Original, openReferences, citeT) {
      function TurnTotalRenderer(props) {
        const node = props.node
        const turn = node && node.data && Number.isInteger(node.data.turn) ? node.data.turn : null
        const location = node && node.location
        const locationTurn = location && (location.kind === 'turn' || location.kind === 'step')
          ? location.turn
          : undefined
        const selectedCounts = props.useProjection(PROJECTION_KEY, projection => {
          if (turn === null) return EMPTY_REF_COUNTS
          const messages = projection && Array.isArray(projection.messages) ? projection.messages : []
          return countsForRefs(aggregateRefsForTurn(messages.filter(message => message.turn === turn)))
        }, sameRefCounts)
        const counts = selectedCounts ?? EMPTY_REF_COUNTS
        const citationCount = counts.citations
        const editCount = counts.edits
        const otherCount = counts.other
        const badgeCount = (citationCount > 0 ? 1 : 0)
          + (editCount > 0 ? 1 : 0)
          + (otherCount > 0 ? 1 : 0)
        if (locationTurn === undefined || locationTurn.status !== 'closed') return null
        return h('div', {
          className: 'dsrl-chat-turn-wrap',
          'data-dsrl-total': citationCount > 0 ? 'true' : undefined,
          'data-dsrl-edits': editCount > 0 ? 'true' : undefined,
          'data-dsrl-other': otherCount > 0 ? 'true' : undefined,
          'data-dsrl-badge-count': badgeCount > 0 ? String(badgeCount) : undefined,
        },
          h(Original, props),
          badgeCount > 0
            ? h('div', { className: 'dsrl-turn-badges' },
                citationCount > 0
                  ? h('button', {
                      type: 'button',
                      className: 'dsrl-turn-total dsrl-cat-cite',
                      title: citeT('turnTotalTitle', { n: citationCount }),
                      'aria-label': citeT('turnTotalTitle', { n: citationCount }),
                      onClick: event => {
                        event.stopPropagation()
                        openReferences({ turn })
                      },
                    },
                      h(PaperQuoteIcon, { size: 14 }),
                      h('span', null, citeT('openLabel')),
                      h('span', null, String(citationCount))
                    )
                  : null,
                editCount > 0
                  ? h('button', {
                      type: 'button',
                      className: 'dsrl-turn-total dsrl-cat-edit',
                      title: citeT('turnEditTotalTitle', { n: editCount }),
                      'aria-label': citeT('turnEditTotalTitle', { n: editCount }),
                      onClick: event => {
                        event.stopPropagation()
                        openReferences({ turn })
                      },
                    },
                      h(EditIcon, { size: 14 }),
                      h('span', null, citeT('editLabel')),
                      h('span', null, String(editCount))
                    )
                  : null,
                otherCount > 0
                  ? h('button', {
                      type: 'button',
                      className: 'dsrl-turn-total dsrl-cat-command',
                      title: citeT('turnOtherTotalTitle', { n: otherCount }),
                      'aria-label': citeT('turnOtherTotalTitle', { n: otherCount }),
                      onClick: event => {
                        event.stopPropagation()
                        openReferences({ turn })
                      },
                    },
                      h(CommandIcon, { size: 14 }),
                      h('span', null, citeT('otherLabel')),
                      h('span', null, String(otherCount))
                    )
                  : null
              )
            : null
        )
      }
      TurnTotalRenderer.dsrlCitationWrapper = true
      return TurnTotalRenderer
    }

    function installChatCitationRenderers(ctx, openReferences, t) {
      return ctx.slots.inject('conversation.chat.node', () => {
        let installed = false
        let disposed = false
        const disposers = []
        const listeners = []

        const stopListening = () => {
          for (const off of listeners.splice(0)) {
            try { off() } catch {}
          }
        }
        const cleanup = () => {
          disposed = true
          stopListening()
          for (const dispose of disposers.splice(0).reverse()) {
            try { dispose() } catch {}
          }
        }

        const install = () => {
          if (disposed || installed) return
          const nodeEntries = ctx.slots.entriesOfSlot('conversation.chat.node')
          const assistant = nodeEntries.find(entry => entry.options.key === 'assistant-step')
          const turnProcess = nodeEntries.find(entry => entry.options.key === 'turn-process')
          if (assistant === undefined || turnProcess === undefined) return
          if (assistant.component && assistant.component.dsrlCitationWrapper === true) {
            installed = true
            stopListening()
            return
          }
          const body = ctx.slots.entriesOfSlot('conversation.chat.reasoning.body')[0]
          const images = ctx.slots.entriesOfSlot('conversation.chat.message.images')[0]
          if (body === undefined || images === undefined) return

          try {
            const assistantRenderer = createAssistantCitationRenderer(assistant.component, openReferences, t)
            const turnRenderer = createTurnTotalRenderer(turnProcess.component, openReferences, t)
            const assistantLocale = assistant.locale || 'chat'
            const turnLocale = turnProcess.locale || 'chat'
            const assistantOptions = {
              name: 'conversation.chat.node',
              key: 'assistant-step',
              priority: (assistant.options.priority ?? 0) - 1,
              locale: assistantLocale,
              children: {
                'referenceLens.reasoning.body': { kind: 'single', scope: 'session' },
                'referenceLens.message.images': { kind: 'single', scope: 'session' },
              },
            }
            if (typeof assistant.inject === 'function') assistantOptions.inject = assistant.inject
            disposers.push(ctx.slots.register(assistantOptions, assistantRenderer))

            const childOptions = (name, entry) => {
              const options = { name }
              if (entry.locale !== undefined) options.locale = entry.locale
              if (typeof entry.inject === 'function') options.inject = entry.inject
              if (entry.options.priority !== undefined) options.priority = entry.options.priority
              return options
            }
            disposers.push(ctx.slots.register(childOptions('referenceLens.reasoning.body', body), body.component))
            disposers.push(ctx.slots.register(childOptions('referenceLens.message.images', images), images.component))
            disposers.push(ctx.slots.register({
              name: 'conversation.chat.node',
              key: 'turn-process',
              priority: (turnProcess.options.priority ?? 0) - 1,
              locale: turnLocale,
            }, turnRenderer))

            installed = true
            stopListening()
          } catch (error) {
            console.error('[reference-lens] could not install the thought citation badges', error)
            cleanup()
          }
        }

        listeners.push(ctx.slots.subscribe('conversation.chat.node', install))
        listeners.push(ctx.slots.subscribe('conversation.chat.reasoning.body', install))
        listeners.push(ctx.slots.subscribe('conversation.chat.message.images', install))
        install()
        return cleanup
      })
    }

    function MessageReferenceAction({ messageId, useProjection, openReferences, t }) {
      const summary = useProjection(PROJECTION_KEY, projection => {
        const messages = projection && Array.isArray(projection.messages) ? projection.messages : []
        const message = messages.find(candidate => candidate.id === messageId)
        if (message === undefined) return { turn: null, ...EMPTY_REF_COUNTS }
        return {
          turn: message.turn,
          ...countsForRefs(aggregateRefsForTurn(messages.filter(candidate => candidate.turn === message.turn))),
        }
      }, sameTurnCitationSummary)
      if (summary.citations === 0) return null
      return h(ActionButton, {
        title: t('openMessage', { n: summary.citations }),
        count: summary.citations,
        onClick: () => openReferences({ turn: summary.turn }),
      })
    }

    function HeaderReferenceButton({ useProjection, openReferences, t }) {
      const summary = useProjection(PROJECTION_KEY, latestTurnCitationSummary, sameTurnCitationSummary)
      const latestTurn = summary.turn
      const title = latestTurn !== null
        ? [
            t('openHeader'),
            t('citationCount', { n: summary.citations }),
            summary.edits > 0 ? t('editCount', { n: summary.edits }) : null,
            summary.other > 0 ? t('otherCount', { n: summary.other }) : null,
          ].filter(Boolean).join(' · ')
        : t('openHeader')
      return h(React.Fragment, null,
        h('style', null, CHAT_CSS),
        h(ActionButton, {
          title,
          label: t('openLabel'),
          count: summary.citations,
          showText: true,
          onClick: () => openReferences(latestTurn === null ? undefined : { turn: latestTurn }),
        })
      )
    }

    function PanelTitleBar({ t, total, canCollapse, onCollapseAll }) {
      const [open, setOpen] = React.useState(false)
      return h(React.Fragment, null,
        h('header', { className: 'dsrl-titlebar' },
          h('span', { className: 'dsrl-titlebar-icon' }, h(PaperQuoteIcon, { size: 14 })),
          h('h1', { className: 'dsrl-title' }, t('title')),
          total === null ? null : h('span', { className: 'dsrl-title-total' }, String(total)),
          h('div', { className: 'dsrl-titlebar-actions' },
            canCollapse
              ? h('button', {
                  type: 'button',
                  className: 'dsrl-iconbtn',
                  title: t('collapseAll'),
                  'aria-label': t('collapseAll'),
                  onClick: onCollapseAll,
                }, h(CollapseAllIcon, { size: 14 }))
              : null,
            h('button', {
              type: 'button',
              className: 'dsrl-iconbtn',
              'aria-expanded': open,
              'aria-label': t('about'),
              title: t('about'),
              onClick: () => setOpen(value => !value),
            }, h(InfoIcon, { size: 14 }))
          )
        ),
        open ? h('p', { className: 'dsrl-description' }, t('intro')) : null
      )
    }

    function EmptyState({ title, hint, extra, action }) {
      return h('div', { className: 'dsrl-empty' },
        h(EmptyArt),
        h('h2', { className: 'dsrl-empty-title' }, title),
        h('p', { className: 'dsrl-empty-hint' }, hint),
        extra ? h('p', { className: 'dsrl-empty-extra' }, extra) : null,
        action || null
      )
    }

    function stateMessage(t, code) {
      if (code === 'workspace-file/not-text') return t('notText')
      if (code === 'workspace-file/too-large') return t('tooLarge')
      if (code === 'workspace-file/outside-workspace') return t('outsideWorkspace')
      return t('missingFile')
    }

    function sourceRange(t, ref, page) {
      if (page.lines <= 0) return ''
      if (page.offset === 1 && ref.line === null) return t('startOfFile')
      if (page.lines === 1) return t('lineSingle', { line: page.offset })
      return t('lineRange', { start: page.offset, end: page.offset + page.lines - 1 })
    }

    function sourceRangeFor(ref) {
      if (ref.line !== null) {
        const start = Math.max(1, ref.line - 4)
        const last = ref.endLine !== null ? ref.endLine : ref.line
        const targetEnd = Math.max(last + 40, start + 54)
        return { offset: start, limit: Math.min(180, Math.max(60, targetEnd - start + 1)) }
      }
      return { offset: 1, limit: formatOfRef(ref) === 'markdown' ? 140 : 80 }
    }

    function SourceBody({ source, ref, t, onRetry }) {
      if (source.status === 'loading' || source.status === 'idle') {
        return h('div', { className: 'dsrl-state', role: 'status', 'aria-live': 'polite' },
          h('span', { className: 'dsrl-spinner', 'aria-hidden': true }),
          h('span', null, t('loadingSource'))
        )
      }
      if (source.status === 'error') {
        return h('div', { className: 'dsrl-state', role: 'alert' },
          h('span', { className: 'dsrl-state-title' }, t('loadFailed')),
          h('span', { className: 'dsrl-state-detail' }, stateMessage(t, source.code)),
          source.code ? h('code', { className: 'dsrl-error-code' }, source.code) : null,
          h('button', { type: 'button', className: 'dsrl-retry', onClick: onRetry }, t('retry'))
        )
      }
      if (source.status === 'directory') {
        const entries = Array.isArray(source.listing.entries) ? source.listing.entries : []
        const shown = entries.slice(0, 120)
        const rest = entries.length - shown.length
        if (entries.length === 0) {
          return h('div', { className: 'dsrl-state' }, h('span', null, t('emptyDirectory')))
        }
        return h(React.Fragment, null,
          h('ul', { className: 'dsrl-dir-list' },
            shown.map((entry, index) => h('li', { className: 'dsrl-dir-row', key: `${entry.name}-${index}` },
              entry.type === 'directory' ? h(FolderIcon, { size: 14 }) : h(FileIcon, { size: 14 }),
              h('span', { className: 'dsrl-dir-name' }, entry.type === 'directory' ? `${entry.name}/` : entry.name),
              h('span', { className: 'dsrl-dir-type' }, entry.type === 'directory' ? t('directory') : '')
            ))
          ),
          h('p', { className: 'dsrl-note' }, t('directoryHint')),
          source.listing.truncated || rest > 0
            ? h('p', { className: 'dsrl-note' }, rest > 0 ? t('moreEntries', { n: rest }) : t('listTruncated'))
            : null
        )
      }
      if (source.status === 'ok') {
        const page = source.page
        const lines = page.lines > 0 && page.text.length > 0 ? page.text.split('\n') : []
        if (lines.length === 0) {
          return h('div', { className: 'dsrl-state' },
            h('span', null, ref.line !== null ? t('noContentHere') : t('emptyFile'))
          )
        }
        const rows = lines.map((line, index) => {
          const number = page.offset + index
          const cited = ref.line !== null && number >= ref.line && number <= (ref.endLine ?? ref.line)
          const heading = /^\s{0,3}#{1,6}\s/.test(line)
          return h('div', {
            className: 'dsrl-line',
            key: number,
            'data-cited': cited ? 'true' : undefined,
            'data-heading': heading ? 'true' : undefined,
          },
            h('span', { className: 'dsrl-lineno', 'aria-hidden': true }, String(number)),
            h('span', { className: 'dsrl-linetext' }, line.length > 0 ? line : ' ')
          )
        })
        return h(React.Fragment, null,
          h('div', { className: 'dsrl-code' }, rows),
          h('p', { className: 'dsrl-note' }, t('snapshotNote')),
          isEditedReference(ref)
            ? h('p', { className: 'dsrl-note dsrl-note-edit' }, t('editedVersionNote'))
            : null
        )
      }
      return null
    }

    function ReferenceCard({ ref, expanded, onToggle, t, sessionId, readFile, listDirectory, steps, category, workspaceBase, workspaceHostId }) {
      const sourceId = React.useId()
      const [source, setSource] = React.useState({ status: 'idle' })
      const [attempt, setAttempt] = React.useState(0)
      const [copyState, setCopyState] = React.useState('idle')
      const readFileRef = React.useRef(readFile)
      const listDirectoryRef = React.useRef(listDirectory)
      readFileRef.current = readFile
      listDirectoryRef.current = listDirectory

      React.useEffect(() => {
        if (!expanded) return undefined
        const controller = new AbortController()
        const range = sourceRangeFor(ref)
        const location = workspaceLocationFor(ref, workspaceBase, workspaceHostId)
        setSource({ status: 'loading' })
        const load = async () => {
          try {
            const result = await readFileRef.current(location, range, controller.signal)
            if (controller.signal.aborted) return
            if (result && result.ok === true) {
              setSource({ status: 'ok', page: result.value })
              return
            }
            const error = result && result.ok === false ? result.error : result
            if (error && error.code === 'workspace-file/not-regular-file'
              && error.details && error.details.kind === 'directory') {
              const listing = await listDirectoryRef.current(location, controller.signal)
              if (controller.signal.aborted) return
              if (listing && listing.ok === true) {
                setSource({ status: 'directory', listing: listing.value })
              } else {
                setSource({
                  status: 'error',
                  code: listing && listing.ok === false ? listing.error?.code : error.code,
                })
              }
              return
            }
            setSource({ status: 'error', code: error && error.code ? error.code : 'workspace-file/unknown' })
          } catch (error) {
            if (controller.signal.aborted) return
            setSource({ status: 'error', code: 'workspace-file/unknown' })
          }
        }
        void load()
        return () => controller.abort()
      }, [expanded, attempt, ref.key, ref.path, ref.line, ref.endLine, sessionId, workspaceBase, workspaceHostId])

      const copyPath = () => {
        const clipboard = typeof navigator !== 'undefined' ? navigator.clipboard : undefined
        if (!clipboard || typeof clipboard.writeText !== 'function') {
          setCopyState('failed')
          return
        }
        try {
          const writing = clipboard.writeText(ref.displayPath)
          if (writing && typeof writing.then === 'function') {
            writing.then(() => setCopyState('copied'), () => setCopyState('failed'))
          } else {
            setCopyState('copied')
          }
        } catch {
          setCopyState('failed')
        }
      }

      // The excerpt opens a few lines above the citation, so a reader who
      // scrolled away can come back to the marked lines in one step.
      const sourceWrapRef = React.useRef(null)
      const jumpToCited = () => {
        const wrap = sourceWrapRef.current
        if (wrap === null) return
        const target = wrap.querySelector('.dsrl-line[data-cited="true"]')
        if (target === null || typeof target.scrollIntoView !== 'function') return
        const calm = typeof window !== 'undefined' && typeof window.matchMedia === 'function'
          && window.matchMedia('(prefers-reduced-motion: reduce)').matches
        target.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' })
      }

      const meta = source.status === 'ok' ? sourceRange(t, ref, source.page) : ''
      const format = formatOfRef(ref)
      const icon = format === 'code'
        ? h(CodeIcon, { size: 16 })
        : ['markdown', 'word', 'text', 'spreadsheet', 'slides', 'pdf'].includes(format)
          ? h(DocIcon, { size: 16 })
          : h(FileIcon, { size: 16 })
      const categoryLabel = category === 'edit'
        ? t('editLabel')
        : category === 'command'
          ? t('otherLabel')
          : t('openLabel')
      const toolText = ref.tools.length > 0 ? t('readWith', { tools: ref.tools.join(' · ') }) : null
      const stepsText = Array.isArray(steps) && steps.length > 0
        ? t('appearedInSteps', { steps: steps.join(', ') })
        : null
      return h('li', {
        className: 'dsrl-card',
        'data-open': expanded ? 'true' : 'false',
        'data-category': category,
      },
        h('button', {
          type: 'button',
          className: 'dsrl-ref',
          'data-format': format,
          'aria-expanded': expanded,
          'aria-controls': sourceId,
          onClick: onToggle,
        },
          h(ChevronDownIcon, { className: 'dsrl-chevron', size: 14 }),
          h('span', { className: 'dsrl-filechip', 'aria-hidden': true }, icon),
          h('span', { className: 'dsrl-name', title: ref.label || ref.name }, ref.name),
          h('span', { className: 'dsrl-tags' },
            h('span', { className: 'dsrl-badge dsrl-cat-badge' }, categoryLabel),
            h('span', { className: 'dsrl-badge', 'data-format': format }, formatLabel(t, format))
          )
        ),
        ref.displayPath !== ref.name
          ? h('div', { className: 'dsrl-path', title: ref.displayPath }, ref.displayPath)
          : null,
        ref.replyQuote !== null
          ? h('blockquote', { className: 'dsrl-quote' }, ref.replyQuote)
          : null,
        toolText !== null || stepsText !== null
          ? h('div', { className: 'dsrl-meta' },
              toolText !== null ? h('span', { className: 'dsrl-meta-tools' }, toolText) : null,
              stepsText !== null ? h('span', { className: 'dsrl-meta-steps' }, stepsText) : null
            )
          : null,
        expanded ? h('div', { className: 'dsrl-source', id: sourceId, role: 'region', 'aria-label': t('source'), ref: sourceWrapRef },
          h('div', { className: 'dsrl-source-bar' },
            h('div', { className: 'dsrl-source-heading' },
              h('span', { className: 'dsrl-source-title', title: ref.displayPath },
                meta || t('source'),
                source.status === 'ok' && !source.page.eof ? h('em', null, t('excerpt')) : null
              )
            ),
            h('div', { className: 'dsrl-source-actions' },
              source.status === 'ok' && ref.line !== null
                ? h('button', { type: 'button', className: 'dsrl-copy', onClick: jumpToCited }, t('jumpToCited'))
                : null,
              h('button', { type: 'button', className: 'dsrl-copy', onClick: copyPath },
                h(CopyIcon, { size: 12 }),
                copyState === 'copied' ? t('copied') : copyState === 'failed' ? t('copyFailed') : t('copyPath')
              )
            )
          ),
          h(SourceBody, { source, ref, t, onRetry: () => setAttempt(value => value + 1) })
        ) : null
      )
    }

    function MessageReferences({ message, t, sessionId, readFile, listDirectory, expandedKey, setExpandedKey, workspaceBase, workspaceHostId, filter }) {
      const refs = Array.isArray(message.refs) ? message.refs : []
      const citedRefs = refs.filter(isCitedReference)
      const replyRefs = citedRefs.filter(ref => ref.replyQuote !== null)
      const readRefs = citedRefs.filter(ref => ref.replyQuote === null)
      const editRefs = refs.filter(isEditedReference)
      const otherRefs = refs.filter(ref => !isCitedReference(ref) && !isEditedReference(ref))
      const [showReply, setShowReply] = React.useState(true)
      const [showRead, setShowRead] = React.useState(
        message.aggregate === true
          || (replyRefs.length === 0 && readRefs.length > 0 && editRefs.length === 0 && otherRefs.length === 0)
      )
      const [showEdits, setShowEdits] = React.useState(true)
      const [showOther, setShowOther] = React.useState(
        message.aggregate === true || (citedRefs.length === 0 && editRefs.length === 0 && otherRefs.length > 0)
      )
      // The kind filter lives in the toolbar, so the body only has to honour it.
      const visible = section => filter === 'all'
        || (filter === 'citation' && (section === 'reply' || section === 'read'))
        || (filter === 'edit' && section === 'edit')
        || (filter === 'command' && section === 'other')
      const sectionKey = (section, ref) => `${section}:${ref.key}`
      const firstKey = replyRefs.length > 0
        ? sectionKey('reply', replyRefs[0])
        : readRefs.length > 0
          ? sectionKey('read', readRefs[0])
          : editRefs.length > 0
            ? sectionKey('edit', editRefs[0])
            : otherRefs.length > 0
              ? sectionKey('other', otherRefs[0])
              : null
      const activeKey = expandedKey === undefined ? firstKey : expandedKey
      const toggle = key => setExpandedKey(activeKey === key ? null : key)
      const cardFor = section => ref => {
        const key = sectionKey(section, ref)
        return h(ReferenceCard, {
          key,
          ref,
          expanded: activeKey === key,
          onToggle: () => toggle(key),
          t,
          sessionId,
          readFile,
          listDirectory,
          steps: message.aggregate === true ? ref.steps : null,
          category: section === 'edit' ? 'edit' : section === 'other' ? 'command' : 'citation',
          workspaceBase,
          workspaceHostId,
        })
      }
      const sectionToggle = (section, list, open, setOpen, label, listClass, category, icon) => visible(section) && list.length > 0
        ? h('div', { className: `dsrl-more dsrl-cat-${category}` },
            h('button', {
              type: 'button',
              className: 'dsrl-more-toggle',
              'aria-expanded': open,
              title: label,
              onClick: () => setOpen(value => !value),
            },
              h('span', { className: 'dsrl-cat-chip', 'aria-hidden': true }, icon),
              h('span', { className: 'dsrl-more-label' }, label),
              h('span', { className: 'dsrl-more-count' }, String(list.length)),
              h(ChevronDownIcon, { className: 'dsrl-more-chevron', size: 13 })
            ),
            open ? h('ul', { className: `dsrl-list ${listClass || ''}`.trim() }, list.map(cardFor(section))) : null
          )
        : null

      return h(React.Fragment, null,
        message.preview ? h('p', { className: 'dsrl-message-preview' }, message.preview) : null,
        sectionToggle('reply', replyRefs, showReply, setShowReply, t('replySection'), '', 'cite', h(PaperQuoteIcon, { size: 12 })),
        sectionToggle('read', readRefs, showRead, setShowRead, t('alsoRead', { n: readRefs.length }), 'dsrl-list-read', 'cite', h(PaperQuoteIcon, { size: 12 })),
        sectionToggle('edit', editRefs, showEdits, setShowEdits, t('editRecords', { n: editRefs.length }), 'dsrl-list-edit', 'edit', h(EditIcon, { size: 12 })),
        sectionToggle('other', otherRefs, showOther, setShowOther, t('otherRecords', { n: otherRefs.length }), 'dsrl-list-other', 'command', h(CommandIcon, { size: 12 })),
        refs.length === 0
          ? h(EmptyState, { title: t('emptyMessageTitle'), hint: t('emptyMessageHint') })
          : null
      )
    }

    function ReferencePanel({ useProjection, useTabInfo, sessionId, t, readFile, listDirectory, loadThrough }) {
      const projection = useProjection(PROJECTION_KEY)
      const turnOutline = useProjection('turnOutline')
      const workingDirectory = useProjection('workingDirectory')
      const workingDirectoryHost = useProjection('workingDirectoryHost')
      const info = useTabInfo()
      const params = info.tab.navigation.params
      const paramMessageId = params && typeof params.messageId === 'string' ? params.messageId : null
      const paramTurn = params && Number.isInteger(params.turn) ? params.turn : null
      const navigationRevision = info.tab.navigation.revision
      const [pickedKey, setPickedKey] = React.useState(() => selectionKeyFromParams(params))
      const [expandedKey, setExpandedKey] = React.useState(undefined)
      const [slow, setSlow] = React.useState(false)
      const [pickerOpen, setPickerOpen] = React.useState(false)
      const [expandedPickerTurns, setExpandedPickerTurns] = React.useState(() => new Set())
      const [filter, setFilter] = React.useState('all')
      const workspaceHost = workingDirectoryHost && typeof workingDirectoryHost === 'object'
        ? workingDirectoryHost
        : null
      const workspaceBase = workspaceHost !== null && typeof workspaceHost.cwd === 'string' && workspaceHost.cwd.length > 0
        ? workspaceHost.cwd
        : typeof workingDirectory === 'string' && workingDirectory.length > 0
          ? workingDirectory
          : (projection && typeof projection.cwd === 'string' ? projection.cwd : '')
      const workspaceHostId = workspaceHost !== null
        && typeof workspaceHost.id === 'string'
        && workspaceHost.id.length > 0
        ? workspaceHost.id
        : undefined
      const pickerId = React.useId()
      const pickerRef = React.useRef(null)
      const pickerMenuRef = React.useRef(null)
      const pickerTriggerRef = React.useRef(null)
      const revealTokenRef = React.useRef(0)
      const autoExpandedTurnRef = React.useRef(null)

      React.useEffect(() => {
        revealTokenRef.current += 1
        setPickedKey(selectionKeyFromParams(params))
        setExpandedKey(undefined)
        setPickerOpen(false)
        setExpandedPickerTurns(new Set())
        autoExpandedTurnRef.current = null
      }, [sessionId, paramMessageId, paramTurn, navigationRevision])

      React.useEffect(() => () => {
        revealTokenRef.current += 1
      }, [])

      React.useEffect(() => {
        if (projection !== undefined) {
          setSlow(false)
          return undefined
        }
        const timer = setTimeout(() => setSlow(true), 3200)
        return () => clearTimeout(timer)
      }, [projection])

      React.useEffect(() => {
        if (!pickerOpen) return undefined
        const onPointerDown = event => {
          if (pickerRef.current !== null && !pickerRef.current.contains(event.target)) {
            setPickerOpen(false)
          }
        }
        const onKeyDown = event => {
          if (event.key === 'Escape') {
            setPickerOpen(false)
            if (pickerTriggerRef.current !== null) pickerTriggerRef.current.focus()
          }
        }
        document.addEventListener('pointerdown', onPointerDown, true)
        document.addEventListener('keydown', onKeyDown)
        return () => {
          document.removeEventListener('pointerdown', onPointerDown, true)
          document.removeEventListener('keydown', onKeyDown)
        }
      }, [pickerOpen])

      // Opening the menu puts the keyboard on the current choice, so the
      // arrow keys can move from there without a mouse.
      React.useEffect(() => {
        if (!pickerOpen) return
        const menu = pickerMenuRef.current
        if (menu === null) return
        const current = menu.querySelector('.dsrl-picker-option[aria-current="true"]')
        const fallback = menu.querySelector('.dsrl-picker-option')
        const target = current !== null && current.offsetParent !== null ? current : fallback
        if (target !== null && target.offsetParent !== null) target.focus({ preventScroll: true })
      }, [pickerOpen])

      const onMenuKeyDown = event => {
        if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
        const menu = pickerMenuRef.current
        if (menu === null) return
        const items = Array.from(menu.querySelectorAll('button')).filter(node => node.offsetParent !== null)
        if (items.length === 0) return
        const index = items.indexOf(document.activeElement)
        const next = event.key === 'ArrowDown'
          ? items[(index + 1) % items.length]
          : items[(index - 1 + items.length) % items.length]
        event.preventDefault()
        next.focus()
      }

      const allMessages = projection && Array.isArray(projection.messages) ? projection.messages : []
      const groups = groupMessagesByTurn(allMessages)
      const turnsWithRefs = [...groups.keys()]
        .filter(turn => aggregateRefsForTurn(groups.get(turn)).length > 0)
        .sort((left, right) => left - right)
      const latestTurn = turnsWithRefs.length > 0 ? turnsWithRefs[turnsWithRefs.length - 1] : null
      const selectedKey = pickedKey ?? (latestTurn !== null ? `turn:${latestTurn}` : null)

      let selectedView = null
      if (selectedKey !== null) {
        if (selectedKey.startsWith('turn:')) {
          const turn = Number(selectedKey.slice(5))
          const turnMessages = groups.get(turn)
          if (Number.isInteger(turn) && turnMessages !== undefined) {
            const refs = aggregateRefsForTurn(turnMessages)
            if (refs.length > 0) {
              let preview = ''
              for (let index = turnMessages.length - 1; index >= 0; index -= 1) {
                if (turnMessages[index].preview) {
                  preview = turnMessages[index].preview
                  break
                }
              }
              selectedView = {
                id: selectedKey,
                aggregate: true,
                turn,
                step: 0,
                preview,
                refs,
                stepCount: turnMessages.filter(message => message.refs.length > 0).length,
              }
            }
          }
        } else if (selectedKey.startsWith('step:')) {
          const messageId = selectedKey.slice(5)
          const message = allMessages.find(candidate => candidate.id === messageId)
          if (message !== undefined) selectedView = { ...message, aggregate: false }
        }
      }

      // Kind totals for the toolbar segments, the title count and the status bar.
      const viewRefs = selectedView === null ? [] : selectedView.refs
      const citedCount = viewRefs.filter(isCitedReference).length
      const editCount = viewRefs.filter(isEditedReference).length
      const commandCount = viewRefs.filter(ref => !isCitedReference(ref) && !isEditedReference(ref)).length
      const segments = [
        { id: 'all', label: t('filterAll'), count: viewRefs.length, cat: null },
        { id: 'citation', label: t('filterCite'), count: citedCount, cat: 'cite' },
        { id: 'edit', label: t('filterEdit'), count: editCount, cat: 'edit' },
        { id: 'command', label: t('filterCommand'), count: commandCount, cat: 'command' },
      ].filter(entry => entry.id === 'all' || entry.count > 0)

      // A different selection starts from the whole view again.
      React.useEffect(() => {
        setFilter('all')
      }, [selectedKey])

      let content
      if (projection === undefined) {
        content = h('div', { className: 'dsrl-state', role: 'status', 'aria-live': 'polite' },
          h('span', { className: 'dsrl-spinner', 'aria-hidden': true }),
          h('span', null, t('loadingProjection')),
          slow ? h('span', { className: 'dsrl-state-detail' }, t('slowProjectionHint')) : null
        )
      } else if (turnsWithRefs.length === 0) {
        content = h(EmptyState, { title: t('noMessagesTitle'), hint: t('noMessagesHint') })
      } else if (selectedView === null) {
        content = h(EmptyState, {
          title: t('noMatchTitle'),
          hint: t('noMatchHint'),
          action: h('button', {
            type: 'button',
            className: 'dsrl-linkbtn',
            onClick: () => {
              revealTokenRef.current += 1
              setExpandedKey(undefined)
              setPickedKey(null)
            },
          }, t('backToLatest')),
        })
      } else {
        const choose = key => {
          setPickedKey(key)
          setExpandedKey(undefined)
          setPickerOpen(false)
          if (pickerTriggerRef.current !== null) pickerTriggerRef.current.focus({ preventScroll: true })
          revealTokenRef.current += 1
          const token = revealTokenRef.current
          const isTurnKey = key.startsWith('turn:')
          const message = isTurnKey ? null : allMessages.find(candidate => `step:${candidate.id}` === key)
          const turn = isTurnKey ? Number(key.slice(5)) : (message === null ? undefined : message.turn)
          const step = message === null ? null : message.step
          const seq = seqForTurn(turnOutline, turn)
          void revealChatSelection({
            turn,
            step,
            seq,
            loadThrough,
            isCurrent: () => revealTokenRef.current === token,
          }).catch(error => {
            console.error('[reference-lens] could not reveal the selected chat location', error)
          })
        }
        const pickerGroups = turnsWithRefs.slice().reverse().map(turn => {
          const turnMessages = (groups.get(turn) || [])
            .filter(message => Array.isArray(message.refs) && message.refs.length > 0)
            .sort((left, right) => left.step - right.step)
          return {
            turn,
            counts: countsForRefs(aggregateRefsForTurn(turnMessages)),
            stepCount: turnMessages.length,
            steps: turnMessages.slice().reverse(),
          }
        })
        const selectedLabel = selectedView.aggregate === true
          ? t('turnAllTitle', { turn: selectedView.turn })
          : t('replyMeta', { turn: selectedView.turn, step: selectedView.step })
        const selectedCountNodes = refCountNodes(t, countsForRefs(selectedView.refs))
        const selectedSub = selectedView.aggregate === true
          ? [
              ...selectedCountNodes,
              h('span', { key: 'selected-step-sep', className: 'dsrl-count-sep' }, ' · '),
              h('span', { key: 'selected-step-count' }, t('stepCount', { n: selectedView.stepCount })),
            ]
          : selectedCountNodes
        const openPicker = () => {
          if (!pickerOpen) {
            // Opening the menu is browsing, not choosing. It must not start a
            // reveal (and it cancels a delayed reveal from an earlier choice).
            revealTokenRef.current += 1
            const turn = selectedView.turn
            if (Number.isInteger(turn) && autoExpandedTurnRef.current !== turn) {
              autoExpandedTurnRef.current = turn
              setExpandedPickerTurns(previous => {
                if (previous.has(turn)) return previous
                const next = new Set(previous)
                next.add(turn)
                return next
              })
            }
          }
          setPickerOpen(open => !open)
        }
        const togglePickerTurn = turn => {
          setExpandedPickerTurns(previous => {
            const next = new Set(previous)
            if (next.has(turn)) next.delete(turn)
            else next.add(turn)
            return next
          })
        }
        content = h(React.Fragment, null,
          h('nav', { className: 'dsrl-nav', 'aria-label': t('historyLabel') },
            h('div', { className: 'dsrl-nav-row' },
              h('div', { className: 'dsrl-picker', ref: pickerRef },
              h('button', {
                id: pickerId,
                ref: pickerTriggerRef,
                type: 'button',
                className: 'dsrl-picker-trigger',
                'aria-expanded': pickerOpen,
                'aria-controls': `${pickerId}-menu`,
                'aria-label': t('historyAria'),
                onClick: openPicker,
              },
                h('span', { className: 'dsrl-picker-value' }, selectedLabel),
                h('span', { className: 'dsrl-picker-sub' }, selectedSub),
                h(ChevronDownIcon, { className: 'dsrl-picker-chevron', size: 14 })
              ),
              pickerOpen
                ? h('div', {
                    id: `${pickerId}-menu`,
                    className: 'dsrl-picker-menu',
                    role: 'group',
                    'aria-label': t('historyLabel'),
                    ref: pickerMenuRef,
                    onKeyDown: onMenuKeyDown,
                  },
                  pickerGroups.map(group => {
                    const expanded = expandedPickerTurns.has(group.turn)
                    const groupId = `${pickerId}-group-${group.turn}`
                    return h('div', {
                      key: group.turn,
                      className: 'dsrl-picker-group',
                      role: 'group',
                      'aria-label': t('turnGroup', { turn: group.turn }),
                    },
                      h('button', {
                        type: 'button',
                        className: 'dsrl-picker-group-toggle',
                        'aria-expanded': expanded,
                        'aria-controls': groupId,
                        onClick: () => togglePickerTurn(group.turn),
                      },
                        h('span', { className: 'dsrl-picker-group-label' }, t('turnGroup', { turn: group.turn })),
                        h('span', { className: 'dsrl-picker-group-count' }, t('stepCount', { n: group.stepCount })),
                        h(ChevronDownIcon, { className: 'dsrl-picker-group-chevron', size: 12 })
                      ),
                      h('div', { id: groupId, className: 'dsrl-picker-group-body', hidden: !expanded },
                        h('button', {
                          type: 'button',
                          'aria-current': selectedKey === `turn:${group.turn}` ? 'true' : undefined,
                          className: 'dsrl-picker-option',
                          onClick: () => choose(`turn:${group.turn}`),
                        },
                          h('span', { className: 'dsrl-picker-option-row' },
                            h('span', { className: 'dsrl-picker-option-title' }, t('turnAllOption')),
                            h('span', { className: 'dsrl-picker-option-count' }, refCountNodes(t, group.counts))
                          ),
                          h('span', { className: 'dsrl-picker-option-preview' }, t('stepCount', { n: group.stepCount }))
                        ),
                        group.steps.map(message => {
                          const preview = message.preview || refsSummaryPreview(t, message.refs)
                          return h('button', {
                            key: `step:${message.id}`,
                            type: 'button',
                            'aria-current': selectedKey === `step:${message.id}` ? 'true' : undefined,
                            className: 'dsrl-picker-option',
                            onClick: () => choose(`step:${message.id}`),
                          },
                            h('span', { className: 'dsrl-picker-option-row' },
                              h('span', { className: 'dsrl-picker-option-title' }, t('stepOnly', { step: message.step })),
                              h('span', { className: 'dsrl-picker-option-count' }, refCountNodes(t, countsForRefs(message.refs)))
                            ),
                            preview
                              ? h('span', { className: 'dsrl-picker-option-preview', title: preview }, preview)
                              : null
                          )
                        })
                      )
                    )
                  })
                )
                : null
              )
            ),
            segments.length > 2
              ? h('div', { className: 'dsrl-filters', role: 'group', 'aria-label': t('filterLabel') },
                  segments.map(entry => h('button', {
                    key: entry.id,
                    type: 'button',
                    className: `dsrl-filter${entry.cat === null ? '' : ` dsrl-cat-${entry.cat}`}`,
                    'aria-pressed': filter === entry.id,
                    onClick: () => setFilter(entry.id),
                  },
                    entry.cat === null ? null : h('span', { className: 'dsrl-filter-dot', 'aria-hidden': true }),
                    h('span', null, entry.label),
                    h('span', { className: 'dsrl-filter-count' }, String(entry.count))
                  ))
                )
              : null
          ),
          h('section', { className: 'dsrl-message' },
            h(MessageReferences, {
              key: selectedKey,
              message: selectedView,
              t,
              sessionId,
              readFile,
              listDirectory,
              expandedKey,
              setExpandedKey,
              workspaceBase,
              workspaceHostId,
              filter,
            })
          )
        )
      }

      return h('section', { className: 'dsrl-root', 'data-reference-lens': 'true', 'aria-label': t('title') },
        h('style', null, CSS),
        h('div', { className: 'dsrl-inner' },
          h(PanelTitleBar, {
            t,
            total: selectedView === null ? null : viewRefs.length,
            // `undefined` means the first record opened by default, `null` means
            // everything is folded.
            canCollapse: selectedView !== null && viewRefs.length > 0 && expandedKey !== null,
            onCollapseAll: () => setExpandedKey(null),
          }),
          content,
          selectedView === null
            ? null
            : h('footer', { className: 'dsrl-statusbar' },
                citedCount > 0
                  ? h('span', { className: 'dsrl-status-item dsrl-cat-cite' },
                      h('span', { className: 'dsrl-status-dot', 'aria-hidden': true }),
                      h('span', null, t('citationCount', { n: citedCount })))
                  : null,
                editCount > 0
                  ? h('span', { className: 'dsrl-status-item dsrl-cat-edit' },
                      h('span', { className: 'dsrl-status-dot', 'aria-hidden': true }),
                      h('span', null, t('editCount', { n: editCount })))
                  : null,
                commandCount > 0
                  ? h('span', { className: 'dsrl-status-item dsrl-cat-command' },
                      h('span', { className: 'dsrl-status-dot', 'aria-hidden': true }),
                      h('span', null, t('otherCount', { n: commandCount })))
                  : null,
                h('span', { className: 'dsrl-status-steps' },
                  selectedView.aggregate === true
                    ? t('stepCount', { n: selectedView.stepCount })
                    : t('replyMeta', { turn: selectedView.turn, step: selectedView.step }))
              )
        )
      )
    }

    return {
      inject: ['slots', 'locale', 'sidebarRightTabs', 'sidebarRight', 'remote', 'remote:workspaceFiles', 'sessions'],
      apply(ctx) {
        const t = ctx.locale.bind(NS)
        ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'reference-lens: client dictionaries')

        ctx.effect(() => ctx.sidebarRightTabs.register({
          id: TAB_ID,
          kind: KIND,
          title: () => t('title'),
          guide: [{
            id: 'references',
            order: 42,
            title: () => t('title'),
            description: () => t('guideDescription'),
          }],
        }), 'reference-lens: right-sidebar tab type')

        const openReferences = selection => {
          try {
            let params
            if (typeof selection === 'string' && selection.length > 0) {
              params = { messageId: selection }
            } else if (selection && Number.isInteger(selection.turn)) {
              params = { turn: selection.turn }
            } else if (selection && typeof selection.messageId === 'string' && selection.messageId.length > 0) {
              params = { messageId: selection.messageId }
            }
            ctx.sidebarRight.openTab(KIND, params === undefined ? undefined : { params })
          } catch (error) {
            console.error('[reference-lens] could not open its sidebar tab', error)
          }
        }

        installChatCitationRenderers(ctx, openReferences, t)

        ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register({
          name: 'sidebar.right.pane.tab',
          key: TAB_ID,
          locale: NS,
          inject: sessionId => ({
            readFile: (location, range, signal) => ctx.remote.workspaceFiles.read(sessionId, location, range, signal),
            listDirectory: (location, signal) => ctx.remote.workspaceFiles.list(sessionId, location, signal),
            loadThrough: seq => {
              const binding = ctx.sessions.binding(sessionId)
              return binding === undefined ? Promise.resolve() : binding.session.loadThrough(seq)
            },
          }),
        }, ReferencePanel))

        ctx.slots.inject('conversation.chat.assistant-actions', () => ctx.slots.register({
          name: 'conversation.chat.assistant-actions',
          id: 'reference-lens',
          order: 20,
          locale: NS,
          inject: () => ({ openReferences }),
        }, MessageReferenceAction))

        ctx.slots.inject('conversation.session.header.utilities', () => ctx.slots.register({
          name: 'conversation.session.header.utilities',
          id: 'reference-lens',
          order: 20,
          locale: NS,
          inject: () => ({ openReferences }),
        }, HeaderReferenceButton))
      },
    }
  },
})
