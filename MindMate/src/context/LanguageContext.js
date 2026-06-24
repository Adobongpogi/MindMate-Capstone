import React, { createContext, useState, useContext, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const LanguageContext = createContext();

const translations = {
  en: {
    // Shared
    loading: 'Loading...',
    save: 'Save',
    cancel: 'Cancel',
    success: 'Success',
    error: 'Error',
    
    // Settings Main
    settings: 'Settings',
    general: 'General',
    appearance: 'Appearance',
    language: 'Language',
    preferences: 'Preferences',
    notifications: 'Notifications',
    privacy_options: 'Privacy Options',
    account_management: 'Account Management',
    sign_out: 'Sign Out',
    sign_out_confirm: 'Are you sure you want to sign out?',
    
    // Appearance
    light_mode: 'Light Mode',
    dark_mode: 'Dark Mode',
    
    // Language
    english: 'English',
    filipino: 'Filipino',
    
    // Privacy
    privacy_settings: 'Privacy Settings',
    data_sharing: 'Data Sharing',
    data_sharing_desc: 'Allow MindMate to collect anonymous usage data to improve the app.',
    public_profile: 'Public Profile',
    public_profile_desc: 'Allow counselors to view your basic profile details before sessions.',

    // Account
    account_info: 'Account Information',
    name: 'Name',
    email: 'Email',
    edit_profile: 'Edit Profile',
    enter_name: 'Enter new display name',
    change_password: 'Change Password',
    delete_account: 'Delete Account',
    delete_warning: 'This action is permanent and cannot be undone. All your data, appointments, and chat history will be erased.',
    confirm_delete_title: 'Delete Account?',
    confirm_delete_prompt: 'Type "DELETE" below to confirm account deletion:',
  },
  fil: {
    // Shared
    loading: 'Naglo-load...',
    save: 'I-save',
    cancel: 'Kanselahin',
    success: 'Tagumpay',
    error: 'Error',
    
    // Settings Main
    settings: 'Mga Setting',
    general: 'Pangkalahatan',
    appearance: 'Anyo (Appearance)',
    language: 'Wika',
    preferences: 'Mga Kagustuhan',
    notifications: 'Mga Abiso',
    privacy_options: 'Opsyong Pang-Pribado',
    account_management: 'Pamamahala ng Account',
    sign_out: 'Mag-Sign Out',
    sign_out_confirm: 'Sigurado ka bang nais mong mag-sign out?',
    
    // Appearance
    light_mode: 'Maliwanag na Tema',
    dark_mode: 'Madilim na Tema',
    
    // Language
    english: 'Ingles (English)',
    filipino: 'Filipino (Tagalog)',
    
    // Privacy
    privacy_settings: 'Pribadong Setting',
    data_sharing: 'Pagbabahagi ng Datos',
    data_sharing_desc: 'Payagan ang MindMate na kolektahin ang paggamit ng data upang mapabuti ang app.',
    public_profile: 'Pampublikong Profile',
    public_profile_desc: 'Payagan ang mga counselor na makita ang iyong profile bago ang mga session.',

    // Account
    account_info: 'Impormasyon ng Account',
    name: 'Pangalan',
    email: 'Email',
    edit_profile: 'I-edit ang Profile',
    enter_name: 'Ilagay ang bagong pangalan',
    change_password: 'Palitan ang Password',
    delete_account: 'Burahin ang Account',
    delete_warning: 'Ang pagkilos na ito ay hindi na mababawi. Mabubura ang iyong data, mga session, at chat history.',
    confirm_delete_title: 'Burahin ang Account?',
    confirm_delete_prompt: 'I-type ang "DELETE" sa ibaba upang kumpirmahin:',
  }
};

export const LanguageProvider = ({ children }) => {
  const [language, setLanguage] = useState('en');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadLanguage();
  }, []);

  const loadLanguage = async () => {
    try {
      const stored = await AsyncStorage.getItem('@language');
      if (stored && (stored === 'en' || stored === 'fil')) {
        setLanguage(stored);
      }
    } catch (e) {
      console.warn('Failed to load language', e);
    } finally {
      setLoading(false);
    }
  };

  const changeLanguage = async (newLang) => {
    try {
      setLanguage(newLang);
      await AsyncStorage.setItem('@language', newLang);
    } catch (e) {
      console.warn('Failed to save language', e);
    }
  };

  // Translation function
  const t = (key) => {
    const dict = translations[language];
    return dict[key] || translations['en'][key] || key;
  };

  return (
    <LanguageContext.Provider value={{ language, changeLanguage, t, loading }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => useContext(LanguageContext);
