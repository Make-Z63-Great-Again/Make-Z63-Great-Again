// 长文档的目录。没有这个文件，内容照样完整。
{
  // ── 长文档的目录 ──
  const doc = document.querySelector('[data-doc]');
  const heads = doc ? [...doc.querySelectorAll(':scope > .prose h2[id]')] : [];
  if (heads.length >= 3) {
    const toc = document.createElement('nav');
    toc.className = 'toc';
    toc.setAttribute('aria-label', '本页目录');
    const list = toc.appendChild(document.createElement('ol'));
    const links = heads.map((head) => {
      const link = document.createElement('a');
      link.href = `#${encodeURIComponent(head.id)}`;
      link.textContent = head.textContent;
      list.appendChild(document.createElement('li')).append(link);
      return link;
    });
    doc.append(toc);
    const mark = () => {
      const now = Math.max(0, heads.findLastIndex((head) => head.getBoundingClientRect().top < innerHeight * 0.35));
      links.forEach((link, i) => (i === now ? link.setAttribute('aria-current', 'true') : link.removeAttribute('aria-current')));
    };
    addEventListener('scroll', mark, { passive: true });
    mark();
  }
}
