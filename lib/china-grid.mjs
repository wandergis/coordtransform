/**
 * ESM entry for the optional point-in-China grid module.
 * The implementation and embedded grid data live in `china-grid.js` so browser
 * `<script>` users can load one file without a build step.
 */
import chinaGrid from './china-grid.js';

export const isInChina = chinaGrid.isInChina;
export const contains = chinaGrid.contains;
export const isOutOfChina = chinaGrid.isOutOfChina;
export const getGridInfo = chinaGrid.getGridInfo;

export default chinaGrid;
