import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  ActivityIndicator,
} from 'react-native';
import { toast } from '@/components/ui/Toast';
import ConfirmationModal from '@/components/ConfirmationModal';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation } from '@react-navigation/native';
import { bookingAPI, sharpPayAPI, handleAPIError } from '@/api/api';

interface PaymentMethodModalProps {
  visible: boolean;
  onClose: () => void;
  bookingId: string;
  bookingAmount: number;
  onPaymentSuccess: () => void;
}

const PaymentMethodModal: React.FC<PaymentMethodModalProps> = ({
  visible,
  onClose,
  bookingId,
  bookingAmount,
  onPaymentSuccess,
}) => {
  const navigation = useNavigation();
  
  const [loading, setLoading] = useState(true);
  const [paying, setPaying] = useState(false);
  const [walletBalance, setWalletBalance] = useState(0);
  const [canPayFromWallet, setCanPayFromWallet] = useState(false);
  const [shortfall, setShortfall] = useState(0);
  const [confirmModal, setConfirmModal] = useState({ visible: false, title: '', message: '', onConfirm: () => {} });

  useEffect(() => {
    if (visible) {
      checkWalletBalance();
    }
  }, [visible, bookingId]);

  const checkWalletBalance = async () => {
    try {
      setLoading(true);

      
      const balanceResponse = await sharpPayAPI.getBalance();
      const balance = balanceResponse.data?.balance || 0;
      setWalletBalance(balance);

      
      const canPayResponse = await bookingAPI.canPayFromWallet(bookingId);
      const { canPay, shortfall: walletShortfall } = canPayResponse.data;

      setCanPayFromWallet(canPay);
      setShortfall(walletShortfall || 0);
    } catch (error) {
      const apiError = handleAPIError(error);
      console.error('Error checking wallet balance:', apiError);
      toast.error('Error', 'Failed to check wallet balance');
    } finally {
      setLoading(false);
    }
  };

 const handlePayFromWallet = async () => {
  if (!canPayFromWallet) {
    setConfirmModal({
      visible: true,
      title: 'Insufficient Balance',
      message: `You need ₦${shortfall.toLocaleString()} more in your wallet. Would you like to fund your wallet?`,
      onConfirm: () => {
        onClose();
        toast.info('Fund Wallet', 'Wallet funding feature coming soon!');
      },
    });
    return;
  }

  setConfirmModal({
    visible: true,
    title: 'Confirm Payment',
    message: `Pay ₦${bookingAmount.toLocaleString()} from your wallet?`,
    onConfirm: async () => {
      try {
        setPaying(true);

        // ✅ FIX: Send bookingId as a string, not as an object
        const response = await bookingAPI.payFromWallet(bookingId);

        if (response.success) {
          toast.success('Success!', 'Payment successful! Your booking is now confirmed.');
          onClose();
          onPaymentSuccess();
        }
      } catch (error) {
        const apiError = handleAPIError(error);
        toast.error('Payment Failed', apiError.message);
      } finally {
        setPaying(false);
      }
    },
  });
};

  const handlePayWithCard = () => {
    
    onClose();
    
    
    
    navigation.navigate('Payment', {
      bookingId,
      amount: bookingAmount,
    });
  };

  const formatPrice = (price: number) => `₦${price.toLocaleString()}`;

  return (
    <>
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View className="flex-1 bg-black/50 justify-end">
        <View className="bg-white rounded-t-3xl">
          {}
          <View className="px-6 py-4 border-b border-gray-100">
            <View className="flex-row items-center justify-between">
              <Text className="text-xl font-bold text-gray-900">
                Choose Payment Method
              </Text>
              <TouchableOpacity
                onPress={onClose}
                className="h-8 w-8 items-center justify-center rounded-full bg-gray-100"
                activeOpacity={0.7}
              >
                <Ionicons name="close" size={20} color="#374151" />
              </TouchableOpacity>
            </View>

            <Text className="mt-2 text-sm text-gray-600">
              Select how you'd like to pay for this booking
            </Text>
          </View>

          {loading ? (
            <View className="items-center justify-center py-12">
              <ActivityIndicator size="large" color="#eb278d" />
              <Text className="mt-3 text-sm text-gray-500">
                Checking wallet balance...
              </Text>
            </View>
          ) : (
            <View className="px-6 py-6" style={{ gap: 16 }}>
              {/* Amount to Pay */}
              <View className="bg-gray-50 rounded-2xl p-4">
                <Text className="text-sm text-gray-600 mb-1">Amount to Pay</Text>
                <Text className="text-3xl font-bold text-gray-900">
                  {formatPrice(bookingAmount)}
                </Text>
              </View>

              {/* Paystack Card Option (default) */}
              <TouchableOpacity
                onPress={handlePayWithCard}
                disabled={paying}
                className="rounded-2xl overflow-hidden border-2"
                style={{ borderColor: '#eb278d', opacity: paying ? 0.6 : 1 }}
                activeOpacity={0.8}
              >
                <LinearGradient
                  colors={['#eb278d', '#f472b6']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  className="p-5"
                >
                  <View className="flex-row items-center justify-between mb-3">
                    <View className="flex-row items-center">
                      <View
                        className="h-12 w-12 items-center justify-center rounded-full mr-3"
                        style={{ backgroundColor: 'rgba(255,255,255,0.3)' }}
                      >
                        <Ionicons name="card" size={24} color="#fff" />
                      </View>
                      <View>
                        <Text className="text-lg font-bold" style={{ color: '#fff' }}>
                          Card Payment
                        </Text>
                        <Text className="text-sm" style={{ color: 'rgba(255,255,255,0.85)' }}>
                          Pay with Debit/Credit Card
                        </Text>
                      </View>
                    </View>
                    <Ionicons name="chevron-forward" size={20} color="rgba(255,255,255,0.9)" />
                  </View>
                  <View
                    className="rounded-xl p-3"
                    style={{ backgroundColor: 'rgba(255,255,255,0.2)' }}
                  >
                    <View className="flex-row items-center">
                      <Ionicons name="shield-checkmark" size={16} color="#fff" />
                      <Text className="ml-2 text-sm font-medium text-white">
                        Secured by Paystack
                      </Text>
                    </View>
                  </View>
                </LinearGradient>
              </TouchableOpacity>

              {/* LookReal Pay — only shown if the wallet has any balance */}
              {walletBalance > 0 && (
                <TouchableOpacity
                  onPress={handlePayFromWallet}
                  disabled={paying}
                  className="bg-white border-2 border-gray-200 rounded-2xl p-5"
                  style={{ opacity: paying ? 0.6 : 1 }}
                  activeOpacity={0.8}
                >
                  <View className="flex-row items-center justify-between mb-3">
                    <View className="flex-row items-center">
                      <View className="h-12 w-12 items-center justify-center rounded-full bg-pink-100 mr-3">
                        <Ionicons name="wallet" size={24} color="#eb278d" />
                      </View>
                      <View>
                        <Text className="text-lg font-bold text-gray-900">LookReal Pay</Text>
                        <Text className="text-sm text-gray-600">
                          Balance: {formatPrice(walletBalance)}
                        </Text>
                      </View>
                    </View>
                    {canPayFromWallet ? (
                      <View className="bg-pink-100 px-3 py-1.5 rounded-full">
                        <Text className="text-xs font-bold text-pink-700">⚡ INSTANT</Text>
                      </View>
                    ) : (
                      <View className="bg-orange-100 px-3 py-1.5 rounded-full">
                        <Text className="text-xs font-bold text-orange-700">Low Balance</Text>
                      </View>
                    )}
                  </View>
                  {canPayFromWallet ? (
                    <View className="bg-pink-50 rounded-xl p-3">
                      <View className="flex-row items-center">
                        <Ionicons name="checkmark-circle" size={16} color="#eb278d" />
                        <Text className="ml-2 text-sm font-medium text-pink-900">
                          Instant payment • No fees
                        </Text>
                      </View>
                    </View>
                  ) : (
                    <View className="bg-orange-50 rounded-xl p-3">
                      <Text className="text-sm text-orange-800">
                        <Text className="font-bold">Need {formatPrice(shortfall)} more</Text> to pay from wallet
                      </Text>
                    </View>
                  )}
                </TouchableOpacity>
              )}

              {/* Payment Loading Indicator */}
              {paying && (
                <View className="bg-pink-50 rounded-2xl p-4 flex-row items-center">
                  <ActivityIndicator size="small" color="#eb278d" />
                  <Text className="ml-3 text-sm font-medium text-pink-900">
                    Processing payment...
                  </Text>
                </View>
              )}
            </View>
          )}
        </View>
      </View>
    </Modal>

    <ConfirmationModal
      visible={confirmModal.visible}
      title={confirmModal.title}
      message={confirmModal.message}
      onConfirm={() => { confirmModal.onConfirm(); setConfirmModal(prev => ({...prev, visible: false})); }}
      onCancel={() => setConfirmModal(prev => ({...prev, visible: false}))}
    />
    </>
  );
};

export default PaymentMethodModal;