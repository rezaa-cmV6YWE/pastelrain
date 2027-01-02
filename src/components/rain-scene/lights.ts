import { pastel } from './pastel'

/** The pastel's own light: added to the sky, the milky colour itself only turns it grey. */
function glow(hex: string) {
  const channels = [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16))
  return `rgb(${channels.map((c) => Math.round((c * c) / 255)).join(', ')})`
}
const pink = glow(pastel.pink)
const lilac = glow(pastel.lilac)
const mint = glow(pastel.mint)
const butter = glow(pastel.butter)
const sky = glow(pastel.sky)

/**
 * Far lights out of focus, gathered around About's word: centre as a part of the screen, radius as a
 * part of its height. The larger, the softer: `edge` is where, from its centre, one starts to fade.
 */
export const lights = [
  // washes
  { x: 0.84, y: 0.2, r: 0.36, colour: pink, alpha: 0.2 },
  { x: 0.68, y: 0.88, r: 0.34, colour: butter, alpha: 0.15 },
  { x: 0.97, y: 0.74, r: 0.32, colour: lilac, alpha: 0.24 },
  { x: 0.57, y: 0.12, r: 0.28, colour: sky, alpha: 0.16 },
  { x: 0.8, y: 0.58, r: 0.22, colour: mint, alpha: 0.1 },
  // lamps
  { x: 0.645, y: 0.13, r: 0.055, colour: butter, alpha: 0.2 },
  { x: 0.7, y: 0.19, r: 0.075, colour: pink, alpha: 0.18 },
  { x: 0.595, y: 0.2, r: 0.032, colour: mint, alpha: 0.24 },
  { x: 0.965, y: 0.31, r: 0.06, colour: butter, alpha: 0.18 },
  { x: 0.958, y: 0.47, r: 0.034, colour: mint, alpha: 0.24 },
  { x: 0.625, y: 0.84, r: 0.068, colour: pink, alpha: 0.2 },
  { x: 0.685, y: 0.92, r: 0.042, colour: butter, alpha: 0.26 },
  { x: 0.79, y: 0.86, r: 0.06, colour: lilac, alpha: 0.28 },
  { x: 0.935, y: 0.9, r: 0.05, colour: sky, alpha: 0.26 },
  { x: 0.53, y: 0.93, r: 0.028, colour: lilac, alpha: 0.26 },
  // behind the slip
  { x: 0.575, y: 0.36, r: 0.06, colour: butter, alpha: 0.26 },
  { x: 0.64, y: 0.41, r: 0.075, colour: lilac, alpha: 0.32 },
  { x: 0.675, y: 0.325, r: 0.04, colour: mint, alpha: 0.32 },
  { x: 0.735, y: 0.4, r: 0.05, colour: pink, alpha: 0.26 },
  { x: 0.04, y: 0.15, r: 0.055, colour: lilac, alpha: 0.2 },
  { x: 0.085, y: 0.09, r: 0.028, colour: butter, alpha: 0.18 },
].map((light) => ({ ...light, edge: light.r > 0.2 ? 0 : 0.78 }))

/** The same as a CSS background, to be blended with `plus-lighter`, for the still. */
export const lightsBackground = lights
  .map(({ x, y, r, edge, colour, alpha }) => {
    const disc = `color-mix(in srgb, ${colour} ${Math.round(alpha * 100)}%, transparent)`
    return `radial-gradient(circle at ${x * 100}cqw ${y * 100}cqh, ${disc} ${(r * edge * 100).toFixed(1)}cqh, transparent ${r * 100}cqh)`
  })
  .join(', ')
