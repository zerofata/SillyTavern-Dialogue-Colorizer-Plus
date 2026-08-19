import "./Vibrant.min.js";
import { waitForImage } from "./utils.js";

/** @type {VibrantConstructor} */
export const Vibrant = window["Vibrant"];

/**
 * Creates a Vibrant object from the given image.
 * 
 * @param {HTMLImageElement} image
 * @returns {Promise<VibrantObj>}
 */
export async function getImageVibrant(image) {
    const loadedImage = await waitForImage(image);
    return new Vibrant(loadedImage, 96, 6);
}

const SWATCH_KEYS = ["Vibrant", "LightVibrant", "DarkVibrant", "Muted", "LightMuted", "DarkMuted"];

/**
 * Returns whether the given HSL color reads as a skin/beige tone.
 * Only the red->orange->yellow hue band counts, and only when it also looks
 * like flesh (not too grey = background, not too dark/red = hair, not too bright).
 * 
 * @param {number} h Hue (0-1).
 * @param {number} s Saturation (0-1).
 * @param {number} l Lightness (0-1).
 * @returns {boolean}
 */
function isSkinTone(h, s, l) {
    if (h > 0.14) return false;
    return s >= 0.08 && s <= 0.62 && l >= 0.30;
}

/**
 * Scores a swatch by how well it captures the image's identity:
 * vivid, readable on a dark UI, actually present in the image, and not the
 * ubiquitous skin tone that makes every avatar collapse to the same tan.
 * 
 * @param {VibrantSwatch} swatch 
 * @returns {number}
 */
function scoreSwatch(swatch) {
    const [h, s, l] = swatch.getHsl();
    const population = swatch.getPopulation();

    // Prefer colors that are readable against SillyTavern's dark background.
    let luma;
    if (l >= 0.55 && l <= 0.72) {
        luma = 1;
    } else if (l < 0.55) {
        luma = Math.max(0, 0.75 - (0.55 - l));
    } else {
        luma = Math.max(0, 1 - (l - 0.72) * 2);
    }

    // Saturation is the identity signal; discount skin tones heavily.
    let sat = Math.min(1, Math.max(0, s));
    if (isSkinTone(h, s, l)) {
        sat *= 0.35;
    }

    // Prefer colors that actually occur in the image over tiny/synthesized samples.
    const popScore = population > 0 ? Math.min(1, Math.log10(population + 1) / 4) : 0;

    return sat * 2.5 + luma * 1.0 + popScore * 0.4;
}

/**
 * Picks the swatch that best represents the image by choosing the most
 * distinctive/vivid color rather than always defaulting to "Vibrant" (which
 * for most anime-style avatars is just the character's skin).
 * 
 * @param {VibrantSwatches} swatchesObject 
 * @returns {VibrantSwatch?}
 */
export function getMostVividSwatch(swatchesObject) {
    let bestSwatch = null;
    let bestScore = -Infinity;

    for (const key of SWATCH_KEYS) {
        const swatch = swatchesObject[key];
        if (!swatch) {
            continue;
        }

        const score = scoreSwatch(swatch);
        if (score > bestScore) {
            bestScore = score;
            bestSwatch = swatch;
        }
    }

    return bestSwatch;
}