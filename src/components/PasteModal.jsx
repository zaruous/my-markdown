import { useRef } from 'react';

export default function PasteModal({ isOpen, onClose, onSubmit }) {
  const textareaRef = useRef(null);

  if (!isOpen) return null;

  const handleSubmit = () => {
    const text = textareaRef.current?.value || '';
    if (text.trim()) onSubmit(text);
  };

  return (
    <div className="modal-bg open" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal">
        <h3>📋 마크다운 붙여넣기</h3>
        <textarea
          ref={textareaRef}
          placeholder="여기에 마크다운을 붙여넣으세요…"
          autoFocus
        />
        <div className="modal-actions">
          <button className="btn" onClick={onClose}>취소</button>
          <button className="btn btn-primary" onClick={handleSubmit}>렌더링</button>
        </div>
      </div>
    </div>
  );
}
