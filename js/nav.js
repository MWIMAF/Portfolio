// Marks the section you are reading, in the sidebar on the home page and in the details rail on a project page.
function follow(links) {
  if (links.length < 2) return;
  const sections = links.map((a) => document.getElementById(a.hash.slice(1)));

  function mark() {
    const atEnd = innerHeight + scrollY >= document.documentElement.scrollHeight - 2;
    let current = -1;
    if (atEnd) {
      // The page cannot scroll further: trust the link that was clicked, else mark the last section.
      const i = links.findIndex((a) => a.hash === location.hash);
      const top = i < 0 ? -1 : sections[i].getBoundingClientRect().top;
      current = top >= 0 && top < innerHeight * 0.6 ? i : sections.length - 1;
    }
    if (!atEnd) sections.forEach((s, i) => { if (s && s.getBoundingClientRect().top <= innerHeight * 0.25) current = i; });
    links.forEach((a, i) => (i === current ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
  }

  addEventListener('scroll', mark, { passive: true });
  addEventListener('resize', mark);
  addEventListener('hashchange', mark);
  mark();
}

follow([...document.querySelectorAll('.nav__link[href^="#"]')]);
follow([...document.querySelectorAll('.rail__toc a')]);
