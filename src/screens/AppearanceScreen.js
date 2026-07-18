import React from 'react';
import { View, Text, StyleSheet, SafeAreaView, TouchableOpacity } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS } from '../utils/colors';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import Card from '../components/Card';

export default function AppearanceScreen({ navigation }) {
  const { isDarkMode, toggleTheme } = useTheme();
  const { t } = useLanguage();

  const ThemeOption = ({ title, icon, active, onPress }) => (
    <TouchableOpacity style={styles.optionRow} onPress={onPress}>
      <View style={styles.optionLeft}>
        <MaterialCommunityIcons name={icon} size={24} color={active ? COLORS.primary : COLORS.gray} style={styles.icon} />
        <Text style={[styles.optionText, { color: isDarkMode ? '#FFF' : COLORS.text }]}>{title}</Text>
      </View>
      {active && <MaterialCommunityIcons name="check-circle" size={24} color={COLORS.primary} />}
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: isDarkMode ? '#121212' : COLORS.background }]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={isDarkMode ? '#FFF' : COLORS.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: isDarkMode ? '#FFF' : COLORS.primary }]}>{t('appearance')}</Text>
        <View style={{ width: 24 }} />
      </View>

      <View style={styles.content}>
        <Card style={[styles.card, { backgroundColor: isDarkMode ? '#1E1E1E' : '#FFF' }]}>
          <ThemeOption 
            title={t('light_mode')} 
            icon="weather-sunny" 
            active={!isDarkMode} 
            onPress={() => toggleTheme(false)} 
          />
          <View style={[styles.divider, { backgroundColor: isDarkMode ? '#333' : '#E5E7EB' }]} />
          <ThemeOption 
            title={t('dark_mode')} 
            icon="weather-night" 
            active={isDarkMode} 
            onPress={() => toggleTheme(true)} 
          />
        </Card>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 10,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  content: {
    padding: 20,
  },
  card: {
    padding: 16,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
  },
  optionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  icon: {
    marginRight: 16,
  },
  optionText: {
    fontSize: 16,
  },
  divider: {
    height: 1,
    marginVertical: 4,
  }
});
