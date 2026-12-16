import BrandBadge from '@/components/common_ui/BrandBadge';
import { itemImages } from '@/constants/itemImages';
import { Colors, typography } from '@/constants/theme';
import { goBack } from '@/utils/navigation';
import StepProgress from '@/components/stepper_progress/StepperProgress';
import { CategoryItem, getCategoryById } from '@/constants/Rashancategories';
import { useCart } from '@/context/CartContext';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import {
  Image,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import Animated, { FadeInRight, FadeOutLeft } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import GradientFill from '@/components/common_ui/GradientFill';

type StepKey = 'type' | 'brand' | 'quantity' | 'confirm';

export default function AddItemFlow() {
  const { categoryId, itemId } = useLocalSearchParams<{ categoryId: string; itemId?: string }>();
  const router = useRouter();
  const { addToCart } = useCart();

  const category = getCategoryById(categoryId);

  // All selection state lives only in this component. Because this screen
  // is presented as a modal route, navigating away (cancel, swipe-down,
  // hardware back) unmounts it entirely — so there's nothing to manually
  // "reset". Reopening the flow always starts fresh by design.
  // If we arrived from search or a popular chip, an item is already chosen,
  // so skip the item list and start at brand (or quantity for unbranded items).
  const preselected =
    category && itemId ? category.items.find((i) => i.id === itemId) ?? null : null;
  const preselectedHasBrand = !!(preselected?.hasBrandOptions && preselected.commonBrands?.length);

  const [step, setStep] = useState<StepKey>(
    preselected ? (preselectedHasBrand ? 'brand' : 'quantity') : 'type'
  );
  const [selectedItem, setSelectedItem] = useState<CategoryItem | null>(preselected);
  const [typeSearch, setTypeSearch] = useState('');
  const [selectedBrand, setSelectedBrand] = useState<string | null>(null);
  const [brandIsCustom, setBrandIsCustom] = useState(false);
  const [brandSearch, setBrandSearch] = useState('');
  const [selectedQuantity, setSelectedQuantity] = useState<string | null>(null);

  // Real-world guard: an item might be flagged hasBrandOptions but have an
  // empty/missing brand list (bad data upstream) — don't let that break the flow.
  const itemHasBrandStep = !!(
    selectedItem?.hasBrandOptions && selectedItem.commonBrands?.length
  );

  const totalSteps = itemHasBrandStep ? 4 : 3;

  function getStepNumber(): number {
    switch (step) {
      case 'type':
        return 1;
      case 'brand':
        return 2;
      case 'quantity':
        return itemHasBrandStep ? 3 : 2;
      case 'confirm':
        return itemHasBrandStep ? 4 : 3;
    }
  }

  if (!category) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <Text style={styles.notFound}>Category not found.</Text>
      </SafeAreaView>
    );
  }

  const typeQuery = typeSearch.trim().toLowerCase();
  const filteredItems = typeQuery
    ? category.items.filter(
        (i) =>
          i.name.toLowerCase().includes(typeQuery) ||
          i.hindiName?.toLowerCase().includes(typeQuery) ||
          i.commonBrands?.some((b) => b.toLowerCase().includes(typeQuery))
      )
    : category.items;

  function handleSelectType(item: CategoryItem) {
    setSelectedItem(item);
    setSelectedBrand(null);
    setBrandIsCustom(false);
    setSelectedQuantity(null);
    const hasBrand = item.hasBrandOptions && !!item.commonBrands?.length;
    setStep(hasBrand ? 'brand' : 'quantity');
  }

  // brand: a listed brand, a typed one (custom), or null for "any brand is fine"
  function handleSelectBrand(brand: string | null, custom = false) {
    setSelectedBrand(brand);
    setBrandIsCustom(custom);
    setBrandSearch('');
    setStep('quantity');
  }

  function handleSelectQuantity(qty: string) {
    setSelectedQuantity(qty);
    setStep('confirm');
  }

  function handleBack() {
    if (step === 'type') {
      goBack(router); // cancels the whole flow, modal unmounts, state is gone
      return;
    }
    if (step === 'brand') {
      setStep('type');
      return;
    }
    if (step === 'quantity') {
      setStep(itemHasBrandStep ? 'brand' : 'type');
      return;
    }
    if (step === 'confirm') {
      setStep('quantity');
    }
  }

  function handleConfirmAdd() {
    if (!selectedItem || !selectedQuantity) return; // guard: shouldn't happen, but don't add incomplete data
    addToCart({
      itemId: selectedItem.id,
      itemName: selectedItem.name,
      categoryId: category?.id ?? categoryId,
      brand: itemHasBrandStep ? selectedBrand ?? undefined : undefined,
      brandIsCustom: itemHasBrandStep && !!selectedBrand && brandIsCustom,
      quantity: selectedQuantity,
    });
    goBack(router); // closes modal, returns to category grid to add the next item fast
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={handleBack}
          style={styles.iconButton}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons name="arrow-back" size={24} color="#1A1A1A" />
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>{category.name}</Text>
        <TouchableOpacity
          onPress={() => goBack(router)}
          style={styles.iconButton}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons name="close" size={24} color="#1A1A1A" />
        </TouchableOpacity>
      </View>

      <StepProgress currentStep={getStepNumber()} totalSteps={totalSteps} />

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {step === 'type' && (
          <Animated.View entering={FadeInRight.duration(200)} exiting={FadeOutLeft.duration(150)}>
            <Text style={styles.stepTitle}>What kind of {category.name.toLowerCase()}?</Text>
            <Text style={styles.stepSubtitle}>Tap one to continue</Text>

            {category.items.length > 6 && (
              <View style={styles.typeSearchWrap}>
                <Ionicons name="search" size={16} color="#8A8A8A" />
                <TextInput
                  style={styles.typeSearchInput}
                  placeholder={`Search in ${category.name}`}
                  placeholderTextColor="#B0B0B0"
                  value={typeSearch}
                  onChangeText={setTypeSearch}
                  autoCorrect={false}
                />
                {typeSearch.length > 0 && (
                  <TouchableOpacity onPress={() => setTypeSearch('')}>
                    <Ionicons name="close-circle" size={16} color="#B0B0B0" />
                  </TouchableOpacity>
                )}
              </View>
            )}

            {category.items.length === 0 ? (
              <Text style={styles.emptyText}>
                No items set up in this category yet.
              </Text>
            ) : filteredItems.length === 0 ? (
              <Text style={styles.emptyText}>No match for "{typeSearch}" in {category.name}.</Text>
            ) : (
              filteredItems.map((item) => (
                <TouchableOpacity
                  key={item.id}
                  style={styles.optionCard}
                  activeOpacity={0.7}
                  onPress={() => handleSelectType(item)}
                >
                  {itemImages[item.id] || item.image ? (
                    <Image source={itemImages[item.id] ?? { uri: item.image }} style={styles.optionImage} />
                  ) : (
                    <Text style={styles.optionIcon}>{item.icon}</Text>
                  )}
                  <View style={{ flex: 1 }}>
                    <Text style={styles.optionTitle}>{item.name}</Text>
                    {item.hindiName && (
                      <Text style={styles.optionSubtitle}>{item.hindiName}</Text>
                    )}
                  </View>
                  {item.popular && (
                    <View style={styles.popularBadge}>
                      <Text style={styles.popularBadgeText}>Popular</Text>
                    </View>
                  )}
                  <Ionicons name="chevron-forward" size={18} color="#C4C4C4" />
                </TouchableOpacity>
              ))
            )}
          </Animated.View>
        )}

        {step === 'brand' && selectedItem && (
          <Animated.View entering={FadeInRight.duration(200)} exiting={FadeOutLeft.duration(150)}>
            <View style={styles.stepHead}>
              {itemImages[selectedItem.id] && <Image source={itemImages[selectedItem.id]} style={styles.stepHeadImage} />}
              <View style={{ flex: 1 }}>
                <Text style={styles.stepTitle}>Preferred brand?</Text>
                <Text style={styles.stepSubtitleTight}>For {selectedItem.name}</Text>
              </View>
            </View>

            <View style={styles.typeSearchWrap}>
              <Ionicons name="search" size={16} color={Colors.textSecondary} />
              <TextInput
                style={styles.typeSearchInput}
                placeholder="Search or type a brand"
                placeholderTextColor="#B0B0B0"
                value={brandSearch}
                onChangeText={setBrandSearch}
                autoCorrect={false}
                returnKeyType="done"
                maxLength={50}
                onSubmitEditing={() => brandSearch.trim() && handleSelectBrand(brandSearch.trim(), true)}
              />
              {brandSearch.length > 0 && (
                <TouchableOpacity onPress={() => setBrandSearch('')}>
                  <Ionicons name="close-circle" size={16} color="#B0B0B0" />
                </TouchableOpacity>
              )}
            </View>

            {(() => {
              const q = brandSearch.trim();
              const brands = (selectedItem.commonBrands ?? []).filter((b) =>
                b.toLowerCase().includes(q.toLowerCase())
              );
              const exact = brands.some((b) => b.toLowerCase() === q.toLowerCase());
              return (
                <>
                  <View style={styles.brandGrid}>
                    {brands.map((brand) => (
                      <TouchableOpacity
                        key={brand}
                        style={styles.brandCard}
                        activeOpacity={0.75}
                        onPress={() => handleSelectBrand(brand)}
                      >
                        <BrandBadge name={brand} size={44} />
                        <Text style={styles.brandName} numberOfLines={2}>{brand}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>

                  {q.length > 0 && !exact && (
                    <TouchableOpacity
                      style={styles.manualRow}
                      activeOpacity={0.75}
                      onPress={() => handleSelectBrand(q, true)}
                    >
                      <BrandBadge name={q} size={40} kind="custom" />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.manualTitle} numberOfLines={1}>Use "{q}"</Text>
                        <Text style={styles.manualSub}>Not in the list? The shop will look for it.</Text>
                      </View>
                      <Ionicons name="arrow-forward" size={18} color={Colors.primary} />
                    </TouchableOpacity>
                  )}

                  {q.length === 0 && (
                    <TouchableOpacity style={styles.anyBrand} activeOpacity={0.75} onPress={() => handleSelectBrand(null)}>
                      <Ionicons name="sparkles-outline" size={18} color={Colors.primary} />
                      <Text style={styles.anyBrandText}>Any brand is fine</Text>
                    </TouchableOpacity>
                  )}
                </>
              );
            })()}
          </Animated.View>
        )}

        {step === 'quantity' && selectedItem && (
          <Animated.View entering={FadeInRight.duration(200)} exiting={FadeOutLeft.duration(150)}>
            <Text style={styles.stepTitle}>How much do you need?</Text>
            <Text style={styles.stepSubtitle}>
              {selectedItem.name}
              {selectedBrand ? ` · ${selectedBrand}` : ''}
            </Text>

            <View style={styles.chipWrap}>
              {selectedItem.quantityOptions.map((qty) => (
                <TouchableOpacity
                  key={qty}
                  style={[
                    styles.chip,
                    qty === selectedItem.defaultQuantity && styles.chipRecommended,
                  ]}
                  activeOpacity={0.7}
                  onPress={() => handleSelectQuantity(qty)}
                >
                  <Text style={styles.chipText}>{qty}</Text>
                  {qty === selectedItem.defaultQuantity && (
                    <Text style={styles.chipRecommendedLabel}>Most common</Text>
                  )}
                </TouchableOpacity>
              ))}
            </View>
          </Animated.View>
        )}

        {step === 'confirm' && selectedItem && selectedQuantity && (
          <Animated.View entering={FadeInRight.duration(200)} exiting={FadeOutLeft.duration(150)}>
            <Text style={styles.stepTitle}>Confirm item</Text>
            <Text style={styles.stepSubtitle}>Check it once, then add it to your cart</Text>

            <View style={styles.confirmCard}>
              <View style={styles.confirmHero}>
                {itemImages[selectedItem.id] ? (
                  <Image source={itemImages[selectedItem.id]} style={styles.confirmImage} />
                ) : (
                  <Text style={{ fontSize: 44 }}>{selectedItem.icon}</Text>
                )}
                <View style={{ flex: 1 }}>
                  <Text style={styles.confirmName}>{selectedItem.name}</Text>
                  {selectedItem.hindiName ? <Text style={styles.optionSubtitle}>{selectedItem.hindiName}</Text> : null}
                </View>
                <TouchableOpacity onPress={() => setStep('type')} hitSlop={8}>
                  <Text style={styles.editLink}>Change</Text>
                </TouchableOpacity>
              </View>

              {itemHasBrandStep && (
                <View style={styles.confirmRow}>
                  {selectedBrand ? (
                    <BrandBadge name={selectedBrand} size={34} kind={brandIsCustom ? 'custom' : 'listed'} />
                  ) : (
                    <View style={styles.rowIcon}><Ionicons name="sparkles-outline" size={16} color={Colors.primary} /></View>
                  )}
                  <View style={{ flex: 1 }}>
                    <Text style={styles.summaryLabel}>Brand</Text>
                    <Text style={styles.summaryValue}>
                      {selectedBrand ?? 'Any brand'}
                      {brandIsCustom ? <Text style={styles.customTag}>  typed by you</Text> : null}
                    </Text>
                  </View>
                  <TouchableOpacity onPress={() => setStep('brand')} hitSlop={8}>
                    <Text style={styles.editLink}>Change</Text>
                  </TouchableOpacity>
                </View>
              )}

              <View style={styles.confirmRow}>
                <View style={styles.rowIcon}><Ionicons name="scale-outline" size={16} color={Colors.primary} /></View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.summaryLabel}>Quantity</Text>
                  <Text style={styles.summaryValue}>{selectedQuantity}</Text>
                </View>
                <TouchableOpacity onPress={() => setStep('quantity')} hitSlop={8}>
                  <Text style={styles.editLink}>Change</Text>
                </TouchableOpacity>
              </View>
            </View>

            <Text style={styles.confirmHint}>
              You can still edit or remove this from your cart later.
            </Text>
          </Animated.View>
        )}
      </ScrollView>

      {step === 'confirm' && (
        <View style={styles.footer}>
          <TouchableOpacity style={styles.addButton} activeOpacity={0.85} onPress={handleConfirmAdd}><GradientFill />
            <Ionicons name="cart-outline" size={18} color="#FFFFFF" />
            <Text style={styles.addButtonText}>Add to Cart</Text>
          </TouchableOpacity>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  notFound: {
    fontFamily: typography.regular,
    textAlign: 'center',
    marginTop: 40,
    color: Colors.textSecondary,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  iconButton: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 16,
    fontFamily: typography.bold,
    color: Colors.textPrimary,
  },
  content: {
    padding: 20,
    paddingBottom: 40,
  },
  stepTitle: {
    fontSize: 20,
    fontFamily: typography.bold,
    color: Colors.textPrimary,
    marginBottom: 4,
  },
  stepSubtitle: {
    fontFamily: typography.regular,
    fontSize: 13,
    color: Colors.textSecondary,
    marginBottom: 18,
  },
  emptyText: {
    fontFamily: typography.regular,
    fontSize: 14,
    color: Colors.textSecondary,
    marginTop: 12,
  },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F5F7F5',
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    gap: 12,
  },
  optionIcon: {
    fontSize: 24,
  },
  optionImage: {
    width: 48,
    height: 48,
    borderRadius: 10,
  },
  typeSearchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F5F7F5',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 14,
  },
  typeSearchInput: {
    fontFamily: typography.regular,
    flex: 1,
    fontSize: 14,
    color: Colors.textPrimary,
    padding: 0,
  },
  optionTitle: {
    fontSize: 15,
    fontFamily: typography.semibold,
    color: Colors.textPrimary,
  },
  optionSubtitle: {
    fontFamily: typography.regular,
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  popularBadge: {
    backgroundColor: Colors.secondaryTint,
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 3,
    marginRight: 4,
  },
  popularBadgeText: {
    fontSize: 10,
    fontFamily: typography.bold,
    color: Colors.secondary,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  chip: {
    backgroundColor: '#F5F7F5',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    minWidth: '30%',
    alignItems: 'center',
  },
  chipRecommended: {
    backgroundColor: Colors.primaryTint,
    borderWidth: 1,
    borderColor: Colors.primary,
  },
  chipText: {
    fontSize: 14,
    fontFamily: typography.semibold,
    color: Colors.textPrimary,
  },
  chipRecommendedLabel: {
    fontSize: 10,
    color: Colors.primary,
    marginTop: 2,
    fontFamily: typography.semibold,
  },
  summaryCard: {
    backgroundColor: '#F5F7F5',
    borderRadius: 14,
    padding: 16,
    gap: 14,
  },
  summaryRow: {
    gap: 4,
  },
  summaryLabel: {
    fontSize: 12,
    color: Colors.textSecondary,
    fontFamily: typography.semibold,
    textTransform: 'uppercase',
  },
  summaryValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  summaryValue: {
    fontSize: 16,
    fontFamily: typography.bold,
    color: Colors.textPrimary,
  },
  editLink: {
    fontSize: 13,
    fontFamily: typography.semibold,
    color: Colors.primary,
  },
  confirmHint: {
    fontFamily: typography.regular,
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 14,
    textAlign: 'center',
  },
  footer: {
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: '#EFEFEF',
  },
  addButton: { overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Colors.primary,
    borderRadius: 14,
    paddingVertical: 14,
    ...Platform.select({
      ios: {
        shadowColor: Colors.primary,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.25,
        shadowRadius: 8,
      },
      android: { elevation: 3 },
    }),
  },
  addButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontFamily: typography.bold,
  },
  stepHead: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 16 },
  stepHeadImage: { width: 52, height: 52, borderRadius: 14 },
  stepSubtitleTight: { fontFamily: typography.regular, fontSize: 13, color: Colors.textSecondary },
  brandGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  brandCard: {
    width: '31%',
    flexGrow: 1,
    maxWidth: '32%',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 14,
    paddingHorizontal: 6,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  brandName: { fontFamily: typography.semibold, fontSize: 12.5, color: Colors.textPrimary, textAlign: 'center' },
  manualRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 14,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: Colors.primary,
    backgroundColor: Colors.primaryTint,
  },
  manualTitle: { fontFamily: typography.bold, fontSize: 14, color: Colors.textPrimary },
  manualSub: { fontFamily: typography.regular, fontSize: 12, color: Colors.textSecondary, marginTop: 1 },
  anyBrand: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 16,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: Colors.primaryTint,
  },
  anyBrandText: { fontFamily: typography.bold, fontSize: 14, color: Colors.primary },
  confirmCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
  },
  confirmHero: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, backgroundColor: '#F7FAF7' },
  confirmImage: { width: 72, height: 72, borderRadius: 18 },
  confirmName: { fontFamily: typography.bold, fontSize: 17, color: Colors.textPrimary },
  confirmRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  rowIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primaryTint,
  },
  customTag: { fontFamily: typography.semibold, fontSize: 11, color: Colors.secondary },
});
