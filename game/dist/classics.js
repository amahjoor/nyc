// Keep this in print order. The full catalog and the texts themselves
// are loaded only after a reader picks up a book.
export const classics=[
  ['washington','Washington Square','Henry James'],
  ['gatsby','The Great Gatsby','F. Scott Fitzgerald'],
  ['innocence','The Age of Innocence','Edith Wharton'],
  ['time','The Time Machine','H. G. Wells'],
  ['alice','Alice’s Adventures in Wonderland','Lewis Carroll'],
  ['jekyll','The Strange Case of Dr. Jekyll and Mr. Hyde','Robert Louis Stevenson'],
  ['holmes','The Adventures of Sherlock Holmes','Arthur Conan Doyle'],
  ['douglass','Narrative of the Life of Frederick Douglass','Frederick Douglass']
].map(([id,title,author])=>({id,title,author}));
export const bindings=classics.map(({id,title})=>({id,title}));

// Texture coordinates include a small bleed for mipmaps.
const area=(x,y,w,h)=>[(x+4)/2048,1-(y+h-4)/1024,(x+w-4)/2048,1-(y+4)/1024];
export const jackets=bindings.map((_,i)=>area(i*256,0,256,400));
export const spines=Array.from({length:64},(_,i)=>area((i%32)*64,400+(i>>5)*312,64,312));
