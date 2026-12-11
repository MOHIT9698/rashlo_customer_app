// react-native-maps has no web build, so it is only loaded on iOS / Android.
// In the browser the WebMap stand-in (a placeholder tile with the same API) is used.
import { Platform } from 'react-native';
import type RNMapView from 'react-native-maps';

import * as WebMap from './WebMap';

export type { Region } from 'react-native-maps';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const maps = Platform.OS === 'web' ? WebMap : require('react-native-maps');

const MapView = maps.default as typeof RNMapView;
type MapView = RNMapView;
export const Marker = maps.Marker as typeof import('react-native-maps').Marker;
export default MapView;
