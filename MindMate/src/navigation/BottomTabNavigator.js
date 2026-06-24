import React from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
} from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS } from '../utils/colors';
import SageMascot from '../components/SageMascot';

import DashboardScreen    from '../screens/DashboardScreen';
import AppointmentsScreen from '../screens/AppointmentsScreen';
import ChatbotScreen      from '../screens/ChatbotScreen';
import MindSpaceScreen    from '../screens/MindSpaceScreen';
import ProfileScreen      from '../screens/ProfileScreen';

const Tab = createBottomTabNavigator();

// ── Sizing ────────────────────────────────────────────────────────────────────
const BAR_H      = 60;   // visible white bar height
const FAB_SIZE   = 80;   // circle diameter (75–85px spec)
const FAB_BOTTOM = 16;   // gap between FAB bottom and wrapper bottom
// Wrapper must fully contain the FAB so touch events register everywhere
const WRAPPER_H  = FAB_BOTTOM + FAB_SIZE + 6;   // 102px total

const SAGE_GREEN   = '#16A34A';
const SAGE_PRESSED = '#15803D';

// ── Regular tab config (Sage is handled as a standalone FAB) ──────────────────
const LEFT_TABS = [
  { routeIndex: 0, name: 'Dashboard',    label: 'Home',       icon: 'home-outline',     iconActive: 'home' },
  { routeIndex: 1, name: 'Appointments', label: 'Appointment',icon: 'calendar-outline', iconActive: 'calendar' },
];
const RIGHT_TABS = [
  { routeIndex: 3, name: 'MindSpace', label: 'MindSpace', icon: 'account-group-outline', iconActive: 'account-group' },
  { routeIndex: 4, name: 'Profile',   label: 'Profile',   icon: 'account-outline',       iconActive: 'account' },
];

// ── Custom tab bar ────────────────────────────────────────────────────────────
function CustomTabBar({ state, navigation }) {
  const active = state.index;
  const { bottom: safeBottom } = useSafeAreaInsets();

  // Hide entire nav while user is inside Sage Assistant (index 2)
  if (active === 2) {
    return <View style={{ height: 0 }} />;
  }

  function navigate(routeName, routeIndex) {
    const event = navigation.emit({
      type: 'tabPress',
      target: state.routes[routeIndex]?.key,
      canPreventDefault: true,
    });
    if (!event.defaultPrevented) navigation.navigate(routeName);
  }

  const hugoActive = active === 2;

  return (
    <View style={[styles.wrapper, { height: WRAPPER_H + safeBottom }]}>

      {/* ── White bar — extends into the safe area so nothing shows below ── */}
      <View style={[styles.bar, { height: BAR_H + safeBottom, paddingBottom: safeBottom }]}>
        {LEFT_TABS.map(tab => (
          <TabItem
            key={tab.name}
            tab={tab}
            isActive={active === tab.routeIndex}
            onPress={() => navigate(tab.name, tab.routeIndex)}
          />
        ))}

        {/* Centre gap for FAB */}
        <View style={styles.fabGap} />

        {RIGHT_TABS.map(tab => (
          <TabItem
            key={tab.name}
            tab={tab}
            isActive={active === tab.routeIndex}
            onPress={() => navigate(tab.name, tab.routeIndex)}
          />
        ))}
      </View>

      {/* ── Sage FAB — exactly centred, floating above the visible bar ── */}
      <View style={[styles.fabContainer, { bottom: FAB_BOTTOM + safeBottom }]} pointerEvents="box-none">
        <TouchableOpacity
          style={[styles.fab, hugoActive && styles.fabPressed]}
          onPress={() => navigate('Chatbot', 2)}
          activeOpacity={0.88}
        >
          {/* top-half highlight → gradient illusion */}
          <View style={styles.fabHighlight} />
          <SageMascot size={58} showParticles={false} />
        </TouchableOpacity>
        <Text style={[styles.fabLabel, hugoActive && styles.fabLabelActive]}>
          Sage
        </Text>
      </View>

    </View>
  );
}

// ── Regular tab item ──────────────────────────────────────────────────────────
function TabItem({ tab, isActive, onPress }) {
  return (
    <TouchableOpacity style={styles.tabItem} onPress={onPress} activeOpacity={0.65}>
      {isActive && <View style={styles.activePill} />}
      <MaterialCommunityIcons
        name={isActive ? tab.iconActive : tab.icon}
        size={24}
        color={isActive ? COLORS.primary : '#9CA3AF'}
      />
      <Text style={[styles.tabLabel, isActive && styles.tabLabelActive]}>
        {tab.label}
      </Text>
    </TouchableOpacity>
  );
}

// ── Navigator ─────────────────────────────────────────────────────────────────
export default function BottomTabNavigator() {
  return (
    <Tab.Navigator
      tabBar={props => <CustomTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          position: 'absolute',
          backgroundColor: 'transparent',
          elevation: 0,
          shadowOpacity: 0,
          borderTopWidth: 0,
          bottom: 0,
          left: 0,
          right: 0,
        },
      }}
    >
      {/* Indices 0–4; Sage must sit at index 2 */}
      <Tab.Screen name="Dashboard"    component={DashboardScreen} />
      <Tab.Screen name="Appointments" component={AppointmentsScreen} />
      <Tab.Screen name="Chatbot"      component={ChatbotScreen} />
      <Tab.Screen name="MindSpace"    component={MindSpaceScreen} />
      <Tab.Screen name="Profile"      component={ProfileScreen} />
    </Tab.Navigator>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({

  // Wrapper — white background fills the full FAB float zone, no gray bleed-through
  wrapper: {
    width: '100%',
    height: WRAPPER_H,
    backgroundColor: '#fff',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 20,
  },

  // White tab bar — layout only; shadow/border live on wrapper
  bar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
  },

  // Regular tab item
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 8,
    gap: 3,
  },
  activePill: {
    position: 'absolute',
    top: 0,
    width: 28,
    height: 3,
    borderRadius: 2,
    backgroundColor: COLORS.primary,
  },
  tabLabel: {
    fontSize: 10,
    color: '#9CA3AF',
    fontWeight: '500',
  },
  tabLabelActive: {
    color: COLORS.primary,
    fontWeight: '700',
  },

  // Transparent gap in the bar where the FAB sits
  fabGap: {
    width: FAB_SIZE + 20,
  },

  // Absolutely-centred container for FAB circle + label (bottom set dynamically via inline style)
  fabContainer: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 100,
  },

  // Sage circle
  fab: {
    width: FAB_SIZE,
    height: FAB_SIZE,
    borderRadius: FAB_SIZE / 2,
    backgroundColor: SAGE_GREEN,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    shadowColor: '#14532D',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.40,
    shadowRadius: 16,
    elevation: 16,
  },
  fabPressed: {
    backgroundColor: SAGE_PRESSED,
  },
  fabHighlight: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: FAB_SIZE / 2,
    borderTopLeftRadius: FAB_SIZE / 2,
    borderTopRightRadius: FAB_SIZE / 2,
    backgroundColor: 'rgba(255,255,255,0.22)',
  },

  fabLabel: {
    marginTop: 5,
    fontSize: 11,
    color: '#9CA3AF',
    fontWeight: '600',
  },
  fabLabelActive: {
    color: SAGE_GREEN,
    fontWeight: '700',
  },
});
