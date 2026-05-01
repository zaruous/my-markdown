export default function TocPanel({ items, activeId, visible, onItemClick }) {
  const handleClick = (e, item) => {
    e.preventDefault();
    document.getElementById(item.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    onItemClick(item.id);
  };

  return (
    <nav className={`toc-panel${visible ? '' : ' hidden'}`}>
      <div className="toc-title">목차</div>
      <ul className="toc-list">
        {items.map((item) => (
          <li key={item.id} className="toc-item">
            <a
              href={'#' + item.id}
              className={`toc-link${activeId === item.id ? ' active' : ''}`}
              data-level={item.level}
              onClick={(e) => handleClick(e, item)}
            >
              {item.text}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
