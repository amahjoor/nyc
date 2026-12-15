import { solveDeck } from './transport-surfaces.js';

// Round once at the precision of the rendered vertex buffer. The rim keys
// and indices remain exact. SharedArrayBuffer and cross-origin isolation
// aren't needed to send the four large arrays back to the street.
self.onmessage = ({ data: { ticket, feature } }) => {
  const deck = solveDeck(feature);
  if (!deck) return self.postMessage({ ticket, survey: null });
  const X = Float32Array.from(deck.X), Y = Float32Array.from(deck.Y), Z = Float32Array.from(deck.Z);
  const triangles = Uint32Array.from(deck.triangles);
  self.postMessage({ ticket, survey: { X, Y, Z, triangles, boundary: deck.boundary } },
    [X.buffer, Y.buffer, Z.buffer, triangles.buffer]);
};
