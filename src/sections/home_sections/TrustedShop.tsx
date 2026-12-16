
import { Colors, typography } from '@/constants/theme';
import { useShop } from '@/context/ShopContext';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

const TrustedShop = () => {
  const { trustedShop } = useShop();
  const router = useRouter();

  const handleChangeShop = () => {
    router.push('/customer/tabs/shops');
  };

  if (!trustedShop) {
    return (
      <Pressable
        style={styles.emptyCard}
        onPress={handleChangeShop}
      >
        <View style={styles.iconContainer}>
          <Ionicons
            name="storefront-outline"
            size={28}
            color={Colors.primary}
          />
        </View>

        <View style={styles.info}>
          <Text style={styles.store}>
            No trusted shop selected
          </Text>
          <Text style={styles.address}>
            Choose a nearby shop to get started.
          </Text>
        </View>

        <Ionicons
          name="chevron-forward"
          size={20}
          color={Colors.primary}
        />
      </Pressable>
    );
  }

  const isAvailable =
    trustedShop.is_active && trustedShop.open_now;

  return (
    <View style={styles.main}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Ionicons
            name="heart"
            size={15}
            color={Colors.primary}
          />
          <Text style={styles.heading}>
            YOUR TRUSTED SHOP
          </Text>
        </View>

        {trustedShop.verified && (
          <View style={styles.verifiedBadge}>
            <Ionicons
              name="checkmark-circle"
              size={13}
              color="#16834A"
            />
            <Text style={styles.verifiedText}>
              Verified
            </Text>
          </View>
        )}
      </View>

      {/* Shop Information */}
      <View style={styles.shopInfo}>
        <View style={styles.iconContainer}>
          <Ionicons
            name="storefront"
            size={30}
            color={Colors.primary}
          />
        </View>

        <View style={styles.info}>
          <Text
            style={styles.store}
            numberOfLines={1}
          >
            {trustedShop.name}
          </Text>

          <View style={styles.addressRow}>
            <Ionicons
              name="location-outline"
              size={15}
              color={Colors.textSecondary}
            />
            <Text
              style={styles.address}
              numberOfLines={2}
            >
              {trustedShop.full_address || 'Address not available'}
            </Text>
          </View>

          {/* Availability */}
          <View style={styles.statusRow}>
            <View
              style={[
                styles.statusDot,
                {
                  backgroundColor: isAvailable
                    ? '#16A34A'
                    : '#DC6B35',
                },
              ]}
            />

            <Text
              style={[
                styles.statusText,
                {
                  color: isAvailable
                    ? '#16834A'
                    : '#C46B36',
                },
              ]}
            >
              {isAvailable
                ? 'Open now'
                : trustedShop.is_active
                  ? 'Currently closed'
                  : 'Unavailable'}
            </Text>

            {trustedShop.delivery_radius_km && (
              <>
                <View style={styles.separator} />
                <Ionicons
                  name="bicycle-outline"
                  size={14}
                  color={Colors.textSecondary}
                />
                <Text style={styles.deliveryText}>
                  {trustedShop.delivery_radius_km} km delivery
                </Text>
              </>
            )}
          </View>
        </View>
      </View>

      {/* Change Shop Action */}
      <View style={styles.divider} />

      <Pressable
        style={({ pressed }) => [
          styles.changeButton,
          pressed && styles.pressed,
        ]}
        onPress={handleChangeShop}
        android_ripple={{ color: '#FCE5DB' }}
        accessibilityRole="button"
        accessibilityLabel="Change trusted shop"
      >
        <Text style={styles.footerText}>
          Your regular grocery partner
        </Text>

        <View style={styles.changeAction}>
          <Text style={styles.changeText}>
            Change shop
          </Text>
          <Ionicons
            name="chevron-forward"
            size={17}
            color={Colors.primary}
          />
        </View>
      </Pressable>
    </View>
  );
};

export default TrustedShop;

const styles = StyleSheet.create({
  main: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    marginTop: 12,
    marginHorizontal: 20,
    borderWidth: 1,
    borderColor: '#F2E7E2',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 5,
  },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },

  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },

  heading: {
    fontSize: 11,
    letterSpacing: 0.8,
    color: Colors.textSecondary,
    fontFamily: typography.bold,
  },

  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#EAF7EF',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 20,
  },

  verifiedText: {
    color: '#16834A',
    fontSize: 10,
    fontFamily: typography.semibold,
  },

  shopInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },

  iconContainer: {
    height: 56,
    width: 56,
    borderRadius: 12,
    backgroundColor: '#FFF0E9',
    alignItems: 'center',
    justifyContent: 'center',
  },

  info: {
    flex: 1,
    gap: 5,
  },

  store: {
    color: Colors.textPrimary,
    fontSize: 17,
    fontFamily: typography.bold,
  },

  addressRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 4,
  },

  address: {
    flex: 1,
    color: Colors.textSecondary,
    fontSize: 12,
    fontFamily: typography.regular,
    lineHeight: 17,
  },

  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexWrap: 'wrap',
    marginTop: 2,
  },

  statusDot: {
    height: 7,
    width: 7,
    borderRadius: 4,
  },

  statusText: {
    fontSize: 11,
    fontFamily: typography.semibold,
  },

  separator: {
    width: 1,
    height: 12,
    backgroundColor: '#DDDDDD',
    marginHorizontal: 3,
  },

  deliveryText: {
    color: Colors.textSecondary,
    fontSize: 11,
    fontFamily: typography.medium,
  },

  divider: {
    height: 1,
    backgroundColor: '#F0F0F0',
    marginVertical: 12,
  },

  changeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 28,
  },

  footerText: {
    color: Colors.textSecondary,
    fontSize: 11,
    fontFamily: typography.regular,
  },

  changeAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },

  changeText: {
    color: Colors.primary,
    fontSize: 12,
    fontFamily: typography.bold,
  },

  pressed: {
    opacity: 0.65,
  },

  emptyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    padding: 14,
    marginTop: 12,
    marginHorizontal: 20,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#F2E7E2',
  },
});
