import { useState, useEffect } from 'react';

export default function Header({
  isDark, tocVisible,
  onFileOpen, onPaste, onClipboard,
  onTheme, onTocToggle,
  onExportPDF, onExportPNG, onPrint, onCopyMarkdown, onCopyLink,
}) {
  const [active, setActive] = useState(null);

  const toggle = (name) => setActive((prev) => (prev === name ? null : name));
  const close = () => setActive(null);
  const run = (fn) => { close(); fn(); };

  // 바깥 클릭 시 드롭다운 닫기
  useEffect(() => {
    const handler = (e) => { if (!e.target.closest('.dropdown')) close(); };
    document.addEventListener('click', handler);
    return () => document.removeEventListener('click', handler);
  }, []);

  return (
    <header>
      <a className="logo" href="#">mdview</a>
      <div className="divider" />

      {/* 열기 */}
      <div className="dropdown">
        <button className="btn btn-primary" onClick={() => toggle('open')}>＋ 열기 ▾</button>
        <div className={`dropdown-menu${active === 'open' ? ' open' : ''}`}>
          <button className="btn" onClick={() => run(onFileOpen)}>📁 파일 열기…</button>
          <button className="btn" onClick={() => run(onPaste)}>📋 마크다운 붙여넣기…</button>
          <button className="btn" onClick={() => run(onClipboard)}>📎 클립보드에서</button>
        </div>
      </div>

      <div className="header-spacer" />

      {/* 내보내기 */}
      <div className="dropdown">
        <button className="btn" onClick={() => toggle('export')}>내보내기 ▾</button>
        <div className={`dropdown-menu${active === 'export' ? ' open' : ''}`}>
          <button className="btn" onClick={() => run(onPrint)}>🖨️ 인쇄</button>
          <button className="btn" onClick={() => run(onExportPDF)}>📄 PDF 내보내기</button>
          <button className="btn" onClick={() => run(onExportPNG)}>🖼️ PNG 내보내기</button>
          <button className="btn" onClick={() => run(onCopyMarkdown)}>📋 마크다운 복사</button>
          <button className="btn" onClick={() => run(onCopyLink)}>🔗 링크 복사</button>
        </div>
      </div>

      <div className="divider" />
      <button className="btn" onClick={onTocToggle}>≡ 목차</button>
      <button className="btn" onClick={onTheme}>{isDark ? '🌙 다크' : '☀️ 라이트'}</button>
    </header>
  );
}
