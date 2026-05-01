import { useEffect, useRef } from 'react';
import { escapeHtml } from '../utils/markdown.js';

// Mermaid 모듈을 최초 다이어그램 렌더 시점에 한 번만 로드
let mermaidReady = null;

function loadMermaid() {
  if (!mermaidReady) {
    mermaidReady = import('mermaid')
      .then((mod) => mod.default ?? mod)
      .catch((error) => {
        mermaidReady = null;
        throw new Error(`Mermaid 모듈 로드 실패: ${error.message}`);
      });
  }
  return mermaidReady;
}

// 클립보드 복사 (Clipboard API → execCommand 순 fallback)
function copyText(text) {
  if (navigator.clipboard?.writeText) {
    return navigator.clipboard.writeText(text);
  }
  return new Promise((resolve, reject) => {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.cssText = 'position:fixed;opacity:0;top:0;left:0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    ok ? resolve() : reject(new Error('execCommand 실패'));
  });
}

let renderSeq = 0;
const MIN_MERMAID_SCALE = 0.5;
const MAX_MERMAID_SCALE = 3;
const MERMAID_SCALE_STEP = 0.25;

function getMermaidBaseSize(svgEl) {
  const viewBox = svgEl.getAttribute('viewBox')?.trim().split(/\s+/).map(Number);
  if (viewBox?.length === 4 && Number.isFinite(viewBox[2]) && Number.isFinite(viewBox[3])) {
    return { width: viewBox[2], height: viewBox[3] };
  }

  const width = Number.parseFloat(svgEl.getAttribute('width') || '') || svgEl.getBoundingClientRect().width || 800;
  const height = Number.parseFloat(svgEl.getAttribute('height') || '') || svgEl.getBoundingClientRect().height || 600;
  return { width, height };
}

function applyMermaidScale(node, scale = 1) {
  const svgEl = node?.querySelector('svg');
  if (!svgEl) return;

  const nextScale = Math.min(MAX_MERMAID_SCALE, Math.max(MIN_MERMAID_SCALE, scale));
  const baseWidth = Number.parseFloat(svgEl.dataset.baseWidth || '');
  const baseHeight = Number.parseFloat(svgEl.dataset.baseHeight || '');
  const width = Number.isFinite(baseWidth) ? baseWidth : getMermaidBaseSize(svgEl).width;
  const height = Number.isFinite(baseHeight) ? baseHeight : getMermaidBaseSize(svgEl).height;

  svgEl.dataset.baseWidth = String(width);
  svgEl.dataset.baseHeight = String(height);
  svgEl.style.width = `${width * nextScale}px`;
  svgEl.style.height = `${height * nextScale}px`;
  svgEl.style.maxWidth = 'none';
  svgEl.style.display = 'block';

  node.dataset.scale = String(nextScale);
  const zoomInput = node.closest('.mermaid-wrapper')?.querySelector('.zoom-input');
  if (zoomInput) zoomInput.value = String(Math.round(nextScale * 100));
}

export default function ViewerPanel({ html, isDark, onTocItems, onShowToast }) {
  const outputRef = useRef(null);
  const versionRef = useRef(0);
  const dragRef = useRef(null);

  useEffect(() => {
    const el = outputRef.current;
    if (!el || !html) return;

    const version = ++versionRef.current;
    el.innerHTML = html;

    // ── 코드 복사 버튼: React 합성 이벤트 대신 네이티브 리스너 직접 부착 ──
    el.querySelectorAll('[data-action="copy-code"]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const src = document.getElementById(btn.dataset.target);
        if (!src) return;
        copyText(src.textContent.trim())
          .then(() => onShowToast?.('코드가 복사되었습니다!'))
          .catch(() => onShowToast?.('복사 실패 — 브라우저 권한을 확인하세요'));
      });
    });

    // ── Mermaid 렌더링 ──
    const run = async () => {
      const nodes = [...el.querySelectorAll('.mermaid')];
      if (nodes.length === 0) {
        buildToc(el, version);
        return;
      }

      // 로딩 플레이스홀더
      nodes.forEach((n) => {
        n.innerHTML = '<span class="mermaid-loading">⏳ 다이어그램 렌더링 중…</span>';
      });

      let mermaid;
      try {
        mermaid = await loadMermaid();
      } catch (e) {
        nodes.forEach((n) => {
          n.innerHTML = `<pre class="mermaid-error">Mermaid 로드 실패: ${escapeHtml(String(e.message))}</pre>`;
        });
        buildToc(el, version);
        return;
      }

      if (versionRef.current !== version) return;

      mermaid.initialize({ startOnLoad: false, theme: isDark ? 'dark' : 'default', securityLevel: 'loose' });

      for (const node of nodes) {
        if (versionRef.current !== version) return;

        // innerHTML 교체 전 원본 코드를 data 속성에서 복원
        const code = node.dataset.code
          ? decodeURIComponent(node.dataset.code)
          : node.textContent.trim();

        if (!code) { node.innerHTML = ''; continue; }

        try {
          const { svg } = await mermaid.render(`mermaid-r${++renderSeq}`, code);
          if (versionRef.current !== version) return;
          node.innerHTML = svg;
          // SVG 크기 보정
          const svgEl = node.querySelector('svg');
          if (svgEl) {
            const { width, height } = getMermaidBaseSize(svgEl);
            svgEl.dataset.baseWidth = String(width);
            svgEl.dataset.baseHeight = String(height);
            applyMermaidScale(node, Number.parseFloat(node.dataset.scale || '1'));
          }
        } catch (e) {
          if (versionRef.current !== version) return;
          node.innerHTML = `<pre class="mermaid-error">Mermaid 오류:\n${escapeHtml(String(e.message ?? e))}</pre>`;
        }
      }

      buildToc(el, version);
    };

    run();
  }, [html, isDark]);

  useEffect(() => {
    const handleWindowMouseMove = (e) => {
      const drag = dragRef.current;
      if (!drag) return;
      drag.wrapper.scrollLeft = drag.scrollLeft - (e.clientX - drag.startX);
      drag.wrapper.scrollTop = drag.scrollTop - (e.clientY - drag.startY);
    };

    const stopDrag = () => {
      const drag = dragRef.current;
      if (!drag) return;
      drag.wrapper.classList.remove('dragging');
      dragRef.current = null;
    };

    window.addEventListener('mousemove', handleWindowMouseMove);
    window.addEventListener('mouseup', stopDrag);
    return () => {
      window.removeEventListener('mousemove', handleWindowMouseMove);
      window.removeEventListener('mouseup', stopDrag);
    };
  }, []);

  function buildToc(el, version) {
    if (versionRef.current !== version) return;
    const headings = el.querySelectorAll('h1, h2, h3');
    const items = Array.from(headings).map((h, i) => {
      const id = 'heading-' + i;
      h.id = id;
      return { id, level: parseInt(h.tagName[1]), text: h.textContent };
    });
    onTocItems(items);
  }

  // SVG 다운로드는 이벤트 위임으로 처리 (mermaid 렌더 후 DOM이 교체되므로)
  const handleClick = (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const node = document.getElementById(btn.dataset.target);
    if (!node) return;

    if (btn.dataset.action === 'zoom-in') {
      const currentScale = Number.parseFloat(node.dataset.scale || '1');
      applyMermaidScale(node, currentScale + MERMAID_SCALE_STEP);
      return;
    }

    if (btn.dataset.action === 'zoom-out') {
      const currentScale = Number.parseFloat(node.dataset.scale || '1');
      applyMermaidScale(node, currentScale - MERMAID_SCALE_STEP);
      return;
    }

    if (btn.dataset.action === 'zoom-reset') {
      applyMermaidScale(node, 1);
      return;
    }

    if (btn.dataset.action === 'download-svg') {
      const svg = node.querySelector('svg');
      if (!svg) return;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([svg.outerHTML], { type: 'image/svg+xml' }));
      a.download = 'diagram.svg';
      a.click();
    }
  };

  const handleChange = (e) => {
    const input = e.target.closest('[data-action="zoom-input"]');
    if (!input) return;
    const node = document.getElementById(input.dataset.target);
    if (!node) return;
    const scale = Number.parseFloat(input.value) / 100;
    applyMermaidScale(node, Number.isFinite(scale) ? scale : 1);
  };

  const handleMouseDown = (e) => {
    if (e.button !== 0) return;
    if (e.target.closest('.mermaid-actions')) return;

    const wrapper = e.target.closest('.mermaid-wrapper');
    if (!wrapper) return;

    dragRef.current = {
      wrapper,
      startX: e.clientX,
      startY: e.clientY,
      scrollLeft: wrapper.scrollLeft,
      scrollTop: wrapper.scrollTop,
    };
    wrapper.classList.add('dragging');
    e.preventDefault();
  };
  return (
    <div
      id="md-output"
      ref={outputRef}
      onClick={handleClick}
      onChange={handleChange}
      onMouseDown={handleMouseDown}
    />
  );
}
