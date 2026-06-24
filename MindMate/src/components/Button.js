import React from 'react';
import { TouchableOpacity, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { COLORS } from '../utils/colors';

const Button = ({ title, onPress, type = 'primary', loading = false, disabled = false, style, textStyle }) => {
  const isPrimary = type === 'primary';
  const isSecondary = type === 'secondary';
  const isOutline = type === 'outline';

  let bgColor = COLORS.primary;
  let textColor = COLORS.white;
  let borderColor = 'transparent';

  if (isSecondary) {
    bgColor = COLORS.secondary;
  } else if (isOutline) {
    bgColor = 'transparent';
    textColor = COLORS.primary;
    borderColor = COLORS.primary;
  }

  if (disabled) {
    bgColor = COLORS.lightGray;
    textColor = COLORS.gray;
    borderColor = 'transparent';
  }

  return (
    <TouchableOpacity
      style={[
        styles.button,
        { backgroundColor: bgColor, borderColor: borderColor, borderWidth: isOutline ? 1 : 0 },
        style
      ]}
      onPress={onPress}
      disabled={disabled || loading}
      activeOpacity={0.8}
    >
      {loading ? (
        <ActivityIndicator color={textColor} />
      ) : (
        <Text style={[styles.text, { color: textColor }, textStyle]}>
          {title}
        </Text>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  button: {
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    marginVertical: 8,
  },
  text: {
    fontSize: 16,
    fontWeight: '600',
  },
});

export default Button;
