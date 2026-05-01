import { useState, useEffect, useRef, useCallback } from 'react';
import hljsLightCss from 'highlight.js/styles/github.min.css?raw';
import hljsDarkCss from 'highlight.js/styles/github-dark.min.css?raw';
import Header from './components/Header.jsx';
import TocPanel from './components/TocPanel.jsx';
import ViewerPanel from './components/ViewerPanel.jsx';
import PasteModal from './components/PasteModal.jsx';
import { processMarkdown, SAMPLE_MD } from './utils/markdown.js';
import { exportPNG, exportPDF } from './utils/export.js';
import { loadRecentDocument, saveRecentDocument } from './utils/recentDocument.js';

export default function App() {
  const [markdown, setMarkdown] = useState('');
  const [htmlContent, setHtmlContent] = useState('');
  const [sourceLabel, setSourceLabel] = useState('');
  const [isDark, setIsDark] = useState(false);
  const [tocVisible, setTocVisible] = useState(true);
  const [tocItems, setTocItems] = useState([]);
  const [activeTocId, setActiveTocId] = useState(null);
  const [isPasteOpen, setIsPasteOpen] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [toast, setToast] = useState(null);

  const fileInputRef = useRef(null);
  const viewerWrapperRef = useRef(null);
  const recentSaveTimerRef = useRef(null);

  const showToast = useCallback((msg) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2300);
  }, []);

  const handleMarkdown = useCallback((md, source = '') => {
    setMarkdown(md);
    setHtmlContent(processMarkdown(md));
    setSourceLabel(source);
  }, []);

  const readFile = useCallback((file) => {
    const reader = new FileReader();
    reader.onload = (ev) => handleMarkdown(ev.target.result, `파일 열기: ${file.name}`);
    reader.readAsText(file, 'UTF-8');
  }, [handleMarkdown]);

  useEffect(() => {
    let cancelled = false;

    loadRecentDocument()
      .then((recent) => {
        if (cancelled || !recent?.markdown) return;
        handleMarkdown(recent.markdown, recent.sourceLabel || '최근 문서 복원');
      })
      .catch(() => {});

    return () => { cancelled = true; };
  }, [handleMarkdown]);

  useEffect(() => {
    if (!markdown.trim()) return;

    if (recentSaveTimerRef.current) {
      clearTimeout(recentSaveTimerRef.current);
    }

    recentSaveTimerRef.current = setTimeout(() => {
      saveRecentDocument({ markdown, sourceLabel }).catch(() => {});
    }, 400);

    return () => {
      if (recentSaveTimerRef.current) {
        clearTimeout(recentSaveTimerRef.current);
      }
    };
  }, [markdown, sourceLabel]);

  // data-theme 적용
  useEffect(() => {
    document.documentElement.dataset.theme = isDark ? 'dark' : '';
  }, [isDark]);

  // 스크롤 시 활성 TOC 항목 추적
  useEffect(() => {
    const wrapper = viewerWrapperRef.current;
    if (!wrapper || tocItems.length === 0) return;

    const handleScroll = () => {
      let current = null;
      tocItems.forEach(({ id }) => {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= 80) current = id;
      });
      setActiveTocId(current);
    };

    wrapper.addEventListener('scroll', handleScroll);
    return () => wrapper.removeEventListener('scroll', handleScroll);
  }, [tocItems]);

  // 키보드 단축키
  useEffect(() => {
    const handler = (e) => {
      if (e.key === 'Escape') setIsPasteOpen(false);
      if (e.ctrlKey && e.key === 'o') { e.preventDefault(); fileInputRef.current?.click(); }
      if (e.ctrlKey && e.key === 'd') { e.preventDefault(); setIsDark((d) => !d); }
      if (e.ctrlKey && e.shiftKey && e.key === 'V') { e.preventDefault(); setIsPasteOpen(true); }
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, []);

  // 드래그 앤 드롭
  useEffect(() => {
    const onDragEnter = (e) => { e.preventDefault(); setIsDragging(true); };
    const onDragLeave = (e) => { if (!e.relatedTarget) setIsDragging(false); };
    const onDragOver = (e) => e.preventDefault();
    const onDrop = (e) => {
      e.preventDefault();
      setIsDragging(false);
      const file = e.dataTransfer.files[0];
      if (file) readFile(file);
    };
    document.addEventListener('dragenter', onDragEnter);
    document.addEventListener('dragleave', onDragLeave);
    document.addEventListener('dragover', onDragOver);
    document.addEventListener('drop', onDrop);
    return () => {
      document.removeEventListener('dragenter', onDragEnter);
      document.removeEventListener('dragleave', onDragLeave);
      document.removeEventListener('dragover', onDragOver);
      document.removeEventListener('drop', onDrop);
    };
  }, [readFile]);

  const handleClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text.trim()) handleMarkdown(text, '클립보드에서 불러옴');
      else showToast('클립보드가 비어 있습니다.');
    } catch {
      showToast('클립보드 접근 권한이 필요합니다.');
    }
  };

  const handleExportPNG = async () => {
    const el = document.getElementById('md-output');
    if (!el) return;
    try { await exportPNG(el); } catch { showToast('PNG 내보내기 실패'); }
  };

  const handleExportPDF = async () => {
    const el = document.getElementById('md-output');
    if (!el) return;
    try { await exportPDF(el); } catch { showToast('PDF 내보내기 실패'); }
  };

  return (
    <>
      {/* highlight.js 테마 동적 스위칭 */}
      <style dangerouslySetInnerHTML={{ __html: isDark ? hljsDarkCss : hljsLightCss }} />

      {/* 드래그 오버레이 */}
      <div className={`drop-overlay${isDragging ? ' active' : ''}`}>📄 파일을 여기에 놓으세요</div>

      <Header
        isDark={isDark}
        tocVisible={tocVisible}
        onFileOpen={() => fileInputRef.current?.click()}
        onPaste={() => setIsPasteOpen(true)}
        onClipboard={handleClipboard}
        onTheme={() => setIsDark((d) => !d)}
        onTocToggle={() => setTocVisible((v) => !v)}
        onExportPDF={handleExportPDF}
        onExportPNG={handleExportPNG}
        onPrint={() => window.print()}
        onCopyMarkdown={() => {
          if (markdown) navigator.clipboard.writeText(markdown).then(() => showToast('마크다운이 복사되었습니다!'));
        }}
        onCopyLink={() => {
          navigator.clipboard.writeText(location.href).then(() => showToast('링크가 복사되었습니다!'));
        }}
      />

      <div className="main">
        <TocPanel
          items={tocItems}
          activeId={activeTocId}
          visible={tocVisible}
          onItemClick={setActiveTocId}
        />

        <div className="viewer-wrapper" ref={viewerWrapperRef}>
          <div className="viewer">
            {htmlContent && sourceLabel && (
              <div className="document-badge">
                <span className="document-badge-label">현재 문서</span>
                <strong>{sourceLabel}</strong>
              </div>
            )}
            {!htmlContent ? (
              <div className="welcome">
                <h2>📄 Markdown Viewer</h2>
                <p>Mermaid 다이어그램, LaTeX 수식, 코드 하이라이팅을 지원하는<br />마크다운 뷰어입니다.</p>
                <div className="welcome-btns">
                  <button className="btn btn-primary" onClick={() => fileInputRef.current?.click()}>📁 파일 열기</button>
                  <button className="btn" onClick={() => setIsPasteOpen(true)}>📋 마크다운 붙여넣기</button>
                  <button className="btn" onClick={handleClipboard}>📎 클립보드에서</button>
                  <button className="btn" onClick={() => handleMarkdown(SAMPLE_MD, '샘플 문서')}>✨ 샘플 보기</button>
                </div>
              </div>
            ) : (
              <ViewerPanel
                html={htmlContent}
                isDark={isDark}
                onTocItems={setTocItems}
                onShowToast={showToast}
              />
            )}
          </div>
        </div>
      </div>

      <input
        type="file"
        ref={fileInputRef}
        accept=".md,.markdown,.txt"
        style={{ display: 'none' }}
        onChange={(e) => {
          const file = e.target.files[0];
          if (file) readFile(file);
          e.target.value = '';
        }}
      />

      <PasteModal
        isOpen={isPasteOpen}
        onClose={() => setIsPasteOpen(false)}
        onSubmit={(text) => { handleMarkdown(text, '직접 붙여넣은 문서'); setIsPasteOpen(false); }}
      />

      {toast && (
        <div className="toast">{toast}</div>
      )}
    </>
  );
}
