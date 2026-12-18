import coordtransform, {
  bd09togcj02,
  bd09towgs84,
  constants,
  gcj02tobd09,
  gcj02towgs84Approx,
  gcj02towgs84Iterative,
  gcj02towgs84,
  gcj02towgs84Exact,
  out_of_china,
  wgs84tobd09,
  wgs84togcj02,
  type Coordinate
} from 'coordtransform';
import chinaGrid, { isInChina, getGridInfo, type ChinaGridInfo } from 'coordtransform/china';

const fromFunction: Coordinate = wgs84togcj02(116.404, '39.915');
const fromDefault: Coordinate = coordtransform.wgs84togcj02(116.404, 39.915);
const bd: Coordinate = bd09togcj02(116.404, 39.915);
const gcj: Coordinate = gcj02tobd09(116.404, 39.915);
const oneStep: Coordinate = gcj02towgs84Approx(116.404, 39.915);
const exact: Coordinate = gcj02towgs84Iterative(116.404, 39.915, 10, 1e-9);
const legacyApprox: Coordinate = gcj02towgs84(116.404, 39.915);
const legacyExact: Coordinate = gcj02towgs84Exact(116.404, 39.915);
const wgsToBd: Coordinate = wgs84tobd09(116.404, 39.915);
const bdToWgs: Coordinate = bd09towgs84(116.404, 39.915);
const outside: boolean = out_of_china(0, 0);
const semiMajor: number = constants.KRASOVSKY_A;
const inChina: boolean = isInChina(116.404, 39.915);
const inChinaDefault: boolean = chinaGrid.contains(116.404, '39.915');
const gridInfo: ChinaGridInfo = getGridInfo();

void [
  fromFunction,
  fromDefault,
  bd,
  gcj,
  oneStep,
  exact,
  legacyApprox,
  legacyExact,
  wgsToBd,
  bdToWgs,
  outside,
  semiMajor,
  inChina,
  inChinaDefault,
  gridInfo
];
