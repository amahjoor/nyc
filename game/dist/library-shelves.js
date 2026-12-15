// Keep this in print order. The full catalog and the texts themselves
// are loaded only after a reader picks up a book.
export const bindings=[
  ['washington','Washington Square'],
  ['gatsby','The Great Gatsby'],
  ['innocence','The Age of Innocence'],
  ['time','The Time Machine'],
  ['alice','Alice’s Adventures in Wonderland'],
  ['jekyll','The Strange Case of Dr. Jekyll and Mr. Hyde'],
  ['holmes','The Adventures of Sherlock Holmes'],
  ['douglass','Narrative of the Life of Frederick Douglass']
].map(([id,title])=>({id,title}));

// Texture coordinates include a small bleed for mipmaps.
const area=(x,y,w,h)=>[(x+4)/2048,1-(y+h-4)/1024,(x+w-4)/2048,1-(y+4)/1024];
export const jackets=bindings.map((_,i)=>area(i*256,0,256,400));
export const spines=Array.from({length:64},(_,i)=>area((i%32)*64,400+(i>>5)*312,64,312));
