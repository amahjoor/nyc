// What is happening in the lobby, a few lines at a time above the radar: who came and went,
// who was wasted, who took the helicopter. A line is tinted like its player on the map and
// goes away by itself.
const LINES = 5, LIFE = 9000, FADE = 600;

export function createFeed(list, fallback = () => {}) {
  const lines = [];
  function drop(line) {
    const at = lines.indexOf(line);
    if (at < 0) return;
    lines.splice(at, 1); clearTimeout(line.timer); line.item.remove();
  }
  return {
    /** The lines now shown, oldest first. */
    get lines() { return lines.map(line => line.text); },
    add(text, colour = '#fff4de') {
      // A page without the list still says it, in the middle of the screen.
      if (!list) { fallback(text); return; }
      const item = list.ownerDocument.createElement('li');
      item.textContent = text; item.style.setProperty('--feed', colour);
      list.append(item);
      const line = { text, item };
      lines.push(line);
      if (lines.length > LINES) drop(lines[0]);
      line.timer = setTimeout(() => { item.className = 'leaving'; line.timer = setTimeout(() => drop(line), FADE); }, LIFE);
    },
    clear() { for (const line of [...lines]) drop(line); },
  };
}
