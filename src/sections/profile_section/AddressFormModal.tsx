
import { AddressLabel } from '@/context/ProfileContext';
import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from 'react-native';

import * as Location from 'expo-location';
import MapView, { Marker, Region } from '@/components/maps/AppMap';
import GradientFill from '@/components/common_ui/GradientFill';

export interface AddressFormValues {
  label: AddressLabel;
  text: string;
  is_default?: boolean;
  latitude?: number;
  longitude?: number;
}

interface AddressFormModalProps {
  visible: boolean;
  mode: 'add' | 'edit';
  initialValues?: AddressFormValues;
  onClose: () => void;
  onSave: (values: AddressFormValues) => void;
}

const LABELS: {
  value: AddressLabel;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  { value: 'Home', icon: 'home-outline' },
  { value: 'Work', icon: 'briefcase-outline' },
  { value: 'Other', icon: 'location-outline' },
];

const MIN_ADDRESS_LENGTH = 3;

const DEFAULT_REGION: Region = {
  latitude: 22.9734,
  longitude: 78.6569,
  latitudeDelta: 15,
  longitudeDelta: 15,
};

export default function AddressFormModal({
  visible,
  mode,
  initialValues,
  onClose,
  onSave,
}: AddressFormModalProps) {
  const [label, setLabel] = useState<AddressLabel>('Home');
  const [text, setText] = useState('');

  const [region, setRegion] = useState<Region>(DEFAULT_REGION);

  const [selectedLocation, setSelectedLocation] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);

  const [locationLoading, setLocationLoading] = useState(false);

  useEffect(() => {
    if (visible) {
      setLabel(initialValues?.label ?? 'Home');
      setText(initialValues?.text ?? '');

      if (
        initialValues?.latitude != null &&
        initialValues?.longitude != null
      ) {
        const location = {
          latitude: initialValues.latitude,
          longitude: initialValues.longitude,
        };

        setSelectedLocation(location);
        setRegion({
          ...location,
          latitudeDelta: 0.005,
          longitudeDelta: 0.005,
        });
      } else {
        setSelectedLocation(null);
        setRegion(DEFAULT_REGION);
      }
    }
  }, [visible, initialValues]);

  const trimmed = text.trim();
  const isValid = trimmed.length >= MIN_ADDRESS_LENGTH;

  // Select a location by tapping on the map
  const handleMapPress = (event: any) => {
    const coordinate = event.nativeEvent.coordinate;

    setSelectedLocation({
      latitude: coordinate.latitude,
      longitude: coordinate.longitude,
    });
  };

  // Get the customer's current location
  const getCurrentLocation = async () => {
    try {
      setLocationLoading(true);

      const { status } =
        await Location.requestForegroundPermissionsAsync();

      if (status !== 'granted') {
        return;
      }

      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      const coordinates = {
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
      };

      setSelectedLocation(coordinates);

      setRegion({
        ...coordinates,
        latitudeDelta: 0.005,
        longitudeDelta: 0.005,
      });
    } catch (error) {
      console.error('Location error:', error);
    } finally {
      setLocationLoading(false);
    }
  };

  const handleSave = () => {
    if (!isValid || !selectedLocation) return;

    onSave({
      label,
      text: trimmed,
      latitude: selectedLocation.latitude,
      longitude: selectedLocation.longitude,
      is_default: initialValues?.is_default,
    });
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={styles.backdrop} />
      </TouchableWithoutFeedback>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.sheetWrap}
      >
        <View style={styles.sheet}>
          <View style={styles.handle} />

          <View style={styles.headerRow}>
            <Text style={styles.title}>
              {mode === 'add' ? 'Add address' : 'Edit address'}
            </Text>

            <TouchableOpacity
              onPress={onClose}
              hitSlop={{
                top: 10,
                bottom: 10,
                left: 10,
                right: 10,
              }}
            >
              <Ionicons name="close" size={22} color="#1A1A1A" />
            </TouchableOpacity>
          </View>

          <Text style={styles.label}>Save as</Text>

          <View style={styles.labelRow}>
            {LABELS.map((item) => {
              const active = item.value === label;

              return (
                <TouchableOpacity
                  key={item.value}
                  style={[
                    styles.labelChip,
                    active && styles.labelChipActive,
                  ]}
                  onPress={() => setLabel(item.value)}
                  activeOpacity={0.8}
                >{active && <GradientFill />}
                  <Ionicons
                    name={item.icon}
                    size={15}
                    color={active ? '#FFFFFF' : '#F4511E'}
                  />

                  <Text
                    style={[
                      styles.labelChipText,
                      active && { color: '#FFFFFF' },
                    ]}
                  >
                    {item.value}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={styles.label}>Full address</Text>

          <TextInput
            style={[styles.input, styles.multiline]}
            value={text}
            onChangeText={setText}
            placeholder="House no., street, area, city"
            placeholderTextColor="#B0B0B0"
            multiline
            textAlignVertical="top"
            maxLength={200}
          />

          {text.length > 0 && !isValid ? (
            <Text style={styles.errorText}>
              Please enter a fuller address so the shop can find you.
            </Text>
          ) : (
            <Text style={styles.hintText}>
              We use this to find shops that deliver to you.
            </Text>
          )}

          {/* Map location picker */}
          <View style={styles.mapHeader}>
            <Text style={styles.label}>Select map location</Text>

            <TouchableOpacity
              style={styles.currentLocationButton}
              onPress={getCurrentLocation}
              disabled={locationLoading}
            >
              {locationLoading ? (
                <ActivityIndicator size="small" color="#F4511E" />
              ) : (
                <Ionicons
                  name="locate"
                  size={15}
                  color="#F4511E"
                />
              )}

              <Text style={styles.currentLocationText}>
                My location
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.mapContainer}>
            <MapView
              style={styles.map}
              region={region}
              onRegionChangeComplete={setRegion}
              onPress={handleMapPress}
            >
              {selectedLocation && (
                <Marker
                  coordinate={selectedLocation}
                  draggable
                  onDragEnd={(event) =>
                    setSelectedLocation(event.nativeEvent.coordinate)
                  }
                />
              )}
            </MapView>

            {!selectedLocation && (
              <View style={styles.mapInstruction}>
                <Text style={styles.mapInstructionText}>
                  Tap on the map to select your location
                </Text>
              </View>
            )}
          </View>

          {selectedLocation ? (
            <View style={styles.coordinateContainer}>
              <Ionicons
                name="location"
                size={16}
                color="#F4511E"
              />

              <Text style={styles.coordinateText}>
                {selectedLocation.latitude.toFixed(6)},{' '}
                {selectedLocation.longitude.toFixed(6)}
              </Text>
            </View>
          ) : (
            <Text style={styles.errorText}>
              Please select your location on the map.
            </Text>
          )}

          <TouchableOpacity
            style={[
              styles.saveButton,
              (!isValid || !selectedLocation) &&
                styles.saveButtonDisabled,
            ]}
            activeOpacity={0.85}
            disabled={!isValid || !selectedLocation}
            onPress={handleSave}
          >{(isValid && selectedLocation) && <GradientFill />}
            <Text style={styles.saveButtonText}>
              {mode === 'add' ? 'Save Address' : 'Save Changes'}
            </Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.35)',
  },

  sheetWrap: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
  },

  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 28,
  },

  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#E0E0E0',
    alignSelf: 'center',
    marginBottom: 14,
  },

  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  title: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1A1A1A',
  },

  label: {
    fontSize: 12,
    fontWeight: '600',
    color: '#8A8A8A',
    marginTop: 16,
    marginBottom: 8,
  },

  labelRow: {
    flexDirection: 'row',
    gap: 8,
  },

  labelChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#E7F5E6',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },

  labelChipActive: { overflow: 'hidden',
    backgroundColor: '#F4511E',
  },

  labelChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#F4511E',
  },

  input: {
    backgroundColor: '#F6F7F9',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: '#1A1A1A',
  },

  multiline: {
    minHeight: 75,
  },

  errorText: {
    fontSize: 11,
    color: '#E03C31',
    marginTop: 6,
  },

  hintText: {
    fontSize: 11,
    color: '#8A8A8A',
    marginTop: 6,
  },

  mapHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  currentLocationButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 10,
  },

  currentLocationText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#F4511E',
  },

  mapContainer: {
    height: 190,
    borderRadius: 14,
    overflow: 'hidden',
    position: 'relative',
  },

  map: {
    flex: 1,
  },

  mapInstruction: {
    position: 'absolute',
    bottom: 10,
    alignSelf: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    elevation: 3,
  },

  mapInstructionText: {
    fontSize: 11,
    color: '#444444',
    fontWeight: '600',
  },

  coordinateContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
  },

  coordinateText: {
    fontSize: 11,
    color: '#666666',
  },

  saveButton: { overflow: 'hidden',
    backgroundColor: '#F4511E',
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 18,
  },

  saveButtonDisabled: {
    backgroundColor: '#B9D8BB',
  },

  saveButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
});
