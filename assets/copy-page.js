// Copy page menu: copies the page as Markdown or opens it in ChatGPT or Claude.
// Markup: <div class="copy-page" data-copy-root="article"></div>; data-copy-root selects the content to copy.

const COPY_PAGE_ICONS = {
  markdown: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="1.75" y="5.25" width="20.5" height="13.5" rx="2.25" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M5.5 15V9l2.5 3 2.5-3v6M16.75 9v5.5M14.5 12.75l2.25 2.25 2.25-2.25" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  chevrons: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 9.5l4-4 4 4M8 14.5l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  chatgpt: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M22.2819 9.8211a5.9847 5.9847 0 0 0-.5157-4.9108 6.0462 6.0462 0 0 0-6.5098-2.9A6.0651 6.0651 0 0 0 4.9807 4.1818a5.9847 5.9847 0 0 0-3.9977 2.9 6.0462 6.0462 0 0 0 .7427 7.0966 5.98 5.98 0 0 0 .511 4.9107 6.051 6.051 0 0 0 6.5146 2.9001A5.9847 5.9847 0 0 0 13.2599 24a6.0557 6.0557 0 0 0 5.7718-4.2058 5.9894 5.9894 0 0 0 3.9977-2.9001 6.0557 6.0557 0 0 0-.7475-7.0729zm-9.022 12.6081a4.4755 4.4755 0 0 1-2.8764-1.0408l.1419-.0804 4.7783-2.7582a.7948.7948 0 0 0 .3927-.6813v-6.7369l2.02 1.1686a.071.071 0 0 1 .038.052v5.5826a4.504 4.504 0 0 1-4.4945 4.4944zm-9.6607-4.1254a4.4708 4.4708 0 0 1-.5346-3.0137l.142.0852 4.783 2.7582a.7712.7712 0 0 0 .7806 0l5.8428-3.3685v2.3324a.0804.0804 0 0 1-.0332.0615L9.74 19.9502a4.4992 4.4992 0 0 1-6.1408-1.6464zM2.3408 7.8956a4.485 4.485 0 0 1 2.3655-1.9728V11.6a.7664.7664 0 0 0 .3879.6765l5.8144 3.3543-2.0201 1.1685a.0757.0757 0 0 1-.071 0l-4.8303-2.7865A4.504 4.504 0 0 1 2.3408 7.872zm16.5963 3.8558L13.1038 8.364 15.1192 7.2a.0757.0757 0 0 1 .071 0l4.8303 2.7913a4.4944 4.4944 0 0 1-.6765 8.1042v-5.6772a.79.79 0 0 0-.407-.667zm2.0107-3.0231l-.142-.0852-4.7735-2.7818a.7759.7759 0 0 0-.7854 0L9.409 9.2297V6.8974a.0662.0662 0 0 1 .0284-.0615l4.8303-2.7866a4.4992 4.4992 0 0 1 6.6802 4.66zM8.3065 12.863l-2.02-1.1638a.0804.0804 0 0 1-.038-.0567V6.0742a4.4992 4.4992 0 0 1 7.3757-3.4537l-.142.0805L8.704 5.459a.7948.7948 0 0 0-.3927.6813zm1.0976-2.3654l2.602-1.4998 2.6069 1.4998v2.9994l-2.5974 1.4997-2.6067-1.4997Z"/></svg>',
  claude: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="m4.7144 15.9555 4.7174-2.6471.079-.2307-.079-.1275h-.2307l-.7893-.0486-2.6956-.0729-2.3375-.0971-2.2646-.1214-.5707-.1215-.5343-.7042.0546-.3522.4797-.3218.686.0608 1.5179.1032 2.2767.1578 1.6514.0972 2.4468.255h.3886l.0546-.1579-.1336-.0971-.1032-.0972L6.973 9.8356l-2.55-1.6879-1.3356-.9714-.7225-.4918-.3643-.4614-.1578-1.0078.6557-.7225.8803.0607.2246.0607.8925.686 1.9064 1.4754 2.4893 1.8336.3643.3035.1457-.1032.0182-.0728-.164-.2733-1.3539-2.4467-1.445-2.4893-.6435-1.032-.17-.6194c-.0607-.255-.1032-.4674-.1032-.7285L6.287.1335 6.6997 0l.9957.1336.419.3642.6192 1.4147 1.0018 2.2282 1.5543 3.0296.4553.8985.2429.8318.091.255h.1579v-.1457l.1275-1.706.2368-2.0947.2307-2.6957.0789-.7589.3764-.9107.7468-.4918.5828.2793.4797.686-.0668.4433-.2853 1.8517-.5586 2.9021-.3643 1.9429h.2125l.2429-.2429.9835-1.3053 1.6514-2.0643.7286-.8196.85-.9046.5464-.4311h1.0321l.759 1.1293-.34 1.1657-1.0625 1.3478-.8804 1.1414-1.2628 1.7-.7893 1.36.0729.1093.1882-.0183 2.8535-.607 1.5421-.2794 1.8396-.3157.8318.3886.091.3946-.3278.8075-1.967.4857-2.3072.4614-3.4364.8136-.0425.0304.0486.0607 1.5482.1457.6618.0364h1.621l3.0175.2247.7892.522.4736.6376-.079.4857-1.2142.6193-1.6393-.3886-3.825-.9107-1.3113-.3279h-.1822v.1093l1.0929 1.0686 2.0035 1.8092 2.5075 2.3314.1275.5768-.3218.4554-.34-.0486-2.2039-1.6575-.85-.7468-1.9246-1.621h-.1275v.17l.4432.6496 2.3436 3.5214.1214 1.0807-.17.3521-.6071.2125-.6679-.1214-1.3721-1.9246L14.38 17.959l-1.1414-1.9428-.1397.079-.674 7.2552-.3156.3703-.7286.2793-.6071-.4614-.3218-.7468.3218-1.4753.3886-1.9246.3157-1.53.2853-1.9004.17-.6314-.0121-.0425-.1397.0182-1.4328 1.9672-2.1796 2.9446-1.7243 1.8456-.4128.164-.7164-.3704.0667-.6618.4008-.5889 2.386-3.0357 1.4389-1.882.929-1.0868-.0062-.1579h-.0546l-6.3385 4.1164-1.1293.1457-.4857-.4554.0608-.7467.2307-.2429 1.9064-1.3114Z"/></svg>',
};

const COPY_PAGE_BLOCKS = new Set(['ADDRESS', 'ARTICLE', 'ASIDE', 'BLOCKQUOTE', 'CENTER', 'DIV', 'DL', 'FIGCAPTION', 'FIGURE', 'FOOTER', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'HEADER', 'HR', 'IFRAME', 'LI', 'MAIN', 'NAV', 'OL', 'P', 'PRE', 'SECTION', 'TABLE', 'UL']);
const COPY_PAGE_SKIP = new Set(['BUTTON', 'NOSCRIPT', 'SCRIPT', 'STYLE', 'SVG', 'TEMPLATE']);

function isSkipped(node) {
  return node.nodeType === Node.ELEMENT_NODE &&
    (COPY_PAGE_SKIP.has(node.tagName.toUpperCase()) || node.hidden || node.matches('.copy-page, [data-copy-skip], [aria-hidden="true"]'));
}

// Inline Markdown for a node's children: links, emphasis, code, images, line breaks
function inlineMarkdown(node) {
  let out = '';
  node.childNodes.forEach(function (child) {
    if (child.nodeType === Node.TEXT_NODE) {
      out += child.textContent.replace(/\s+/g, ' ');
      return;
    }
    if (child.nodeType !== Node.ELEMENT_NODE || isSkipped(child)) return;
    const inner = function () { return inlineMarkdown(child).trim(); };
    switch (child.tagName) {
      case 'BR': out += '\n'; break;
      case 'STRONG': case 'B': { const text = inner(); if (text) out += '**' + text + '**'; break; }
      case 'EM': case 'I': { const text = inner(); if (text) out += '*' + text + '*'; break; }
      case 'S': case 'DEL': { const text = inner(); if (text) out += '~~' + text + '~~'; break; }
      case 'CODE': out += '`' + child.textContent + '`'; break;
      case 'IMG': if (child.alt) out += '![' + child.alt + '](' + absoluteUrl(child.getAttribute('src')) + ')'; break;
      case 'A': {
        const href = absoluteUrl(child.getAttribute('href'));
        const text = inner() || href;
        out += href ? '[' + text + '](' + href + ')' : text;
        break;
      }
      default: out += inlineMarkdown(child);
    }
  });
  return out;
}

// Block Markdown for an element's children; runs of inline content become paragraphs
function blockMarkdown(node) {
  const blocks = [];
  let run = document.createElement('span');
  function flush() {
    const text = inlineMarkdown(run).replace(/ *\n */g, '\n').trim();
    if (text) blocks.push(text);
    run = document.createElement('span');
  }
  node.childNodes.forEach(function (child) {
    if (child.nodeType === Node.ELEMENT_NODE && isSkipped(child)) return;
    if (child.nodeType !== Node.ELEMENT_NODE || !COPY_PAGE_BLOCKS.has(child.tagName)) {
      run.appendChild(child.cloneNode(true));
      return;
    }
    flush();
    const block = elementMarkdown(child);
    if (block) blocks.push(block);
  });
  flush();
  return blocks.join('\n\n');
}

function elementMarkdown(el) {
  const tag = el.tagName;
  if (/^H[1-6]$/.test(tag)) {
    const text = inlineMarkdown(el).replace(/\s+/g, ' ').trim();
    return text ? '#'.repeat(Number(tag[1])) + ' ' + text : '';
  }
  switch (tag) {
    case 'P': return inlineMarkdown(el).replace(/ *\n */g, '\n').trim();
    case 'HR': return '---';
    case 'PRE': return '```\n' + el.textContent.replace(/\n$/, '') + '\n```';
    case 'IFRAME': return el.src ? '[' + (el.title || 'Embedded content') + '](' + absoluteUrl(el.getAttribute('src')) + ')' : '';
    case 'BLOCKQUOTE': return blockMarkdown(el).split('\n').map(function (line) { return line ? '> ' + line : '>'; }).join('\n');
    case 'UL': case 'OL': return listMarkdown(el);
    case 'TABLE': return tableMarkdown(el);
    case 'FIGCAPTION': { const text = inlineMarkdown(el).trim(); return text ? '*' + text + '*' : ''; }
  }
  // Ghost bookmark cards wrap a whole preview in one link; keep just the link and its description
  if (el.matches('.kg-bookmark-card')) {
    const link = el.querySelector('.kg-bookmark-container');
    const title = el.querySelector('.kg-bookmark-title');
    const description = el.querySelector('.kg-bookmark-description');
    const caption = el.querySelector('figcaption');
    return [
      link ? '[' + (title ? title.textContent.trim() : link.href) + '](' + link.href + ')' : '',
      description ? description.textContent.trim() : '',
      caption ? '*' + inlineMarkdown(caption).trim() + '*' : '',
    ].filter(Boolean).join('\n\n');
  }
  return blockMarkdown(el);
}

function listMarkdown(list) {
  const ordered = list.tagName === 'OL';
  let n = Number(list.getAttribute('start')) || 1;
  return Array.from(list.children).filter(function (item) { return item.tagName === 'LI'; }).map(function (item) {
    const marker = ordered ? (n++) + '. ' : '- ';
    const body = blockMarkdown(item).replace(/\n\n+/g, '\n');
    return marker + body.split('\n').join('\n' + ' '.repeat(marker.length));
  }).join('\n');
}

function tableMarkdown(table) {
  const rows = Array.from(table.rows).map(function (row) {
    return Array.from(row.cells).map(function (cell) { return inlineMarkdown(cell).replace(/\s+/g, ' ').replace(/\|/g, '\\|').trim(); });
  });
  if (!rows.length) return '';
  const line = function (cells) { return '| ' + cells.join(' | ') + ' |'; };
  return [line(rows[0]), line(rows[0].map(function () { return '---'; }))].concat(rows.slice(1).map(line)).join('\n');
}

function pageUrl() {
  const canonical = document.querySelector('link[rel="canonical"]');
  return canonical ? canonical.href : location.href.split('#')[0];
}

// Resolve against the canonical URL so copies from any host link to the live site
function absoluteUrl(url) {
  if (!url) return '';
  try {
    return new URL(url, pageUrl()).href;
  } catch (error) {
    return url;
  }
}

// The page as Markdown: the title, the source URL, then the content
function pageMarkdown(root) {
  let markdown = blockMarkdown(root).replace(/\n{3,}/g, '\n\n').trim();
  const source = 'Source: ' + pageUrl();
  if (/^# .*$/m.test(markdown)) {
    markdown = markdown.replace(/^(# .*)$/m, '$1\n\n' + source);
    // Put the title first when something, such as a photo, comes before it
    const title = markdown.match(/^# .*\n\nSource: .*$/m)[0];
    markdown = title + '\n\n' + markdown.replace(title, '').replace(/\n{3,}/g, '\n\n').trim();
  } else {
    markdown = '# ' + document.title + '\n\n' + source + '\n\n' + markdown;
  }
  return markdown.trim() + '\n';
}

function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
  // Fallback for browsers without the async clipboard API
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.opacity = '0';
  document.body.appendChild(area);
  area.select();
  const ok = document.execCommand('copy');
  area.remove();
  return ok ? Promise.resolve() : Promise.reject(new Error('Copy failed'));
}

function setupCopyPage(widget, index) {
  const root = document.querySelector(widget.dataset.copyRoot || 'main');
  if (!root) return;
  const menuId = 'copy-page-menu-' + index;
  const prompt = 'Read ' + pageUrl() + ' so I can ask questions about it.';
  widget.innerHTML =
    '<button type="button" class="copy-page-main">' + COPY_PAGE_ICONS.markdown + '<span class="copy-page-label">Copy page</span></button>' +
    '<button type="button" class="copy-page-toggle" aria-haspopup="menu" aria-expanded="false" aria-controls="' + menuId + '" aria-label="More ways to use this page">' + COPY_PAGE_ICONS.chevrons + '</button>' +
    '<div class="copy-page-menu" id="' + menuId + '" role="menu" aria-label="Copy page" hidden>' +
      '<button type="button" class="copy-page-item" role="menuitem" data-action="copy">' + COPY_PAGE_ICONS.markdown + '<span>Copy page</span></button>' +
      '<div class="copy-page-divider" role="separator"></div>' +
      '<a class="copy-page-item" role="menuitem" target="_blank" rel="noopener noreferrer" href="https://chatgpt.com/?hints=search&q=' + encodeURIComponent(prompt) + '">' + COPY_PAGE_ICONS.chatgpt + '<span>Open in ChatGPT</span></a>' +
      '<a class="copy-page-item" role="menuitem" target="_blank" rel="noopener noreferrer" href="https://claude.ai/new?q=' + encodeURIComponent(prompt) + '">' + COPY_PAGE_ICONS.claude + '<span>Open in Claude</span></a>' +
    '</div>' +
    '<span class="copy-page-status" role="status" aria-live="polite"></span>';

  const main = widget.querySelector('.copy-page-main');
  const toggle = widget.querySelector('.copy-page-toggle');
  const menu = widget.querySelector('.copy-page-menu');
  const label = widget.querySelector('.copy-page-label');
  const status = widget.querySelector('.copy-page-status');
  const items = Array.from(menu.querySelectorAll('.copy-page-item'));
  let resetTimer;

  function setOpen(open, focusFirst) {
    menu.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    widget.classList.toggle('is-open', open);
    if (!open) return;
    // The menu opens leftward from the button; open it rightward when that would run off the screen
    menu.classList.remove('is-flipped');
    if (menu.getBoundingClientRect().left < 8) menu.classList.add('is-flipped');
    if (focusFirst) items[0].focus();
  }

  function copy() {
    copyText(pageMarkdown(root)).then(function () {
      // Keep the button's width while it says "Copied"
      if (!main.classList.contains('is-copied')) main.style.minWidth = main.offsetWidth + 'px';
      main.classList.add('is-copied');
      main.firstElementChild.outerHTML = COPY_PAGE_ICONS.check;
      label.textContent = 'Copied';
      status.textContent = 'Page copied as Markdown';
      clearTimeout(resetTimer);
      resetTimer = setTimeout(function () {
        main.classList.remove('is-copied');
        main.style.minWidth = '';
        main.firstElementChild.outerHTML = COPY_PAGE_ICONS.markdown;
        label.textContent = 'Copy page';
        status.textContent = '';
      }, 2000);
    }, function () {
      status.textContent = 'Could not copy the page';
    });
  }

  main.addEventListener('click', copy);
  toggle.addEventListener('click', function (event) {
    // Keyboard clicks (detail 0) move focus into the menu
    setOpen(menu.hidden, event.detail === 0);
  });
  menu.addEventListener('click', function (event) {
    const item = event.target.closest('.copy-page-item');
    if (!item) return;
    if (item.dataset.action === 'copy') copy();
    setOpen(false);
    if (item.dataset.action === 'copy') main.focus();
  });

  widget.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && !menu.hidden) {
      setOpen(false);
      toggle.focus();
      return;
    }
    if (event.target === toggle && event.key === 'ArrowDown') {
      event.preventDefault();
      setOpen(true, true);
      return;
    }
    const at = items.indexOf(document.activeElement);
    if (at === -1) return;
    const moves = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: items.length - 1 };
    if (event.key in moves) {
      event.preventDefault();
      items[(moves[event.key] + items.length) % items.length].focus();
    }
  });

  // Close when focus or a tap moves outside; pointerdown because iOS Safari sends no click for plain content
  widget.addEventListener('focusout', function (event) {
    if (event.relatedTarget && !widget.contains(event.relatedTarget)) setOpen(false);
  });
  document.addEventListener('pointerdown', function (event) {
    if (!widget.contains(event.target)) setOpen(false);
  });
}

document.querySelectorAll('.copy-page').forEach(setupCopyPage);
