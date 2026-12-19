import { Colors, typography } from '@/constants/theme';
import { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    KeyboardAvoidingView,
    Modal,
    Platform,
    Pressable,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';

const OTHER = 'Other';

type Props = {
  visible: boolean;
  title: string;
  subtitle?: string;
  reasons: string[];
  confirmLabel: string;
  busy?: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => void;
};

/**
 * Bottom sheet that makes the store pick WHY it is rejecting / cancelling.
 * The reason is sent to the backend and shown to the customer, so "Other" needs text.
 */
export default function ReasonSheet({
  visible,
  title,
  subtitle,
  reasons,
  confirmLabel,
  busy,
  onClose,
  onConfirm,
}: Props) {
  const [picked, setPicked] = useState<string | null>(null);
  const [text, setText] = useState('');

  useEffect(() => {
    if (visible) {
      setPicked(null);
      setText('');
    }
  }, [visible]);

  const list = reasons.includes(OTHER) ? reasons : [...reasons, OTHER];
  const isOther = picked === OTHER;
  const final = isOther ? text.trim() : picked;
  const ready = !!final && !busy;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.fill}>
        <Pressable style={styles.backdrop} onPress={busy ? undefined : onClose} />
        <View style={styles.sheet}>
          <View style={styles.grabber} />
          <Text style={styles.title}>{title}</Text>
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}

          <View style={styles.chips}>
            {list.map((r) => {
              const on = picked === r;
              return (
                <TouchableOpacity
                  key={r}
                  style={[styles.chip, on && styles.chipOn]}
                  onPress={() => setPicked(r)}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.chipText, on && styles.chipTextOn]}>{r}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {isOther && (
            <TextInput
              style={styles.input}
              value={text}
              onChangeText={setText}
              placeholder="Tell the customer what happened"
              placeholderTextColor={Colors.textSecondary}
              multiline
              maxLength={200}
              autoFocus
            />
          )}

          <View style={styles.actions}>
            <TouchableOpacity style={styles.ghostBtn} onPress={onClose} disabled={busy} activeOpacity={0.85}>
              <Text style={styles.ghostText}>Keep order</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.dangerBtn, !ready && { opacity: 0.45 }]}
              onPress={() => final && onConfirm(final)}
              disabled={!ready}
              activeOpacity={0.85}
            >
              {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.dangerText}>{confirmLabel}</Text>}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(15,23,42,0.45)' },
  sheet: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    paddingBottom: 28,
    gap: 12,
  },
  grabber: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: '#D5DAE0', marginBottom: 4 },
  title: { fontFamily: typography.extraBold, fontSize: 18, color: Colors.textPrimary },
  subtitle: { fontFamily: typography.medium, fontSize: 13, color: Colors.textSecondary, lineHeight: 18, marginTop: -6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 20,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  chipOn: { backgroundColor: '#FFF7F7', borderColor: Colors.error },
  chipText: { fontFamily: typography.semibold, fontSize: 13, color: Colors.textPrimary },
  chipTextOn: { color: Colors.error },
  input: {
    minHeight: 72,
    textAlignVertical: 'top',
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 14,
    padding: 12,
    fontFamily: typography.medium,
    fontSize: 14,
    color: Colors.textPrimary,
    backgroundColor: '#F7F8FA',
  },
  actions: { flexDirection: 'row', gap: 10, marginTop: 4 },
  ghostBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: Colors.border,
    minWidth: 120,
  },
  ghostText: { fontFamily: typography.bold, fontSize: 15, color: Colors.textPrimary },
  dangerBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: Colors.error,
  },
  dangerText: { fontFamily: typography.bold, fontSize: 15, color: '#fff' },
});