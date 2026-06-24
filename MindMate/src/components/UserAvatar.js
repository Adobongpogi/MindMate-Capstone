import React, { useState } from 'react';
import { View, Image, Text, StyleSheet } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS } from '../utils/colors';

function getInitials(name) {
  if (!name) return '?';
  return name
    .trim()
    .split(/\s+/)
    .map(w => w[0] || '')
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

export default function UserAvatar({
  photoURL,
  name,
  size = 40,
  isAnonymous = false,
  style,
}) {
  const [imgError, setImgError] = useState(false);
  const radius = size / 2;

  if (isAnonymous) {
    return (
      <View style={[styles.base, { width: size, height: size, borderRadius: radius, backgroundColor: '#F3F4F6' }, style]}>
        <MaterialCommunityIcons name="incognito" size={size * 0.48} color="#6B7280" />
      </View>
    );
  }

  if (photoURL && !imgError) {
    return (
      <Image
        source={{ uri: photoURL }}
        style={[styles.base, { width: size, height: size, borderRadius: radius }, style]}
        onError={() => setImgError(true)}
      />
    );
  }

  // Initials fallback
  const initials = getInitials(name);
  const bg = COLORS.primary;
  return (
    <View style={[styles.base, { width: size, height: size, borderRadius: radius, backgroundColor: bg }, style]}>
      <Text style={[styles.initials, { fontSize: Math.max(size * 0.35, 10) }]}>
        {initials}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  initials: {
    color: '#fff',
    fontWeight: '700',
    letterSpacing: 0.5,
  },
});
