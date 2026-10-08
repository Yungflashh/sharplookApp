import { io, Socket } from 'socket.io-client';
import { getStoredToken } from '@/utils/authHelper';
import { refreshAccessToken } from '@/api/api';

const SOCKET_URL = __DEV__
  ? 'http://10.11.91.66:5500'
  : 'https://sharplook-backend-production.onrender.com';

class SocketService {
  private socket: Socket | null = null;
  private isConnected: boolean = false;
  private isConnecting: boolean = false;
  private connectionCallbacks: Array<() => void> = [];
  private isRefreshingAuth: boolean = false;
  private lastAuthRetryAt: number = 0;
  // Every listener lives here and is attached to whichever socket instance is
  // current, so handlers survive a socket rebuild. Each on* call returns its
  // own unsubscribe — never socket.off(event), which kills other screens' handlers.
  private listeners: Array<{ event: string; handler: (data: any) => void }> = [];

  
  async connect(): Promise<void> {
    try {
      if (this.socket?.connected) {
        console.log('🔌 Socket already connected, socket ID:', this.socket.id);
        console.log('📌 Firing', this.connectionCallbacks.length, 'callbacks (already connected)');
        this.connectionCallbacks.forEach(cb => cb());
        return;
      }

      if (this.isConnecting) {
        console.log('⏳ Socket connection already in progress, skipping duplicate call');
        return;
      }

      const token = await getStoredToken();

      if (!token) {
        console.error('❌ No auth token found for socket connection');
        return;
      }

      // Disconnect old socket if it exists (prevents duplicate connections)
      if (this.socket) {
        console.log('🔌 Cleaning up old socket before reconnecting');
        this.socket.removeAllListeners();
        this.socket.disconnect();
        this.socket = null;
      }

      this.isConnecting = true;
      console.log('🔵 Connecting to Socket.IO server...');
      console.log('   URL:', SOCKET_URL);

      this.socket = io(SOCKET_URL, {
        // Function form is re-evaluated on every (re)connect attempt, so a
        // reconnect after a token refresh sends the new token, not the stale one.
        auth: (cb) => {
          getStoredToken().then((latest) => cb({ token: latest }));
        },
        transports: ['polling', 'websocket'],
        reconnection: true,
        reconnectionAttempts: Infinity,
        reconnectionDelay: 1000,
        reconnectionDelayMax: 10000,
        upgrade: true,
      });

      this.setupEventListeners();
      for (const { event, handler } of this.listeners) {
        this.socket.on(event, handler);
      }
    } catch (error) {
      console.error('❌ Socket connection error:', error);
    }
  }

  
  private setupEventListeners(): void {
    if (!this.socket) return;


    this.socket.on('connect', () => {
      this.isConnected = true;
      this.isConnecting = false;
      console.log('✅ Socket connected successfully');
      console.log('   Socket ID:', this.socket?.id);

      console.log('📌 Socket connect event: firing', this.connectionCallbacks.length, 'connection callbacks');
      this.connectionCallbacks.forEach(cb => cb());
    });

    this.socket.on('disconnect', (reason) => {
      this.isConnected = false;
      console.log('🔴 Socket disconnected:', reason);
    });

    this.socket.on('connect_error', (error) => {
      this.isConnecting = false;
      console.error('❌ Socket connection error:', error.message);

      // Server middleware rejected the token (expired). socket.io does not
      // auto-retry auth rejections, so refresh and reconnect ourselves.
      // Throttled so a token the server keeps rejecting can't loop refreshes.
      if (!this.socket?.active && !this.isRefreshingAuth && Date.now() - this.lastAuthRetryAt > 30000) {
        this.isRefreshingAuth = true;
        this.lastAuthRetryAt = Date.now();
        refreshAccessToken()
          .then(() => this.socket?.connect())
          .catch(() => {})
          .finally(() => { this.isRefreshingAuth = false; });
      }
    });

    this.socket.on('error', (error) => {
      console.error('❌ Socket error:', error);
    });

    
    this.socket.on('authenticated', () => {
      console.log('🔐 Socket authenticated successfully');
    });
  }

  
  onConnected(callback: () => void): void {
    this.connectionCallbacks.push(callback);
    console.log('📌 onConnected registered. isConnected:', this.isConnected, 'total callbacks:', this.connectionCallbacks.length);

    if (this.isConnected) {
      console.log('📌 Socket already connected, firing callback immediately');
      callback();
    }
  }

  
  disconnect(): void {
    if (this.socket) {
      console.log('🔴 Disconnecting socket...');
      this.socket.disconnect();
      this.socket = null;
      this.isConnected = false;
      this.isConnecting = false;
      this.listeners = [];
    }
  }

  
  isSocketConnected(): boolean {
    const connected = this.socket?.connected || false;
    console.log('🔍 Socket connection check:', connected ? '✅ CONNECTED' : '❌ DISCONNECTED');
    return connected;
  }

  
  
  

  
  onWalletFunded(callback: (data: {
    reference: string;
    amount: number;
    newBalance: number;
    message: string;
    timestamp: string;
  }) => void): () => void {
    return this.listen('wallet:funded', (data) => {
      console.log('💰 RECEIVED wallet:funded:', JSON.stringify(data, null, 2));
      callback(data);
    });
  }

  
  onWalletFundingFailed(callback: (data: {
    reference: string;
    reason: string;
    message: string;
    timestamp: string;
  }) => void): () => void {
    return this.listen('wallet:funding:failed', (data) => {
      console.log('❌ RECEIVED wallet:funding:failed:', JSON.stringify(data, null, 2));
      callback(data);
    });
  }

  
  onWithdrawalSuccess(callback: (data: {
    reference: string;
    amount: number;
    newBalance: number;
    bankName: string;
    accountNumber: string;
    message: string;
    timestamp: string;
  }) => void): () => void {
    return this.listen('withdrawal:success', (data) => {
      console.log('💸 RECEIVED withdrawal:success:', JSON.stringify(data, null, 2));
      callback(data);
    });
  }

  
  onWithdrawalFailed(callback: (data: {
    reference: string;
    reason: string;
    refundedAmount?: number;
    newBalance?: number;
    message: string;
    timestamp: string;
  }) => void): () => void {
    return this.listen('withdrawal:failed', (data) => {
      console.log('❌ RECEIVED withdrawal:failed:', JSON.stringify(data, null, 2));
      callback(data);
    });
  }

  
  onPaymentSuccess(callback: (data: {
    reference: string;
    bookingId?: string;
    amount?: number;
    message: string;
    timestamp: string;
  }) => void): () => void {
    return this.listen('payment:success', (data) => {
      console.log('💳 RECEIVED payment:success:', JSON.stringify(data, null, 2));
      callback(data);
    });
  }

  
  onPaymentFailed(callback: (data: {
    reference: string;
    bookingId?: string;
    reason?: string;
    message: string;
    timestamp: string;
  }) => void): () => void {
    return this.listen('payment:failed', (data) => {
      console.log('❌ RECEIVED payment:failed:', JSON.stringify(data, null, 2));
      callback(data);
    });
  }

  
  onOrderPaymentSuccess(callback: (data: {
    reference: string;
    orderId?: string;
    orderNumber?: string;
    amount?: number;
    message: string;
    timestamp: string;
  }) => void): () => void {
    return this.listen('order:payment:success', (data) => {
      console.log('🛒 RECEIVED order:payment:success:', JSON.stringify(data, null, 2));
      callback(data);
    });
  }

  
  onOrderPaymentFailed(callback: (data: {
    reference: string;
    orderId?: string;
    reason?: string;
    message: string;
    timestamp: string;
  }) => void): () => void {
    return this.listen('order:payment:failed', (data) => {
      console.log('❌ RECEIVED order:payment:failed:', JSON.stringify(data, null, 2));
      callback(data);
    });
  }

  
  
  

  
  joinConversation(conversationId: string): void {
    if (!this.socket) {
      console.error('❌ Cannot join conversation - socket not initialized');
      return;
    }

    console.log('🚪 EMITTING join:conversation for:', conversationId);
    this.socket.emit('join:conversation', conversationId);
  }

  
  leaveConversation(conversationId: string): void {
    if (!this.socket) {
      console.error('❌ Cannot leave conversation - socket not initialized');
      return;
    }

    console.log('🚪 EMITTING leave:conversation for:', conversationId);
    this.socket.emit('leave:conversation', conversationId);
  }

  
  onJoinedConversation(callback: (data: { conversationId: string }) => void): () => void {
    return this.listen('joined:conversation', (data) => {
      console.log('📥 RECEIVED joined:conversation:', data);
      callback(data);
    });
  }

  
  
  

  
  onMessageReceived(callback: (data: any) => void): () => void {
    return this.listen('message:received', (data) => {
      console.log('📥 RECEIVED message:received:', JSON.stringify(data, null, 2));
      callback(data);
    });
  }

  
  onNewMessage(callback: (data: any) => void): () => void {
    return this.listen('message:new', (data) => {
      console.log('📥 RECEIVED message:new:', JSON.stringify(data, null, 2));
      callback(data);
    });
  }

  
  onMessageStatus(callback: (data: any) => void): () => void {
    return this.listen('message:status', (data) => {
      console.log('📥 RECEIVED message:status:', JSON.stringify(data, null, 2));
      callback(data);
    });
  }

  
  markMessageAsDelivered(messageId: string): void {
    if (!this.socket) {
      console.error('❌ Cannot mark as delivered - socket not initialized');
      return;
    }

    console.log('📤 EMITTING message:delivered for:', messageId);
    this.socket.emit('message:delivered', messageId);
  }

  
  markMessageAsRead(messageId: string): void {
    if (!this.socket) {
      console.error('❌ Cannot mark as read - socket not initialized');
      return;
    }

    console.log('📤 EMITTING message:read for:', messageId);
    this.socket.emit('message:read', messageId);
  }

  
  markConversationAsRead(conversationId: string): void {
    if (!this.socket) {
      console.error('❌ Cannot mark conversation as read - socket not initialized');
      return;
    }

    console.log('📤 EMITTING conversation:read for:', conversationId);
    this.socket.emit('conversation:read', conversationId);
  }

  
  onConversationRead(callback: (data: any) => void): () => void {
    return this.listen('conversation:read', (data) => {
      console.log('📥 RECEIVED conversation:read:', JSON.stringify(data, null, 2));
      callback(data);
    });
  }

  
  
  

  
  startTyping(conversationId: string): void {
    if (!this.socket) {
      console.error('❌ Cannot emit typing start - socket not initialized');
      return;
    }

    console.log('⌨️ EMITTING typing:start for conversation:', conversationId);
    this.socket.emit('typing:start', conversationId);
  }

  
  stopTyping(conversationId: string): void {
    if (!this.socket) {
      console.error('❌ Cannot emit typing stop - socket not initialized');
      return;
    }

    console.log('🛑 EMITTING typing:stop for conversation:', conversationId);
    this.socket.emit('typing:stop', conversationId);
  }

  
  onTypingStart(callback: (data: { conversationId: string; userId: string }) => void): () => void {
    return this.listen('typing:start', (data) => {
      console.log('📥 RECEIVED typing:start:', JSON.stringify(data, null, 2));
      callback(data);
    });
  }

  
  onTypingStop(callback: (data: { conversationId: string; userId: string }) => void): () => void {
    return this.listen('typing:stop', (data) => {
      console.log('📥 RECEIVED typing:stop:', JSON.stringify(data, null, 2));
      callback(data);
    });
  }

  
  
  

  
  requestUserStatus(userIds: string[]): void {
    if (!this.socket) {
      console.error('❌ Cannot request user status - socket not initialized');
      return;
    }

    console.log('🟢 EMITTING user:status:request for users:', userIds);
    this.socket.emit('user:status:request', userIds);
  }

  
  onUserStatusResponse(callback: (statuses: Array<{ userId: string; isOnline: boolean }>) => void): () => void {
    return this.listen('user:status:response', (statuses) => {
      console.log('📥 RECEIVED user:status:response:', JSON.stringify(statuses, null, 2));
      callback(statuses);
    });
  }

  
  onUserStatus(callback: (data: { userId: string; isOnline: boolean }) => void): () => void {
    return this.listen('user:status', (data) => {
      console.log('📥 RECEIVED user:status:', JSON.stringify(data, null, 2));
      callback(data);
    });
  }

  
  
  

  
  addReaction(messageId: string, emoji: string): void {
    if (!this.socket) {
      console.error('❌ Cannot add reaction - socket not initialized');
      return;
    }

    console.log('😀 EMITTING message:reaction:add for:', messageId, emoji);
    this.socket.emit('message:reaction:add', { messageId, emoji });
  }

  
  removeReaction(messageId: string, emoji: string): void {
    if (!this.socket) {
      console.error('❌ Cannot remove reaction - socket not initialized');
      return;
    }

    console.log('😐 EMITTING message:reaction:remove for:', messageId, emoji);
    this.socket.emit('message:reaction:remove', { messageId, emoji });
  }

  
  onMessageReaction(callback: (data: any) => void): () => void {
    return this.listen('message:reaction', (data) => {
      console.log('📥 RECEIVED message:reaction:', JSON.stringify(data, null, 2));
      callback(data);
    });
  }

  
  
  

  
  deleteMessage(messageId: string): void {
    if (!this.socket) {
      console.error('❌ Cannot delete message - socket not initialized');
      return;
    }

    console.log('🗑️ EMITTING message:delete for:', messageId);
    this.socket.emit('message:delete', messageId);
  }

  
  onMessageDeleted(callback: (data: { messageId: string; conversationId: string }) => void): () => void {
    return this.listen('message:deleted', (data) => {
      console.log('📥 RECEIVED message:deleted:', JSON.stringify(data, null, 2));
      callback(data);
    });
  }

  
  
  

  
  onSessionStarted(callback: (data: {
    bookingId: string;
    sessionStartedAt: string;
    message?: string;
  }) => void): () => void {
    const events = ['booking:session:started', 'booking:updated', 'session:started'];
    const unsubs = events.map(ev =>
      this.listen(ev, (data: any) => {
        if (data?.status === 'in_progress' || ev === 'booking:session:started' || ev === 'session:started') {
          console.log(`📥 RECEIVED ${ev}:`, JSON.stringify(data, null, 2));
          callback({ bookingId: data.bookingId || data._id, sessionStartedAt: data.sessionStartedAt, message: data.message });
        }
      })
    );
    return () => unsubs.forEach(unsub => unsub());
  }

  onNewOffer(callback: (data: {
    offerId: string;
    title: string;
    proposedPrice: number;
    clientName: string;
    timestamp: string;
  }) => void): () => void {
    return this.listen('offer:new', (data) => {
      console.log('📥 RECEIVED offer:new:', JSON.stringify(data, null, 2));
      callback(data);
    });
  }

  onKycStatusChanged(callback: (data: {
    kycStatus: 'approved' | 'rejected' | 'pending' | 'not_submitted';
    rejectionReason?: string;
    message: string;
  }) => void): () => void {
    return this.listen('kyc:status:changed', (data) => {
      console.log('📥 RECEIVED kyc:status:changed:', JSON.stringify(data, null, 2));
      callback(data);
    });
  }

  onBookingStatusUpdated(callback: (data: {
    bookingId: string;
    status: string;
    sessionStartedAt?: string;
    message?: string;
  }) => void): () => void {
    const offUpdated = this.listen('booking:updated', (data) => {
      console.log('📥 RECEIVED booking:updated:', JSON.stringify(data, null, 2));
      callback(data);
    });
    const offStatus = this.listen('booking:status:updated', (data) => {
      console.log('📥 RECEIVED booking:status:updated:', JSON.stringify(data, null, 2));
      callback(data);
    });
    return () => { offUpdated(); offStatus(); };
  }

  // Registers a handler (attached now if the socket exists, and to every future
  // socket instance). The returned function removes only this handler.
  private listen(event: string, handler: (data: any) => void): () => void {
    const entry = { event, handler };
    this.listeners.push(entry);
    this.socket?.on(event, handler);
    return () => {
      this.listeners = this.listeners.filter(l => l !== entry);
      this.socket?.off(event, handler);
    };
  }

  
  getSocket(): Socket | null {
    return this.socket;
  }

  
  emit(event: string, data?: any): void {
    if (!this.socket) {
      console.error('❌ Cannot emit - socket not initialized');
      return;
    }

    console.log('📤 EMITTING custom event:', event, data ? JSON.stringify(data) : '');
    this.socket.emit(event, data);
  }

  
  on(event: string, callback: (data: any) => void): () => void {
    return this.listen(event, (data: any) => {
      console.log('📥 RECEIVED custom event:', event);
      callback(data);
    });
  }
}

export default new SocketService();