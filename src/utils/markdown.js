import { Marked, Renderer } from 'marked';
import hljs from 'highlight.js/lib/core';
import javascript from 'highlight.js/lib/languages/javascript';
import python from 'highlight.js/lib/languages/python';
import typescript from 'highlight.js/lib/languages/typescript';
import bash from 'highlight.js/lib/languages/bash';
import sql from 'highlight.js/lib/languages/sql';
import json from 'highlight.js/lib/languages/json';
import css from 'highlight.js/lib/languages/css';
import xml from 'highlight.js/lib/languages/xml';
import katex from 'katex';

hljs.registerLanguage('javascript', javascript);
hljs.registerLanguage('python', python);
hljs.registerLanguage('typescript', typescript);
hljs.registerLanguage('bash', bash);
hljs.registerLanguage('sql', sql);
hljs.registerLanguage('json', json);
hljs.registerLanguage('css', css);
hljs.registerLanguage('xml', xml);

export function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function processMarkdown(md) {
  let mermaidCounter = 0;

  const renderer = new Renderer();
  renderer.code = function (input, infostring) {
    const token = typeof input === 'object' && input !== null
      ? input
      : { text: input ?? '', lang: infostring ?? '' };
    const code = token.text ?? '';
    const lang = (token.lang || '').toLowerCase().trim();

    if (lang === 'mermaid') {
      const id = `mermaid-graph-${++mermaidCounter}`;
      // data-code 에 원본 코드를 URI 인코딩해 보존 (로딩 플레이스홀더가 textContent를 덮어쓰는 문제 방지)
      return `
        <div class="mermaid-wrapper">
          <div class="mermaid-actions">
            <button class="btn" data-action="zoom-out" data-target="${id}" title="축소">－</button>
            <div class="zoom-control">
              <input
                class="zoom-input"
                data-action="zoom-input"
                data-target="${id}"
                type="number"
                min="50"
                max="300"
                step="25"
                value="100"
                title="배율 입력"
              />
              <button class="btn zoom-reset" data-action="zoom-reset" data-target="${id}" title="기본 크기">%</button>
            </div>
            <button class="btn" data-action="zoom-in" data-target="${id}" title="확대">＋</button>
            <button class="btn" data-action="download-svg" data-target="${id}" title="SVG 다운로드">SVG</button>
          </div>
          <div class="mermaid" id="${id}" data-code="${encodeURIComponent(code)}">${escapeHtml(code)}</div>
        </div>`;
    }

    let highlighted = '';
    if (lang && hljs.getLanguage(lang)) {
      try { highlighted = hljs.highlight(code, { language: lang }).value; } catch {}
    }
    if (!highlighted && code) {
      try { highlighted = hljs.highlightAuto(code).value; } catch {}
    }
    if (!highlighted) highlighted = escapeHtml(code);

    const cbId = 'cb' + Math.random().toString(36).slice(2);
    return `<pre><code class="hljs language-${lang}">${highlighted}</code><button class="btn copy-btn" data-action="copy-code" data-target="${cbId}">복사</button><code id="${cbId}" style="display:none">${escapeHtml(code)}</code></pre>`;
  };

  // LaTeX 플레이스홀더 치환 (marked가 수식을 변형하지 않도록)
  const mathBlocks = [];
  const mdProcessed = md
    .replace(/\$\$[\s\S]*?\$\$/g, (m) => { mathBlocks.push({ type: 'block', src: m }); return `%%MB${mathBlocks.length - 1}%%`; })
    .replace(/\$[^\n$]+?\$/g, (m) => { mathBlocks.push({ type: 'inline', src: m }); return `%%MI${mathBlocks.length - 1}%%`; });

  const localMarked = new Marked({ renderer, breaks: true, gfm: true });
  let html = localMarked.parse(mdProcessed);

  // LaTeX 복원
  html = html.replace(/%%MB(\d+)%%/g, (_, i) => {
    const src = mathBlocks[i].src.slice(2, -2).trim();
    try { return `<div class="katex-block">${katex.renderToString(src, { displayMode: true, throwOnError: false })}</div>`; }
    catch { return `<div class="katex-error">${escapeHtml(src)}</div>`; }
  });
  html = html.replace(/%%MI(\d+)%%/g, (_, i) => {
    const src = mathBlocks[i].src.slice(1, -1).trim();
    try { return katex.renderToString(src, { displayMode: false, throwOnError: false }); }
    catch { return `<code>${escapeHtml(src)}</code>`; }
  });

  return html;
}

export const SAMPLE_MD = `# mdview 샘플 문서

안녕하세요! **mdview**는 마크다운을 브라우저에서 바로 렌더링하는 뷰어입니다.

## 텍스트 서식

- **굵게**, *기울임*, ~~취소선~~
- \`인라인 코드\`
- [링크 예시](https://example.com)

> 인용문은 이렇게 표시됩니다.

## 코드 블록

\`\`\`javascript
function greet(name) {
  return \`Hello, \${name}!\`;
}
console.log(greet("World"));
\`\`\`

\`\`\`python
def fibonacci(n):
    a, b = 0, 1
    for _ in range(n):
        a, b = b, a + b
    return a
\`\`\`

## 표

| 기능 | 지원 여부 |
|------|----------|
| 마크다운 렌더링 | ✅ |
| 코드 하이라이팅 | ✅ |
| LaTeX 수식 | ✅ |
| Mermaid 다이어그램 | ✅ |
| PDF / PNG 내보내기 | ✅ |
| 다크 모드 | ✅ |

## LaTeX 수식

인라인 수식: $E = mc^2$

블록 수식:

$$
\\int_{-\\infty}^{\\infty} e^{-x^2} dx = \\sqrt{\\pi}
$$

## Mermaid 다이어그램

\`\`\`mermaid
flowchart TD
    A[파일 열기] --> B{형식 확인}
    B -->|Markdown| C[마크다운 파싱]
    B -->|기타| D[오류 표시]
    C --> E[HTML 변환]
    E --> F[Mermaid 렌더링]
    E --> G[LaTeX 렌더링]
    E --> H[코드 하이라이팅]
    F --> I[화면 출력]
    G --> I
    H --> I
\`\`\`

\`\`\`mermaid
sequenceDiagram
    사용자->>mdview: 파일 드롭 또는 붙여넣기
    mdview->>marked: Markdown 파싱
    marked-->>mdview: HTML 반환
    mdview->>KaTeX: LaTeX 수식 렌더링
    mdview->>Mermaid: 다이어그램 렌더링
    mdview->>highlight.js: 코드 하이라이팅
    mdview-->>사용자: 렌더링된 문서 표시
\`\`\`

---

*mdview* — 간단하고 빠른 마크다운 뷰어 🚀
`;
