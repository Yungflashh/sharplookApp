import React, { useEffect, useMemo, useState } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Platform,
  ScrollView,
  Pressable,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import type { ChecklistItem } from './GettingStartedCard';

export type ActionableBooking = {
  _id: string;
  status: 'pending' | 'confirmed' | 'in_progress' | string;
  serviceName: string;
  otherPartyName: string;
  scheduledDate?: string;
  scheduledTime?: string;
};

type Props = {
  role: 'client' | 'vendor';
  checklistItems: ChecklistItem[];
  actionableBooking: ActionableBooking | null;
  hasCompletedBooking: boolean;
  /** True once the parent has finished loading profile + bookings. Prevents the modal
   *  from firing against stale/default state before real data lands. */
  ready: boolean;
  primaryColor: string;
  accentColor: string;
  onBookingAction: (bookingId: string) => void;
};

const _shownThisSession: Record<'client' | 'vendor', boolean> = {
  client: false,
  vendor: false,
};

type VisibleModal = 'checklist' | 'booking' | null;

const OnboardingModals: React.FC<Props> = ({
  role,
  checklistItems,
  actionableBooking,
  hasCompletedBooking,
  ready,
  primaryColor,
  accentColor,
  onBookingAction,
}) => {
  const [modal, setModal] = useState<VisibleModal>(null);

  const checklistAllDone = useMemo(
    () => checklistItems.length > 0 && checklistItems.every(i => i.done),
    [checklistItems],
  );

  useEffect(() => {
    if (!ready) return;
    if (_shownThisSession[role]) return;
    if (hasCompletedBooking) return;

    if (actionableBooking) {
      setModal('booking');
      _shownThisSession[role] = true;
      return;
    }
    if (!checklistAllDone) {
      setModal('checklist');
      _shownThisSession[role] = true;
    }
  }, [ready, actionableBooking, hasCompletedBooking, checklistAllDone, role]);

  const close = () => setModal(null);

  return (
    <>
      <ChecklistModal
        visible={modal === 'checklist'}
        onClose={close}
        role={role}
        items={checklistItems}
        primaryColor={primaryColor}
        accentColor={accentColor}
      />
      <BookingActionModal
        visible={modal === 'booking' && !!actionableBooking}
        onClose={close}
        role={role}
        booking={actionableBooking}
        primaryColor={primaryColor}
        accentColor={accentColor}
        onAction={id => {
          close();
          onBookingAction(id);
        }}
      />
    </>
  );
};

// ─── Checklist Modal ──────────────────────────────────────
const ChecklistModal: React.FC<{
  visible: boolean;
  onClose: () => void;
  role: 'client' | 'vendor';
  items: ChecklistItem[];
  primaryColor: string;
  accentColor: string;
}> = ({ visible, onClose, role, items, primaryColor, accentColor }) => {
  const done = items.filter(i => i.done).length;
  const total = items.length;
  const pct = total === 0 ? 0 : Math.round((done / total) * 100);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={s.backdrop} onPress={onClose}>
        <Pressable style={s.sheet} onPress={e => e.stopPropagation()}>
          <LinearGradient
            colors={[primaryColor, accentColor]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={s.sheetHeader}
          >
            <TouchableOpacity onPress={onClose} style={s.closeBtn} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <Ionicons name="close" size={20} color="#fff" />
            </TouchableOpacity>
            <View style={s.headerIcon}>
              <Ionicons name="rocket-outline" size={30} color="#fff" />
            </View>
            <Text style={s.headerTitle}>
              {role === 'vendor' ? "Let's set up your shop" : 'Welcome to LookReal'}
            </Text>
            <Text style={s.headerSub}>
              {role === 'vendor'
                ? 'A few quick steps to start receiving bookings.'
                : 'A few quick steps and you\'re ready to book.'}
            </Text>
            <View style={s.progressBarBg}>
              <View style={[s.progressBarFill, { width: `${pct}%` }]} />
            </View>
            <Text style={s.progressTxt}>
              {done} of {total} completed
            </Text>
          </LinearGradient>

          <ScrollView style={s.sheetBody} showsVerticalScrollIndicator={false}>
            {items.map((it, idx) => (
              <TouchableOpacity
                key={it.key}
                onPress={() => {
                  onClose();
                  setTimeout(() => it.onPress(), 250);
                }}
                activeOpacity={0.75}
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
                    <Ionicons name="checkmark" size={14} color="#fff" />
                  ) : (
                    <Ionicons name={it.icon} size={13} color={primaryColor} />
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
          </ScrollView>

          <View style={s.sheetFooter}>
            <TouchableOpacity onPress={onClose} activeOpacity={0.7} style={s.laterBtn}>
              <Text style={s.laterTxt}>I'll do this later</Text>
            </TouchableOpacity>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
};

// ─── Booking Action Modal ─────────────────────────────────
const BookingActionModal: React.FC<{
  visible: boolean;
  onClose: () => void;
  role: 'client' | 'vendor';
  booking: ActionableBooking | null;
  primaryColor: string;
  accentColor: string;
  onAction: (bookingId: string) => void;
}> = ({ visible, onClose, role, booking, primaryColor, accentColor, onAction }) => {
  if (!booking) return null;

  const copy = getBookingCopy(role, booking);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={s.backdrop} onPress={onClose}>
        <Pressable style={s.sheet} onPress={e => e.stopPropagation()}>
          <LinearGradient
            colors={[primaryColor, accentColor]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={s.sheetHeader}
          >
            <TouchableOpacity onPress={onClose} style={s.closeBtn} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <Ionicons name="close" size={20} color="#fff" />
            </TouchableOpacity>
            <View style={s.headerIcon}>
              <Ionicons name={copy.icon} size={30} color="#fff" />
            </View>
            <Text style={s.headerTitle}>{copy.title}</Text>
            <Text style={s.headerSub}>{copy.subtitle}</Text>
          </LinearGradient>

          <View style={{ padding: 20 }}>
            <View style={s.bookingCard}>
              <View style={s.bookingRow}>
                <Ionicons name="briefcase-outline" size={16} color={primaryColor} />
                <Text style={s.bookingRowTxt} numberOfLines={1}>
                  {booking.serviceName}
                </Text>
              </View>
              <View style={s.bookingRow}>
                <Ionicons name="person-outline" size={16} color={primaryColor} />
                <Text style={s.bookingRowTxt} numberOfLines={1}>
                  {role === 'vendor' ? 'Client: ' : 'Vendor: '}
                  {booking.otherPartyName}
                </Text>
              </View>
              {booking.scheduledDate && (
                <View style={s.bookingRow}>
                  <Ionicons name="calendar-outline" size={16} color={primaryColor} />
                  <Text style={s.bookingRowTxt} numberOfLines={1}>
                    {formatDate(booking.scheduledDate)}
                    {booking.scheduledTime ? ` · ${booking.scheduledTime}` : ''}
                  </Text>
                </View>
              )}
            </View>

            <TouchableOpacity
              onPress={() => onAction(booking._id)}
              activeOpacity={0.85}
              style={{ marginTop: 18 }}
            >
              <LinearGradient
                colors={[primaryColor, accentColor]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={s.ctaBtn}
              >
                <Text style={s.ctaTxt}>{copy.cta}</Text>
                <Ionicons name="arrow-forward" size={18} color="#fff" />
              </LinearGradient>
            </TouchableOpacity>

            <TouchableOpacity onPress={onClose} activeOpacity={0.7} style={s.laterBtn}>
              <Text style={s.laterTxt}>Not now</Text>
            </TouchableOpacity>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
};

// ─── Helpers ────────────────────────────────────────────
function getBookingCopy(
  role: 'client' | 'vendor',
  booking: ActionableBooking,
): { title: string; subtitle: string; cta: string; icon: React.ComponentProps<typeof Ionicons>['name'] } {
  const status = String(booking.status).toLowerCase();

  if (role === 'vendor') {
    if (status === 'pending') {
      return {
        title: 'New booking request!',
        subtitle: 'A client is waiting for you to accept their booking.',
        cta: 'Review & Accept',
        icon: 'notifications-outline',
      };
    }
    if (status === 'accepted' || status === 'confirmed') {
      return {
        title: 'Ready to start service?',
        subtitle: 'Your client is expecting you. Tap start when you begin.',
        cta: 'Start Service',
        icon: 'play-circle-outline',
      };
    }
    if (status === 'in_progress' || status === 'inprogress') {
      return {
        title: 'Service in progress',
        subtitle: 'Mark the service as complete when you\'re done.',
        cta: 'Mark as Complete',
        icon: 'checkmark-done-circle-outline',
      };
    }
  } else {
    if (status === 'pending') {
      return {
        title: 'Booking pending',
        subtitle: 'Your vendor will accept soon. We\'ll notify you.',
        cta: 'View Booking',
        icon: 'time-outline',
      };
    }
    if (status === 'accepted' || status === 'confirmed') {
      return {
        title: 'Your booking is confirmed!',
        subtitle: 'Get ready for your service. Tap below for details.',
        cta: 'View Details',
        icon: 'calendar-outline',
      };
    }
    if (status === 'in_progress' || status === 'inprogress') {
      return {
        title: 'Service in progress',
        subtitle: 'Enjoy your service! You can track it here.',
        cta: 'View Booking',
        icon: 'sparkles-outline',
      };
    }
  }

  return {
    title: 'You have a booking',
    subtitle: 'Tap to view details.',
    cta: 'View Booking',
    icon: 'calendar-outline',
  };
}

function formatDate(iso: string): string {
  try {
    const d = new Date(iso);
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(today.getDate() + 1);
    const isToday = d.toDateString() === today.toDateString();
    const isTomorrow = d.toDateString() === tomorrow.toDateString();
    if (isToday) return 'Today';
    if (isTomorrow) return 'Tomorrow';
    return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  } catch {
    return iso;
  }
}

const s = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  sheet: {
    width: '100%',
    maxWidth: 400,
    maxHeight: '85%',
    backgroundColor: '#fff',
    borderRadius: 24,
    overflow: 'hidden',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 12 },
        shadowOpacity: 0.25,
        shadowRadius: 24,
      },
      android: { elevation: 16 },
    }),
  },
  sheetHeader: {
    paddingTop: 26,
    paddingBottom: 22,
    paddingHorizontal: 22,
    alignItems: 'center',
    position: 'relative',
  },
  closeBtn: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: '#fff',
    letterSpacing: -0.4,
    textAlign: 'center',
  },
  headerSub: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.9)',
    marginTop: 6,
    textAlign: 'center',
    fontWeight: '500',
    lineHeight: 18,
  },
  progressBarBg: {
    width: '100%',
    height: 6,
    backgroundColor: 'rgba(255,255,255,0.25)',
    borderRadius: 3,
    marginTop: 16,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#fff',
    borderRadius: 3,
  },
  progressTxt: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 11,
    fontWeight: '700',
    marginTop: 8,
  },
  sheetBody: {
    paddingHorizontal: 20,
    paddingTop: 8,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F4F4F5',
  },
  check: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemLabel: { fontSize: 14, fontWeight: '700', color: '#18181B' },
  itemSub: { fontSize: 12, color: '#9CA3AF', marginTop: 2, fontWeight: '500' },
  sheetFooter: {
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: '#F4F4F5',
  },
  laterBtn: {
    alignItems: 'center',
    paddingVertical: 12,
    marginTop: 6,
  },
  laterTxt: {
    fontSize: 13,
    fontWeight: '600',
    color: '#71717A',
  },
  bookingCard: {
    backgroundColor: '#F9FAFB',
    borderRadius: 14,
    padding: 14,
    gap: 10,
  },
  bookingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  bookingRowTxt: {
    fontSize: 13,
    color: '#18181B',
    fontWeight: '600',
    flex: 1,
  },
  ctaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 15,
    borderRadius: 14,
  },
  ctaTxt: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
});

export default OnboardingModals;
