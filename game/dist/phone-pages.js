// These public app categories are the entire handset protocol. Never send
// a DOM string, photo, contact, map point or the contents of an input.
export const pages=Object.freeze(['','home','settings','work','messages','camera','rides','homes','autos','stocks','contacts','bank','maps','gallery','call']);
export const phonePage=app=>Math.max(0,pages.indexOf(app));
export const validPhone=id=>Number.isInteger(id) && id>0 && id<pages.length;
