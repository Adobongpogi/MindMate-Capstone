import React, { useState } from 'react';
import { View, Text, StyleSheet, SafeAreaView, TouchableOpacity, Alert, KeyboardAvoidingView, Platform, ScrollView, Modal, TextInput } from 'react-native';
import { COLORS } from '../utils/colors';
import Button from '../components/Button';
import Input from '../components/Input';
import { MaterialCommunityIcons, Ionicons } from '@expo/vector-icons';
import { createUserWithEmailAndPassword, sendEmailVerification } from 'firebase/auth';
import { auth } from '../utils/firebase';
import { createUserProfile } from '../services/userService';
import { notifyStudentRegistered } from '../services/notificationService';
import { logUserRegistered } from '../services/activityLogService';

export default function RegisterScreen({ navigation }) {
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  
  // Form State
  const [studentId, setStudentId] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [yearLevel, setYearLevel] = useState('');
  const [course, setCourse] = useState('');
  const [yearModalVisible, setYearModalVisible] = useState(false);
  const [courseModalVisible, setCourseModalVisible] = useState(false);
  const [termsVisible, setTermsVisible] = useState(false);
  const [privacyVisible, setPrivacyVisible] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [editingField, setEditingField] = useState(null);
  const [showPassword, setShowPassword] = useState(false);

  // Progressive Validation
  const handleNextStep1 = () => {
    if (!studentId || !email || !password) {
      Alert.alert('Error', 'Please fill in all fields (Student Number, Personal Email, Password).');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      Alert.alert('Error', 'Please enter a valid personal email address.');
      return;
    }
    if (password.length < 6) {
      Alert.alert('Error', 'Password must be at least 6 characters.');
      return;
    }
    setStep(2);
  };

  const handleNextStep2 = () => {
    if (!name || !yearLevel || !course) {
      Alert.alert('Required', 'Please fully fill out your Personal Information, Year Level, and Course.');
      return;
    }
    setStep(3);
  };

  const handleNextStep3 = () => {
    if (!termsAccepted) {
      Alert.alert('Error', 'You must agree to the Terms of Service and Privacy Policy to create an account.');
      return;
    }
    // Visually proceed to Success screen; Account creation delayed to final button
    setStep(4);
  };

  // The actual Firebase Trigger linked to the "Proceed to Login" button on Step 4
  const handleFinalCreationAndLogin = async () => {
    setLoading(true);
    try {
      // 1. Create user credential
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);

      // 2. Save full profile to Firestore
      await createUserProfile(cred.user.uid, {
        name,
        email: email.trim(),
        studentId,
        yearLevel,
        course,
      });

      // 3. Fire-and-forget background tasks
      notifyStudentRegistered({
        userId: cred.user.uid,
        name,
        studentId,
      }).catch((err) => console.error('Registration notification failed:', err));
      logUserRegistered(name, cred.user.uid).catch(() => {});

      // 4. Send verification email with proper error handling
      try {
        await sendEmailVerification(cred.user);
        Alert.alert('Email Sent', 'Verification email sent successfully. Please check your Gmail inbox or Spam folder.');
      } catch (emailErr) {
        // Log but don't block. User can resend from verification screen.
        console.warn('sendEmailVerification failed:', emailErr.code, emailErr.message);
      }

      setLoading(false);

      // 5. Navigate to dedicated verification screen (do NOT sign out here)
      //    EmailVerificationScreen will handle sign-out after user confirms
      navigation.navigate('EmailVerification', { email: email.trim() });

    } catch (error) {
      setLoading(false);
      let msg = 'An unexpected error occurred.';
      if (error.code === 'auth/email-already-in-use') {
        msg = 'This email is already registered. Please log in instead.';
      } else if (error.code === 'auth/invalid-email') {
        msg = 'Please enter a valid personal email address.';
      } else if (error.code === 'auth/weak-password') {
        msg = 'Password is too weak. Please use at least 6 characters.';
      } else if (error.code === 'auth/network-request-failed') {
        msg = 'Network error. Please check your internet connection and try again.';
      } else {
        msg += `\n\nTechnical details: ${error.message}`;
      }
      Alert.alert('Registration Failed', msg);
      setStep(1);
    }
  };


  // Helper Components
  const ProgressBar = () => (
    <View style={styles.progressWrapper}>
      <Text style={styles.progressText}>Step {step} of 4</Text>
      <View style={styles.progressBarBg}>
        <View style={[styles.progressBarFill, { width: `${(step / 4) * 100}%` }]} />
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.content}>
        <ScrollView contentContainerStyle={styles.scroll}>
          
          {/* Global Back Button (hidden on Step 4) */}
          {step < 4 && (
            <TouchableOpacity onPress={() => step > 1 ? setStep(step - 1) : navigation.goBack()} style={styles.backButton}>
              <MaterialCommunityIcons name="arrow-left" size={24} color={COLORS.text} />
            </TouchableOpacity>
          )}

          {/* Flow 1: Credentials */}
          {step === 1 && (
            <View style={styles.stepContainer}>
              <View style={styles.header}>
                <Text style={styles.title}>Hi Student! Let's Get You Started</Text>
                <Text style={styles.headerDescription}>
                  Please enter your Student Number and personal email address to continue. Use your personal email (Gmail, Yahoo, Outlook, etc.) for account verification and login.
                </Text>
              </View>
              <ProgressBar />

              <View style={styles.card}>
                <Input label="Student Number" placeholder="Enter your Student Number" value={studentId} onChangeText={setStudentId} autoCapitalize="none" />
                <Text style={styles.subtext}>Your ID is provided by your school. Example: 11-23021</Text>

                <Input label="Personal Email Address" placeholder="yourname@gmail.com" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />

                <Input label="Password" placeholder="Enter your Password" value={password} onChangeText={setPassword} secureTextEntry />
                <Text style={styles.subtext}>Enter your password. Example: 12345678</Text>
              </View>

              <Button title="Next" onPress={handleNextStep1} style={styles.actionBtn} icon="arrow-right" rightIcon />
              <View style={styles.loginContainer}>
                <Text style={styles.loginText}>Already have an account? </Text>
                <TouchableOpacity onPress={() => navigation.navigate('Login')}>
                  <Text style={styles.loginLink}>Log In</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* Flow 2: Personal Information */}
          {step === 2 && (
            <View style={styles.stepContainer}>
              <View style={styles.header}>
                <Text style={styles.title}>Tell Us About You!</Text>
                <Text style={styles.subtitle}>We'd love to know more about you!</Text>
              </View>
              <ProgressBar />

              <View style={styles.card}>
                <Input label="Full Name" placeholder="Enter your Full Name" value={name} onChangeText={setName} />
                
                <View style={styles.pickerContainer}>
                  <Text style={styles.pickerLabel}>Year Level</Text>
                  <TouchableOpacity
                    style={styles.modalInput}
                    onPress={() => setYearModalVisible(true)}
                  >
                    <Text style={{ color: yearLevel ? "#000" : "#9CA3AF", fontSize: 16 }}>
                      {yearLevel || "Select Year Level"}
                    </Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.pickerContainer}>
                  <Text style={styles.pickerLabel}>Course</Text>
                  <TouchableOpacity
                    style={styles.modalInput}
                    onPress={() => setCourseModalVisible(true)}
                  >
                    <Text style={{ color: course ? "#000" : "#9CA3AF", fontSize: 16 }}>
                      {course || "Select Department"}
                    </Text>
                  </TouchableOpacity>
                </View>

                {/* Modals that pop up from options */}
                <Modal visible={yearModalVisible} transparent animationType="slide">
                  <View style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                      <ScrollView>
                        {["Freshman (1st year)", "Sophomore (2nd year)", "Junior (3rd year)", "Senior (4th year)"].map((item) => (
                          <TouchableOpacity
                            key={item}
                            style={styles.option}
                            onPress={() => {
                              setYearLevel(item);
                              setYearModalVisible(false);
                            }}
                          >
                            <Text style={{ fontSize: 16, color: '#013237' }}>{item}</Text>
                          </TouchableOpacity>
                        ))}
                        <TouchableOpacity style={[styles.option, { borderBottomWidth: 0, marginTop: 10 }]} onPress={() => setYearModalVisible(false)}>
                          <Text style={{ color: '#EF4444', textAlign: 'center', fontWeight: 'bold', fontSize: 16 }}>Cancel</Text>
                        </TouchableOpacity>
                      </ScrollView>
                    </View>
                  </View>
                </Modal>

                <Modal visible={courseModalVisible} transparent animationType="slide">
                  <View style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                      <ScrollView showsVerticalScrollIndicator={false}>
                        {[
                          "School of Computer and Information Sciences (SCIS)",
                          "School of Law",
                          "School of Social and Natural Sciences (SSNS)",
                          "School of Business and Accountancy (SBA)",
                          "School of Teacher Education (STED)",
                          "School of Nursing and Allied Health Sciences (SNAHS)",
                          "College of Criminal Justice Education (CCJE)",
                          "College of Engineering and Architecture (CEA)"
                        ].map((item) => (
                          <TouchableOpacity
                            key={item}
                            style={styles.option}
                            onPress={() => {
                              setCourse(item);
                              setCourseModalVisible(false);
                            }}
                          >
                            <Text style={{ fontSize: 16, color: '#013237' }}>{item}</Text>
                          </TouchableOpacity>
                        ))}
                        <TouchableOpacity style={[styles.option, { borderBottomWidth: 0, marginTop: 10 }]} onPress={() => setCourseModalVisible(false)}>
                          <Text style={{ color: '#EF4444', textAlign: 'center', fontWeight: 'bold', fontSize: 16 }}>Cancel</Text>
                        </TouchableOpacity>
                      </ScrollView>
                    </View>
                  </View>
                </Modal>
              </View>

              <Button title="Next" onPress={handleNextStep2} style={styles.actionBtn} icon="arrow-right" rightIcon />
              <View style={styles.loginContainer}>
                <Text style={styles.loginText}>Already have an account? </Text>
                <TouchableOpacity onPress={() => navigation.navigate('Login')}>
                  <Text style={styles.loginLink}>Log In</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* Flow 3: Review */}
          {step === 3 && (
            <View style={styles.stepContainer}>
              <View style={styles.header}>
                <Text style={styles.title}>Review & Create Account</Text>
              </View>
              <ProgressBar />

              <Text style={styles.sectionHeader}>Review Your Information</Text>
              
              <View style={styles.summaryCard}>
                <View style={styles.summaryRow}>
                  <MaterialCommunityIcons name="account" size={24} color="#16A34A" style={styles.summaryIcon} />
                  <View style={styles.summaryData}>
                    <Text style={styles.summaryLabel}>Full Name</Text>
                    {editingField === "name" ? (
                      <TextInput
                        value={name}
                        onChangeText={setName}
                        style={styles.inlineInput}
                      />
                    ) : (
                      <Text style={styles.summaryValue}>{name}</Text>
                    )}
                  </View>
                  <TouchableOpacity onPress={() => setEditingField(editingField === "name" ? null : "name")}>
                    <Text style={styles.editLink}>{editingField === "name" ? "Save" : "Edit"}</Text>
                  </TouchableOpacity>
                </View>

                <View style={[styles.summaryRow, styles.borderedRow]}>
                  <MaterialCommunityIcons name="badge-account-horizontal" size={24} color="#16A34A" style={styles.summaryIcon} />
                  <View style={styles.summaryData}>
                    <Text style={styles.summaryLabel}>Student Number</Text>
                    {editingField === "studentId" ? (
                      <TextInput
                        value={studentId}
                        onChangeText={setStudentId}
                        style={styles.inlineInput}
                        autoCapitalize="none"
                      />
                    ) : (
                      <Text style={styles.summaryValue}>{studentId}</Text>
                    )}
                  </View>
                  <TouchableOpacity onPress={() => setEditingField(editingField === "studentId" ? null : "studentId")}>
                    <Text style={styles.editLink}>{editingField === "studentId" ? "Save" : "Edit"}</Text>
                  </TouchableOpacity>
                </View>

                <View style={[styles.summaryRow, styles.borderedRow]}>
                  <MaterialCommunityIcons name="email" size={24} color="#16A34A" style={styles.summaryIcon} />
                  <View style={styles.summaryData}>
                    <Text style={styles.summaryLabel}>Personal Email Address</Text>
                    {editingField === "email" ? (
                      <TextInput
                        value={email}
                        onChangeText={setEmail}
                        style={styles.inlineInput}
                        keyboardType="email-address"
                        autoCapitalize="none"
                      />
                    ) : (
                      <Text style={styles.summaryValue}>{email}</Text>
                    )}
                  </View>
                  <TouchableOpacity onPress={() => setEditingField(editingField === "email" ? null : "email")}>
                    <Text style={styles.editLink}>{editingField === "email" ? "Save" : "Edit"}</Text>
                  </TouchableOpacity>
                </View>

                <View style={[styles.summaryRow, styles.borderedRow]}>
                  <MaterialCommunityIcons name="shield-check" size={24} color="#16A34A" style={styles.summaryIcon} />
                  <View style={styles.summaryData}>
                    <Text style={styles.summaryLabel}>Password</Text>
                    {editingField === "password" ? (
                      <View style={styles.passwordContainerInline}>
                        <TextInput
                          value={password}
                          onChangeText={setPassword}
                          style={styles.inputInlineFill}
                          secureTextEntry={!showPassword}
                        />
                        <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={{ padding: 8 }}>
                          <Ionicons name={showPassword ? "eye-off" : "eye"} size={20} color="#9CA3AF" />
                        </TouchableOpacity>
                      </View>
                    ) : (
                      <Text style={styles.summaryValue}>********</Text>
                    )}
                  </View>
                  <TouchableOpacity onPress={() => setEditingField(editingField === "password" ? null : "password")}>
                    <Text style={styles.editLink}>{editingField === "password" ? "Save" : "Edit"}</Text>
                  </TouchableOpacity>
                </View>
              </View>

              <View style={styles.privacyCard}>
                <MaterialCommunityIcons name="shield-lock-outline" size={24} color="#2563EB" style={styles.privacyIcon} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.privacyTitle}>Your Privacy Matters</Text>
                  <Text style={styles.privacyText}>We protect your data with industry standard encryption and never share your personal information without consent.</Text>
                </View>
              </View>

              <TouchableOpacity style={styles.checkboxRow} onPress={() => setTermsAccepted(!termsAccepted)}>
                <MaterialCommunityIcons name={termsAccepted ? "checkbox-marked" : "checkbox-blank-outline"} size={24} color={termsAccepted ? "#16A34A" : "#9CA3AF"} />
                <Text style={styles.checkboxText}>
                  I agree to the{" "}
                  <Text
                    style={{ color: "#16A34A", fontWeight: "600" }}
                    onPress={() => setTermsVisible(true)}
                  >
                    Terms of Service
                  </Text>
                  {" "}and{" "}
                  <Text
                    style={{ color: "#16A34A", fontWeight: "600" }}
                    onPress={() => setPrivacyVisible(true)}
                  >
                    Data Privacy Policy
                  </Text>
                </Text>
              </TouchableOpacity>

              <Button title="Sign Up" onPress={handleNextStep3} style={styles.actionBtn} />
              <View style={styles.loginContainer}>
                <Text style={styles.loginText}>Already have an account? </Text>
                <TouchableOpacity onPress={() => navigation.navigate('Login')}>
                  <Text style={styles.loginLink}>Log In</Text>
                </TouchableOpacity>
              </View>

              <Modal visible={termsVisible} animationType="slide">
                <SafeAreaView style={{ flex: 1, backgroundColor: '#fff' }}>
                  <ScrollView style={{ padding: 24 }}>
                    <Text style={{ fontSize: 24, fontWeight: "bold", color: '#013237' }}>
                      Terms of Service
                    </Text>
                    <Text style={{ marginTop: 16, fontSize: 16, color: '#4B5563', lineHeight: 24, marginBottom: 32 }}>
                      By using MindMate, you agree to use the app for student wellness, guidance, and counseling purposes only. You must not misuse the platform, provide false information, or harm other users.
                    </Text>
                    <Button title="Close" onPress={() => setTermsVisible(false)} />
                  </ScrollView>
                </SafeAreaView>
              </Modal>

              <Modal visible={privacyVisible} animationType="slide">
                <SafeAreaView style={{ flex: 1, backgroundColor: '#fff' }}>
                  <ScrollView style={{ padding: 24 }}>
                    <Text style={{ fontSize: 24, fontWeight: "bold", color: '#013237' }}>
                      Data Privacy Policy
                    </Text>
                    <Text style={{ marginTop: 16, fontSize: 16, color: '#4B5563', lineHeight: 24, marginBottom: 32 }}>
                      MindMate is a school-based mental health support application. We collect limited personal data such as your name, student number, personal email, and session activity to provide guidance and counseling services.{'\n\n'}
                      Your data is:{'\n'}
                      • Used only for academic and mental health support{'\n'}
                      • Protected with secure systems{'\n'}
                      • Never sold or shared with third parties{'\n\n'}
                      Counselors may access your data only for providing support and improving your well-being.{'\n\n'}
                      Your privacy and mental health safety are our top priority.
                    </Text>
                    <Button title="Close" onPress={() => setPrivacyVisible(false)} />
                  </ScrollView>
                </SafeAreaView>
              </Modal>
            </View>
          )}

          {/* Flow 4: Success Screen */}
          {step === 4 && (
            <View style={[styles.stepContainer, { alignItems: 'center' }]}>
              <View style={styles.successIconContainer}>
                <MaterialCommunityIcons name="check" size={60} color="#FFFFFF" />
              </View>

              <View style={{ alignSelf: 'stretch', marginBottom: 40}}>
                <ProgressBar />
              </View>

              <Text style={[styles.title, { textAlign: 'center', marginBottom: 16 }]}>Account Successfully Created!</Text>
              <Text style={[styles.subtitle, { textAlign: 'center', marginBottom: 40 }]}>Welcome to MindMate — your student wellness and guidance companion.</Text>

              {/* Decorative dots matching mockup */}
              <View style={styles.decorativeDots}>
                <View style={[styles.dot, styles.dotInactive]} />
                <View style={[styles.dot, styles.dotInactive]} />
                <View style={[styles.dot, styles.dotActive]} />
              </View>

              <Button title="Proceed to Login" onPress={handleFinalCreationAndLogin} loading={loading} style={styles.actionBtn} />
            </View>
          )}

        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#DCFCE7', // Matches soft mint-green iOS design style
  },
  content: {
    flex: 1,
  },
  scroll: {
    flexGrow: 1,
    padding: 24,
  },
  backButton: {
    marginBottom: 20,
    marginTop: 10,
  },
  stepContainer: {
    flex: 1,
  },
  header: {
    marginBottom: 28,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: '#013237',
    marginBottom: 16,
  },
  subtitle: {
    fontSize: 15,
    color: '#4B5563',
    lineHeight: 22,
  },
  headerDescription: {
    fontSize: 15,
    color: '#4B5563',
    lineHeight: 23,
    marginBottom: 0,
    maxWidth: '100%',
  },
  progressWrapper: {
    marginBottom: 24,
  },
  progressText: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#2563EB',
    marginBottom: 8,
  },
  progressBarBg: {
    height: 6,
    backgroundColor: '#FFFFFF',
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: 6,
    backgroundColor: '#013237',
    borderRadius: 3,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 3,
    marginBottom: 24,
  },
  subtext: {
    fontSize: 12,
    color: '#9CA3AF',
    marginTop: -12, // Pull tighter to the input above
    marginBottom: 16,
  },
  actionBtn: {
    width: '100%',
    backgroundColor: '#16A34A',
    borderRadius: 8,
    paddingVertical: 14,
  },
  loginContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 20,
    paddingBottom: 20,
  },
  loginText: {
    color: '#4B5563',
  },
  loginLink: {
    color: '#2563EB',
    fontWeight: 'bold',
  },
  // Step 3 specific styles
  sectionHeader: {
    fontSize: 18,
    fontWeight: '700',
    color: '#013237',
    marginBottom: 16,
  },
  summaryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
  },
  borderedRow: {
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  summaryIcon: {
    marginRight: 16,
    backgroundColor: '#DCFCE7', // Slightly tinted circle background natively mimics mockups smoothly out of box!
    padding: 8,
    borderRadius: 20,
    overflow: 'hidden',
  },
  summaryData: {
    flex: 1,
  },
  summaryLabel: {
    fontSize: 12,
    color: '#9CA3AF',
    marginBottom: 2,
  },
  summaryValue: {
    fontSize: 15,
    fontWeight: '600',
    color: '#013237',
  },
  editLink: {
    color: '#2563EB',
    fontWeight: '700',
    fontSize: 14,
  },
  inlineInput: {
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 10,
    padding: 8,
    marginTop: 4,
    marginRight: 10,
    backgroundColor: "#fff",
    fontSize: 15,
  },
  passwordContainerInline: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 10,
    marginTop: 4,
    marginRight: 10,
    backgroundColor: '#fff',
  },
  inputInlineFill: {
    flex: 1,
    padding: 8,
    fontSize: 15,
  },
  privacyCard: {
    backgroundColor: '#EFF6FF',
    borderRadius: 12,
    padding: 16,
    flexDirection: 'row',
    marginBottom: 24,
  },
  privacyIcon: {
    marginTop: 2,
    marginRight: 12,
  },
  privacyTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1E3A8A',
    marginBottom: 4,
  },
  privacyText: {
    fontSize: 13,
    color: '#3B82F6',
    lineHeight: 18,
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 24,
    paddingRight: 16,
  },
  checkboxText: {
    marginLeft: 12,
    fontSize: 14,
    color: '#4B5563',
    lineHeight: 20,
    flex: 1,
  },
  linkText: {
    color: '#2563EB',
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
  // Step 4 Specific styles
  successIconContainer: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: '#4ade80', // Lighter vivid green behind the checkmark
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 60,
    marginBottom: 40,
    shadowColor: '#16A34A',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 15,
    elevation: 10,
  },
  decorativeDots: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 40,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginHorizontal: 4,
  },
  dotInactive: {
    backgroundColor: '#9CA3AF',
  },
  dotActive: {
    backgroundColor: '#013237',
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  pickerContainer: {
    marginBottom: 16,
    width: '100%',
  },
  pickerLabel: {
    fontSize: 14,
    color: '#013237', // matching COLORS.text fallback
    marginBottom: 8,
    fontWeight: '500',
  },
  dropdownContainer: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    marginBottom: 12,
    overflow: "hidden", // IMPORTANT
  },
  modalInput: {
    backgroundColor: "#fff",
    padding: 15,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    marginBottom: 12,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.3)",
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: "#fff",
    padding: 20,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '80%', // keeps large lists from overflowing the screen
  },
  option: {
    padding: 15,
    borderBottomWidth: 1,
    borderColor: "#eee",
  }
});
