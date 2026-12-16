// The furniture models, once the housing catalogue has loaded them. Shops show a piece from the
// same shapes a home is built with, so they ask here instead of loading the file a second time.
let pack = null;
export const setFurniturePack = loaded => { pack = loaded; };
export const furniturePack = () => pack;
