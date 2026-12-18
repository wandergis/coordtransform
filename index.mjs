/**
 * ESM entry point. The implementation lives in the UMD/CommonJS file
 * `index.js` so browser `<script>` users keep working without a build step.
 */
import coordtransform from './index.js';

export const bd09togcj02 = coordtransform.bd09togcj02;
export const gcj02tobd09 = coordtransform.gcj02tobd09;
export const wgs84togcj02 = coordtransform.wgs84togcj02;
export const gcj02towgs84Approx = coordtransform.gcj02towgs84Approx;
export const gcj02towgs84Iterative = coordtransform.gcj02towgs84Iterative;
export const gcj02towgs84 = coordtransform.gcj02towgs84;
export const gcj02towgs84Exact = coordtransform.gcj02towgs84Exact;
export const wgs84tobd09 = coordtransform.wgs84tobd09;
export const bd09towgs84 = coordtransform.bd09towgs84;
export const out_of_china = coordtransform.out_of_china;
export const isInChina = coordtransform.isInChina;
export const contains = coordtransform.contains;
export const isOutOfChina = coordtransform.isOutOfChina;
export const getGridInfo = coordtransform.getGridInfo;
export const constants = coordtransform.constants;

export default coordtransform;
