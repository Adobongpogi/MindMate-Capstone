import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Image, StyleSheet, View } from 'react-native';

const SAGE_LOGO = require('../../assets/SageLogo.png');

export default function SageMascot({
  size = 48,
  animated = true,
  nudgeKey = 0,
  showParticles = true,
  style,
}) {
  const float = useRef(new Animated.Value(0)).current;
  const breathe = useRef(new Animated.Value(1)).current;
  const pulse = useRef(new Animated.Value(0)).current;
  const nudge = useRef(new Animated.Value(0)).current;
  const particleA = useRef(new Animated.Value(0)).current;
  const particleB = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!animated) return undefined;

    const floatLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(float, { toValue: -8, duration: 850, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(float, { toValue: 0, duration: 650, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(float, { toValue: 4, duration: 500, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(float, { toValue: 0, duration: 650, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ])
    );

    const breatheLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(breathe, { toValue: 1.03, duration: 1400, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(breathe, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ])
    );

    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 1400, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 600, easing: Easing.in(Easing.quad), useNativeDriver: true }),
      ])
    );

    const leafLoopA = Animated.loop(
      Animated.sequence([
        Animated.timing(particleA, { toValue: 1, duration: 2800, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(particleA, { toValue: 0, duration: 0, useNativeDriver: true }),
      ])
    );

    const leafLoopB = Animated.loop(
      Animated.sequence([
        Animated.timing(particleB, { toValue: 1, duration: 3200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(particleB, { toValue: 0, duration: 0, useNativeDriver: true }),
      ])
    );

    floatLoop.start();
    breatheLoop.start();
    pulseLoop.start();
    leafLoopA.start();
    leafLoopB.start();

    return () => {
      floatLoop.stop();
      breatheLoop.stop();
      pulseLoop.stop();
      leafLoopA.stop();
      leafLoopB.stop();
    };
  }, [animated, breathe, float, particleA, particleB, pulse]);

  useEffect(() => {
    if (!animated || !nudgeKey) return;
    Animated.sequence([
      Animated.timing(nudge, { toValue: 1, duration: 150, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(nudge, { toValue: 0, duration: 150, easing: Easing.in(Easing.quad), useNativeDriver: true }),
    ]).start();
  }, [animated, nudge, nudgeKey]);

  const particleSize = Math.max(3, Math.round(size * 0.11));
  const imageSize = size;
  const containerSize = Math.round(size * 1.38);

  const nudgeX = nudge.interpolate({ inputRange: [0, 1], outputRange: [0, 5] });
  const nudgeY = nudge.interpolate({ inputRange: [0, 1], outputRange: [0, -3] });
  const glowScale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.18] });
  const glowOpacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.24, 0.04] });

  return (
    <View style={[styles.wrap, { width: containerSize, height: containerSize }, style]} pointerEvents="none">
      <Animated.View
        style={[
          styles.glow,
          {
            width: size * 1.12,
            height: size * 1.12,
            borderRadius: size,
            opacity: glowOpacity,
            transform: [{ scale: glowScale }],
          },
        ]}
      />

      {showParticles && (
        <>
          <Animated.Text
            style={[
              styles.leaf,
              {
                fontSize: particleSize,
                left: size * 0.08,
                top: size * 0.34,
                opacity: particleA.interpolate({ inputRange: [0, 0.25, 0.85, 1], outputRange: [0, 0.85, 0.65, 0] }),
                transform: [
                  { translateY: particleA.interpolate({ inputRange: [0, 1], outputRange: [6, -8] }) },
                  { translateX: particleA.interpolate({ inputRange: [0, 1], outputRange: [0, -3] }) },
                ],
              },
            ]}
          >
            🌿
          </Animated.Text>
          <Animated.Text
            style={[
              styles.leaf,
              {
                fontSize: particleSize,
                right: size * 0.1,
                top: size * 0.18,
                opacity: particleB.interpolate({ inputRange: [0, 0.3, 0.82, 1], outputRange: [0, 0.75, 0.55, 0] }),
                transform: [
                  { translateY: particleB.interpolate({ inputRange: [0, 1], outputRange: [4, -7] }) },
                  { translateX: particleB.interpolate({ inputRange: [0, 1], outputRange: [0, 4] }) },
                ],
              },
            ]}
          >
            ✦
          </Animated.Text>
        </>
      )}

      <Animated.View
        style={[
          styles.imageWrap,
          {
            width: imageSize,
            height: imageSize,
            borderRadius: imageSize / 2,
            transform: [
              { translateY: Animated.add(float, nudgeY) },
              { translateX: nudgeX },
              { scale: breathe },
            ],
          },
        ]}
      >
        <Image source={SAGE_LOGO} style={styles.image} resizeMode="cover" />
      </Animated.View>
    </View>
  );
}

export function SageStatusDot({ size = 8, style }) {
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 1000, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 1000, easing: Easing.in(Easing.quad), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  return (
    <View style={[styles.statusDotWrap, { width: size * 2.4, height: size * 2.4 }, style]}>
      <Animated.View
        style={[
          styles.statusPulse,
          {
            width: size * 2.4,
            height: size * 2.4,
            borderRadius: size * 1.2,
            opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.28, 0] }),
            transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] }) }],
          },
        ]}
      />
      <View style={[styles.statusDot, { width: size, height: size, borderRadius: size / 2 }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  glow: {
    position: 'absolute',
    backgroundColor: '#86EFAC',
    shadowColor: '#22C55E',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
    shadowRadius: 14,
    elevation: 4,
  },
  imageWrap: {
    overflow: 'hidden',
    backgroundColor: '#DCFCE7',
    borderWidth: 1,
    borderColor: 'rgba(187, 247, 208, 0.75)',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  leaf: {
    position: 'absolute',
    color: '#22C55E',
  },
  statusDotWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusPulse: {
    position: 'absolute',
    backgroundColor: '#86EFAC',
  },
  statusDot: {
    backgroundColor: '#4ADE80',
  },
});
