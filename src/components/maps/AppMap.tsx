import { Platform } from 'react-native';
import type RNMapView from 'react-native-maps';

import * as WebMap from './WebMap';

export type { Region } from 'react-native-maps';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const maps = Platform.OS === 'web' ? WebMap : require('react-native-maps');

const MapView = maps.default as typeof RNMapView;
type MapView = RNMapView;

export const Marker = maps.Marker as typeof import('react-native-maps').Marker;

// Falls back to a no-op component if the platform's map module has no Polyline (e.g. web)
const NoopPolyline = () => null;
export const Polyline = (maps.Polyline ?? NoopPolyline) as typeof import('react-native-maps').Polyline;

export default MapView;