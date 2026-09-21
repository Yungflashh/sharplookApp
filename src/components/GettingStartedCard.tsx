import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Platform } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type ChecklistItem = {
  key: string;
  label: string;
  subtitle?: string;
  done: boolean;
  icon: React.ComponentProps<typeof Ionicons>['name'];
  onPress: () => void;
};

type Props = {
  role: 'client' | 'vendor';
  items: ChecklistItem[];
  /** True once the parent has loaded profile + booking data. Prevents
   *  false "all done" or false regressions from evaluating items against
   *  unhydrated state. */
  ready?: boolean;
  primaryColor?: string;
  accentColor?: string;
};

const GettingStartedCard: React.FC<Props> = ({
  role,
  items,
  ready = true,
  primaryColor = '#E91E63',
  accentColor = '#B5315F',
}) => {
  const seenKey = `checklist_celebration_seen_${role}`;
  const [seenBefore, setSeenBefore] = useState<boolean | null>(null);

  const doneCount = items.filter(i => i.done).length;
  const total = items.length;
  const allDone = total > 0 && doneCount === total;
  const percent = total === 0 ? 0 : Math.round((doneCount / total) * 100);

  useEffect(() => {
    AsyncStorage.getItem(seenKey)
      .then(v => setSeenBefore(v === 'true'))
      .catch(() => setSeenBefore(false));
  }, [seenKey]);

  useEffect(() => {
    if (!ready) return;
    if (seenBefore === null) return;
    if (allDone && !seenBefore) {
      // Persist so next mount hides it. This render still shows celebration once.
      AsyncStorage.setItem(seenKey, 'true').catch(() => {});
    } else if (!allDone && seenBefore) {
      // Items regressed — reset so a fresh completion earns a celebration again.
      AsyncStorage.removeItem(seenKey).catch(() => {});
      setSeenBefore(false);
    }
  }, [ready, allDone, seenBefore, seenKey]);

  if (!ready) return null;
  if (seenBefore === null) return null;
  if (total === 0) return null;
  if (allDone && seenBefore) return null;

  if (allDone) {
    return (
      <View style={s.wrap}>
        <LinearGradient
          colors={[primaryColor, accentColor]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={s.celebrate}
        >
          <View style={{ flex: 1 }}>
            <Text style={s.celebrateTitle}>You're all set!</Text>
            <Text style={s.celebrateSub}>
              {role === 'vendor'
                ? 'Your shop is ready to receive bookings.'
                : 'Your account is ready. Enjoy LookReal!'}
            </Text>
          </View>
        </LinearGradient>
      </View>
    );
  }

  return (
    <View style={s.wrap}>
      <View style={s.card}>
        <View style={s.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={s.title}>Get Started</Text>
            <Text style={s.subtitle}>
              {doneCount} of {total} completed
            </Text>
          </View>
          <View style={[s.progressPill, { backgroundColor: primaryColor + '15' }]}>
            <Text style={[s.progressPillTxt, { color: primaryColor }]}>{percent}%</Text>
          </View>
        </View>

        <View style={s.progressBg}>
          <View
            style={[
              s.progressFill,
              { width: `${percent}%`, backgroundColor: primaryColor },
            ]}
          />
        </View>

        <View style={{ marginTop: 14 }}>
          {items.map((it, idx) => (
            <TouchableOpacity
              key={it.key}
              onPress={it.onPress}
              activeOpacity={0.7}
              style={[
                s.itemRow,
                idx === items.length - 1 && { borderBottomWidth: 0 },
              ]}
            >
              <View
                style={[
                  s.check,
                  it.done
                    ? { backgroundColor: '#16A34A', borderColor: '#16A34A' }
                    : { backgroundColor: '#fff', borderColor: '#E5E7EB' },
                ]}
              >
                {it.done ? (
                  <Ionicons name="checkmark" size={13} color="#fff" />
                ) : (
                  <View
                    style={[
                      s.checkDot,
                      { backgroundColor: primaryColor + '25' },
                    ]}
                  >
                    <Ionicons name={it.icon} size={12} color={primaryColor} />
                  </View>
                )}
              </View>

              <View style={{ flex: 1 }}>
                <Text
                  style={[
                    s.itemLabel,
                    it.done && { color: '#9CA3AF', textDecorationLine: 'line-through' },
                  ]}
                  numberOfLines={1}
                >
                  {it.label}
                </Text>
                {it.subtitle ? (
                  <Text style={s.itemSub} numberOfLines={1}>
                    {it.subtitle}
                  </Text>
                ) : null}
              </View>

              {!it.done && (
                <MaterialCommunityIcons name="chevron-right" size={22} color="#C4C4C4" />
              )}
            </TouchableOpacity>
          ))}
        </View>
      </View>
    </View>
  );
};

const s = StyleSheet.create({
  wrap: { paddingHorizontal: 16, marginBottom: 20 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 18,
    ...Platform.select({
      ios: {
        shadowColor: '#1A1A2E',
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.08,
        shadowRadius: 18,
      },
      android: { elevation: 4 },
    }),
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  title: { fontSize: 16, fontWeight: '800', color: '#18181B', letterSpacing: -0.3 },
  subtitle: { fontSize: 12, color: '#71717A', marginTop: 2, fontWeight: '500' },
  progressPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
  },
  progressPillTxt: { fontSize: 12, fontWeight: '800' },
  progressBg: {
    height: 6,
    backgroundColor: '#F1F5F9',
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressFill: { height: '100%', borderRadius: 3 },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F4F4F5',
  },
  check: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkDot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemLabel: { fontSize: 14, fontWeight: '600', color: '#18181B' },
  itemSub: { fontSize: 11, color: '#9CA3AF', marginTop: 2, fontWeight: '500' },
  celebrate: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 18,
    borderRadius: 20,
    ...Platform.select({
      ios: {
        shadowColor: '#7A1040',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.22,
        shadowRadius: 18,
      },
      android: { elevation: 8 },
    }),
  },
  celebrateTitle: { fontSize: 16, fontWeight: '900', color: '#fff', letterSpacing: -0.3 },
  celebrateSub: { fontSize: 12, color: 'rgba(255,255,255,0.85)', marginTop: 3, fontWeight: '500' },
});

export default GettingStartedCard;
