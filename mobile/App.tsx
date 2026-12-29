import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Image, Linking, Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { apiFetch, fetchBranding, getToken } from './src/api';
import { cardShadow, colors } from './src/theme';
import { BrandingInfo, UserInfo } from './src/types';
import LoginScreen from './src/screens/LoginScreen';
import AttendanceScreen from './src/screens/AttendanceScreen';
import LeadsScreen from './src/screens/LeadsScreen';
import LeadDetailScreen from './src/screens/LeadDetailScreen';
import InspectionsScreen from './src/screens/InspectionsScreen';
import InspectionDetailScreen from './src/screens/InspectionDetailScreen';
import ChatScreen from './src/screens/ChatScreen';
import ProfileScreen from './src/screens/ProfileScreen';
import NotificationsModal from './src/components/NotificationsModal';
import StickyNotesModal from './src/components/StickyNotesModal';

type Tab = 'attendance' | 'leads' | 'inspections' | 'chat' | 'profile';

const APP_VERSION = '1.0.0';

function isNewerVersion(latest: string, current: string): boolean {
  const a = String(latest || '').replace(/^v/i, '').split('.').map((x) => parseInt(x, 10) || 0);
  const b = String(current || '').replace(/^v/i, '').split('.').map((x) => parseInt(x, 10) || 0);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if ((a[i] || 0) > (b[i] || 0)) return true;
    if ((a[i] || 0) < (b[i] || 0)) return false;
  }
  return false;
}

const DEFAULT_BRANDING: BrandingInfo = {
  company_name: 'ZeeWheel',
  company_tagline: 'Your Vision, Our Promise',
  theme_primary: '#ED1C24',
  theme_accent: '#10B981',
  theme_sidebar: '#0B0B0F',
  call_recording_enabled: false,
};

export default function App() {
  return (
    <SafeAreaProvider>
      <AppContent />
    </SafeAreaProvider>
  );
}

function AppContent() {
  const insets = useSafeAreaInsets();
  const [booting, setBooting] = useState(true);
  const [user, setUser] = useState<UserInfo | null>(null);
  const [branding, setBranding] = useState<BrandingInfo>(DEFAULT_BRANDING);
  const [tab, setTab] = useState<Tab>('attendance');
  const [activeLead, setActiveLead] = useState<{ id: number; autoCall?: boolean } | null>(null);
  const [activeInspectionId, setActiveInspectionId] = useState<number | null>(null);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [unreadNotifs, setUnreadNotifs] = useState(0);
  const [unreadChat, setUnreadChat] = useState(0);
  const [updateInfo, setUpdateInfo] = useState<{
    latest_version: string;
    apk_url: string;
    release_notes: string;
    force_update: boolean;
  } | null>(null);

  const loadBranding = useCallback(async () => {
    try {
      const b = await fetchBranding();
      setBranding({ ...DEFAULT_BRANDING, ...b });
    } catch {
      // keep default branding
    }
  }, []);

  const refreshCounts = useCallback(async () => {
    try {
      const [me, chat] = await Promise.all([
        apiFetch('/api/auth/me').catch(() => null),
        apiFetch('/api/chat').catch(() => null),
      ]);
      if (me?.unreadNotifications !== undefined) setUnreadNotifs(Number(me.unreadNotifications || 0));
      if (Array.isArray(chat?.groups)) {
        const c = chat.groups.reduce((acc: number, g: any) => acc + Number(g.unread_count || 0), 0);
        setUnreadChat(c);
      }
    } catch {}
  }, []);

  useEffect(() => {
    (async () => {
      await loadBranding();
      // Check for published APK update from Admin Panel
      apiFetch('/api/app-update')
        .then((u) => {
          if (u?.latest_version && u?.apk_url && isNewerVersion(u.latest_version, APP_VERSION)) {
            setUpdateInfo({
              latest_version: u.latest_version,
              apk_url: u.apk_url,
              release_notes: u.release_notes || '',
              force_update: Boolean(u.force_update),
            });
          }
        })
        .catch(() => {});

      const tok = await getToken();
      if (tok) {
        try {
          const me = await apiFetch('/api/auth/me');
          setUser(me.user || null);
          setUnreadNotifs(Number(me.unreadNotifications || 0));
        } catch {
          setUser(null);
        }
      }
      setBooting(false);
    })();
  }, [loadBranding]);

  useEffect(() => {
    if (!user) return;
    refreshCounts();
    const id = setInterval(refreshCounts, 30000);
    return () => clearInterval(id);
  }, [user, refreshCounts]);

  if (booting) {
    return (
      <View style={styles.boot}>
        <StatusBar style="dark" backgroundColor="#FFFFFF" />
        <Image source={require('./assets/logo.png')} style={styles.bootLogo} resizeMode="contain" />
        <ActivityIndicator size="small" color={branding.theme_primary} style={{ marginTop: 18 }} />
        <Text style={styles.bootText}>Loading {branding.company_name}…</Text>
      </View>
    );
  }

  if (!user) {
    return (
      <>
        <StatusBar style="light" />
        <LoginScreen
          branding={branding}
          onBrandingRefresh={loadBranding}
          onLoggedIn={(u) => {
            setUser(u);
            loadBranding();
            setTab('attendance');
          }}
        />
      </>
    );
  }

  const slug = String(user.role_slug || '').toLowerCase();
  const isInspector = slug.includes('inspect');
  const isSales =
    slug.includes('sales') ||
    slug.includes('lead') ||
    slug.includes('admin') ||
    slug.includes('manager') ||
    slug === 'super_admin';
  const showLeads = isSales || !isInspector;
  const showInspections =
    isInspector || slug.includes('admin') || slug.includes('manager') || slug === 'super_admin';
  const primary = branding.theme_primary || colors.primary;

  // Nested Detail Views
  if (activeInspectionId !== null) {
    return (
      <SafeAreaView style={styles.safeDetail} edges={['top', 'bottom', 'left', 'right']}>
        <StatusBar style="dark" backgroundColor="#FFFFFF" />
        <InspectionDetailScreen
          inspectionId={activeInspectionId}
          branding={branding}
          onBack={() => setActiveInspectionId(null)}
        />
      </SafeAreaView>
    );
  }

  if (activeLead !== null) {
    return (
      <SafeAreaView style={styles.safeDetail} edges={['top', 'bottom', 'left', 'right']}>
        <StatusBar style="dark" backgroundColor="#FFFFFF" />
        <LeadDetailScreen
          leadId={activeLead.id}
          autoCall={activeLead.autoCall}
          branding={branding}
          onBack={() => setActiveLead(null)}
          onOpenInspection={(id) => setActiveInspectionId(id)}
        />
      </SafeAreaView>
    );
  }

  const headerTitle =
    tab === 'attendance'
      ? 'Home'
      : tab === 'leads'
        ? 'Leads'
        : tab === 'inspections'
          ? 'Inspect'
          : tab === 'chat'
            ? 'Messages'
            : 'Profile';

  const headerSub = branding.company_name || 'ZeeWheel';

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <StatusBar style="dark" backgroundColor="#FFFFFF" />

      {/* Sleek Modern Minimal Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={styles.logoCard}>
            <Image source={require('./assets/logo-mark.png')} style={styles.headerLogo} resizeMode="contain" />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.headerTitle} numberOfLines={1}>{headerTitle}</Text>
            <Text style={styles.headerSub} numberOfLines={1}>{headerSub}</Text>
          </View>
        </View>
        <View style={styles.headerRight}>
          <TouchableOpacity
            onPress={() => setNotesOpen(true)}
            style={styles.bellBtn}
            activeOpacity={0.75}
            accessibilityLabel="Reminders"
          >
            <Ionicons name="alarm-outline" size={19} color={colors.text} />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setNotesOpen(true)}
            style={[styles.bellBtn, { backgroundColor: '#FEF3C7' }]}
            activeOpacity={0.75}
            accessibilityLabel="Sticky notes"
          >
            <Ionicons name="document-text-outline" size={19} color="#D97706" />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setNotifOpen(true)}
            style={styles.bellBtn}
            activeOpacity={0.75}
            accessibilityLabel="Notifications"
          >
            <Ionicons name="notifications-outline" size={20} color={colors.text} />
            {unreadNotifs > 0 ? (
              <View style={[styles.bellBadge, { backgroundColor: primary }]}>
                <Text style={styles.bellBadgeText}>{unreadNotifs > 9 ? '9+' : unreadNotifs}</Text>
              </View>
            ) : null}
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setTab('profile')}
            activeOpacity={0.8}
            style={[styles.avatarBtn, { backgroundColor: colors.dark }]}
            accessibilityLabel="My profile"
          >
            <Text style={styles.avatarText}>
              {(user.name || 'U').slice(0, 1).toUpperCase()}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Active Screen Canvas */}
      <View style={styles.canvas}>
        {tab === 'attendance' && (
          <AttendanceScreen
            user={user}
            branding={branding}
            showLeads={showLeads}
            showInspections={showInspections}
            onGoToProfile={() => setTab('profile')}
            onOpenLeadsTab={() => setTab('leads')}
            onOpenInspectionsTab={() => setTab('inspections')}
            onOpenChatTab={() => setTab('chat')}
            onSelectLead={(id) => setActiveLead({ id, autoCall: false })}
            onSelectInspection={(id) => setActiveInspectionId(id)}
          />
        )}
        {tab === 'leads' && (
          <LeadsScreen
            branding={branding}
            onSelectLead={(id, autoCall) => setActiveLead({ id, autoCall })}
          />
        )}
        {tab === 'inspections' && (
          <InspectionsScreen
            branding={branding}
            onSelectInspection={(id) => setActiveInspectionId(id)}
          />
        )}
        {tab === 'chat' && (
          <ChatScreen
            user={user}
            branding={branding}
            onUnreadChange={setUnreadChat}
          />
        )}
        {tab === 'profile' && (
          <ProfileScreen
            user={user}
            branding={branding}
            onLogout={() => {
              setUser(null);
              setActiveLead(null);
              setActiveInspectionId(null);
              setUnreadNotifs(0);
              setUnreadChat(0);
            }}
          />
        )}
      </View>

      {/* Floating Modern Obsidian Pill Footer Dock */}
      <View style={[styles.dockOuter, { paddingBottom: Math.max(insets.bottom, 10) }]} pointerEvents="box-none">
        <View style={styles.dock}>
          <DockItem
            icon="grid"
            label="Home"
            active={tab === 'attendance'}
            color={primary}
            onPress={() => setTab('attendance')}
          />
          {showLeads && (
            <DockItem
              icon="flame"
              label="Leads"
              active={tab === 'leads'}
              color={primary}
              onPress={() => setTab('leads')}
            />
          )}
          {showInspections && (
            <DockItem
              icon="shield-checkmark"
              label="Inspect"
              active={tab === 'inspections'}
              color={primary}
              onPress={() => setTab('inspections')}
            />
          )}
          <DockItem
            icon="chatbubbles"
            label="Chat"
            active={tab === 'chat'}
            color={primary}
            badge={unreadChat}
            onPress={() => setTab('chat')}
          />
          <DockItem
            icon="person"
            label="Me"
            active={tab === 'profile'}
            color={primary}
            onPress={() => setTab('profile')}
          />
        </View>
      </View>

      {/* Notifications Sheet */}
      <NotificationsModal
        visible={notifOpen}
        primary={primary}
        onClose={() => setNotifOpen(false)}
        onUnreadChange={setUnreadNotifs}
      />

      {/* Sticky Notes & Reminders Sheet */}
      <StickyNotesModal
        visible={notesOpen}
        primary={primary}
        onClose={() => setNotesOpen(false)}
      />

      {/* In-App APK Update Modal (Controlled from Admin Panel -> App Updates) */}
      <Modal visible={Boolean(updateInfo)} transparent animationType="fade">
        <View style={styles.updateBackdrop}>
          <View style={styles.updateCard}>
            <View style={[styles.updateIconBox, { backgroundColor: `${primary}18` }]}>
              <Ionicons name="cloud-download" size={28} color={primary} />
            </View>
            <Text style={styles.updateTitle}>Update Available</Text>
            <Text style={styles.updateVer}>
              v{APP_VERSION} → <Text style={{ color: primary, fontWeight: '900' }}>v{updateInfo?.latest_version}</Text>
            </Text>
            {updateInfo?.release_notes ? (
              <Text style={styles.updateNotes}>{updateInfo.release_notes}</Text>
            ) : (
              <Text style={styles.updateNotes}>
                A new version of {branding.company_name} is ready. Download &amp; install for the latest features and fixes.
              </Text>
            )}
            <TouchableOpacity
              onPress={() => updateInfo?.apk_url && Linking.openURL(updateInfo.apk_url)}
              style={[styles.updateBtn, { backgroundColor: primary }]}
            >
              <Ionicons name="download-outline" size={18} color="#FFFFFF" />
              <Text style={styles.updateBtnText}>Download &amp; Install APK</Text>
            </TouchableOpacity>
            {!updateInfo?.force_update ? (
              <TouchableOpacity onPress={() => setUpdateInfo(null)} style={styles.updateLater}>
                <Text style={styles.updateLaterText}>Maybe Later</Text>
              </TouchableOpacity>
            ) : (
              <Text style={styles.forceHint}>This update is required to continue.</Text>
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function DockItem({
  icon,
  label,
  active,
  color,
  badge,
  onPress,
}: {
  icon: any;
  label: string;
  active: boolean;
  color: string;
  badge?: number;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.8}
      style={[styles.dockItem, active && { backgroundColor: color }]}
    >
      <View style={styles.dockIconWrap}>
        <Ionicons
          name={active ? icon : `${icon}-outline`}
          size={20}
          color={active ? '#FFFFFF' : '#A1A1AA'}
        />
        {badge && badge > 0 ? (
          <View style={[styles.dockBadge, { backgroundColor: active ? '#FFFFFF' : '#25D366' }]}>
            <Text style={[styles.dockBadgeText, { color: active ? color : '#FFFFFF' }]}>
              {badge > 9 ? '9+' : badge}
            </Text>
          </View>
        ) : null}
      </View>
      {active ? <Text style={styles.dockLabelActive}>{label}</Text> : null}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  boot: { flex: 1, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32 },
  bootLogo: { width: '78%', height: 84 },
  bootText: { color: colors.muted, fontSize: 12, fontWeight: '600', marginTop: 10 },
  safe: { flex: 1, backgroundColor: '#FFFFFF' },
  safeDetail: { flex: 1, backgroundColor: '#FFFFFF' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 12,
    backgroundColor: '#FFFFFF',
    zIndex: 10,
    ...cardShadow,
    shadowOpacity: 0.04,
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, minWidth: 0, marginRight: 8 },
  logoCard: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#F2F4F7',
    ...cardShadow,
  },
  headerLogo: { width: 24, height: 24 },
  headerTitle: { fontSize: 19, fontWeight: '900', color: colors.text, letterSpacing: -0.4 },
  headerSub: { fontSize: 11, fontWeight: '600', color: colors.muted, marginTop: -1 },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 0 },
  bellBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: '#F2F4F7',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  bellBadge: {
    position: 'absolute',
    top: 4,
    right: 4,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  bellBadgeText: { color: '#FFFFFF', fontSize: 9, fontWeight: '900' },
  avatarBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 15, fontWeight: '800', color: '#FFFFFF' },
  canvas: { flex: 1, backgroundColor: colors.bg },
  dockOuter: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 18,
    paddingTop: 6,
  },
  dock: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#0E0E12',
    borderRadius: 28,
    padding: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.28,
    shadowRadius: 18,
    elevation: 14,
  },
  dockItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 46,
    borderRadius: 22,
  },
  dockIconWrap: { position: 'relative' },
  dockLabelActive: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  dockBadge: {
    position: 'absolute',
    top: -6,
    right: -9,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    paddingHorizontal: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dockBadgeText: { fontSize: 9, fontWeight: '900' },
  updateBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(9,9,11,0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  updateCard: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 26,
    padding: 24,
    alignItems: 'center',
  },
  updateIconBox: {
    width: 60,
    height: 60,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  updateTitle: { fontSize: 20, fontWeight: '900', color: colors.text },
  updateVer: { fontSize: 13, color: colors.muted, marginTop: 4, fontWeight: '600' },
  updateNotes: {
    fontSize: 13,
    color: '#52525B',
    textAlign: 'center',
    marginTop: 12,
    lineHeight: 19,
  },
  updateBtn: {
    marginTop: 20,
    width: '100%',
    height: 48,
    borderRadius: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  updateBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  updateLater: { marginTop: 12, paddingVertical: 6, paddingHorizontal: 14 },
  updateLaterText: { fontSize: 13, fontWeight: '700', color: colors.muted },
  forceHint: { marginTop: 12, fontSize: 11, fontWeight: '700', color: colors.danger },
});
