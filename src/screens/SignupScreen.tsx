import React, { useState } from 'react';
import { View, Text, TextInput, Button, StyleSheet, Alert, TouchableOpacity } from 'react-native';
import { supabase } from '../services/supabase';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/AppNavigator';

type NavigationProp = NativeStackNavigationProp<RootStackParamList, 'Signup'>;

const SignupScreen: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const navigation = useNavigation<NavigationProp>();

  const handleSignup = async () => {
    try {
      // Validate inputs
      if (!email || !password || !name) {
        throw new Error('Please fill in all fields');
      }

      // Sign up with Supabase Auth
      const { data, error: authError } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { name } },
      });
      if (authError) {
        console.error('Signup Auth Error:', JSON.stringify(authError, null, 2));
        throw new Error(authError.message || 'Failed to sign up');
      }
      if (!data.user) {
        console.error('Signup Error: No user data returned');
        throw new Error('No user data returned from signup');
      }

      console.log('New User ID:', data.user.id, 'Email:', email);

      // Insert user into users table
      const { data: userData, error: dbError } = await supabase
        .from('users')
        .insert({
          id: data.user.id,
          email,
          name,
        })
        .select()
        .single();

      if (dbError) {
        console.error('Users Table Insert Error:', JSON.stringify(dbError, null, 2));
        throw new Error(dbError.message || 'Failed to create user profile');
      }
      if (!userData) {
        console.error('Users Table Insert Error: No data returned');
        throw new Error('Failed to verify user profile creation');
      }

      console.log('User Inserted:', userData);

      Alert.alert('Success', 'Account created! Please log in.');
      navigation.navigate('Login');
    } catch (error: any) {
      console.error('Signup Catch:', JSON.stringify(error, null, 2));
      Alert.alert('Error', error.message || 'Failed to sign up');
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Sign Up for Framez</Text>
      <TextInput
        style={styles.input}
        placeholder="Name"
        value={name}
        onChangeText={setName}
        autoCapitalize="words"
        placeholderTextColor="#666"
      />
      <TextInput
        style={styles.input}
        placeholder="Email"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
        placeholderTextColor="#666"
      />
      <TextInput
        style={styles.input}
        placeholder="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoCapitalize="none"
        placeholderTextColor="#666"
      />
      <Button title="Sign Up" onPress={handleSignup} color="#0095f6" />
      <View style={styles.loginContainer}>
        <Text style={styles.loginText}>Already have an account? </Text>
        <TouchableOpacity onPress={() => navigation.navigate('Login')}>
          <Text style={styles.loginLink}>Log In</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    padding: 16,
    backgroundColor: '#fff',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 24,
    textAlign: 'center',
    color: '#000',
  },
  input: {
    borderWidth: 1,
    borderColor: '#eee',
    padding: 12,
    marginVertical: 8,
    borderRadius: 8,
    fontSize: 16,
    backgroundColor: '#fafafa',
  },
  loginContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 16,
  },
  loginText: {
    fontSize: 14,
    color: '#666',
  },
  loginLink: {
    fontSize: 14,
    color: '#0095f6',
    fontWeight: '600',
  },
});

export default SignupScreen;