import React, { useState } from 'react';
import { View, TextInput, Button, StyleSheet, Alert, Image, TouchableOpacity, Text, Platform } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator'; // Add this import
import { supabase } from '../services/supabase';
import { useAuth } from '../context/AuthContext';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/types';
import { Ionicons } from '@expo/vector-icons';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

const CreatePostScreen: React.FC = () => {
  const [content, setContent] = useState('');
  const [image, setImage] = useState<string | null>(null);
  const { user } = useAuth();
  const navigation = useNavigation<NavigationProp>();

  const pickImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Error', 'Permission to access gallery is required');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      quality: 1,
    });

    if (!result.canceled) {
      setImage(result.assets[0].uri);
    }
  };

  const removeImage = () => {
    setImage(null);
  };

  const uploadImage = async (uri: string) => {
    try {
      if (!user) throw new Error('User not authenticated');
      console.log('Uploading image for User ID:', user.id);

      const fileExtension = uri.split('.').pop()?.toLowerCase() || 'jpg';
      let blob;
      // Use base64 for web/simulator (Appetize.io)
      if (Platform.OS === 'web') {
        console.log('Using base64 for simulator');
        const manipulatedImage = await ImageManipulator.manipulateAsync(
          uri,
          [{ resize: { width: 800 } }], // Resize to reduce size
          { base64: true, compress: 0.8 } // Get base64, compress
        );
        if (!manipulatedImage.base64) {
          throw new Error('Failed to convert image to base64');
        }
        // Convert base64 to blob
        const byteString = atob(manipulatedImage.base64);
        const mimeString = fileExtension === 'png' ? 'image/png' : 'image/jpeg';
        const ab = new ArrayBuffer(byteString.length);
        const ia = new Uint8Array(ab);
        for (let i = 0; i < byteString.length; i++) {
          ia[i] = byteString.charCodeAt(i);
        }
        blob = new Blob([ab], { type: mimeString });
      } else {
        // Original fetch for devices
        const response = await fetch(uri);
        blob = await response.blob();
      }

      const contentType = fileExtension === 'png' ? 'image/png' : 'image/jpeg';
      const fileName = `post-${Date.now()}.${fileExtension}`;

      const { error } = await supabase.storage
        .from('post-images')
        .upload(fileName, blob, { contentType });

      if (error) {
        console.error('Storage Upload Error:', JSON.stringify(error, null, 2));
        throw new Error(error.message || 'Failed to upload image');
      }

      const { data: publicUrlData } = supabase.storage.from('post-images').getPublicUrl(fileName);
      if (!publicUrlData.publicUrl) {
        throw new Error('Failed to get public URL');
      }
      return publicUrlData.publicUrl;
    } catch (error: any) {
      console.error('Upload Catch Error:', JSON.stringify(error, null, 2));
      throw new Error(error.message || 'Image upload failed');
    }
  };

  const handlePost = async () => {
    if (!user) {
      Alert.alert('Error', 'You must be logged in to post');
      return;
    }
    if (!content && !image) {
      Alert.alert('Error', 'Post must have content or an image');
      return;
    }

    try {
      console.log('Authenticated User:', user?.id, user?.email);
      console.log('Posting User ID:', user.id, 'Email:', user.email);

      const { data: userData, error: userError } = await supabase
        .from('users')
        .select('id, email, name')
        .eq('id', user.id)
        .maybeSingle();

      if (userError) {
        console.error('User Check Error:', JSON.stringify(userError, null, 2));
        throw new Error('Failed to verify user profile: ' + userError.message);
      }
      if (!userData) {
        console.error('User Check: No user found for ID:', user.id);
        throw new Error('User profile not found. Please sign up again or contact support.');
      }

      console.log('User Found:', userData);

      let imageUrl: string | undefined;
      if (image) {
        imageUrl = await uploadImage(image);
      }

      const newPost = {
        author_id: user.id,
        author_name: userData.name || user.user_metadata?.name || 'Anonymous',
        content,
        image_url: imageUrl,
        created_at: new Date().toISOString(),
      };

      const { error } = await supabase.from('posts').insert(newPost);

      if (error) {
        console.error('Post Insert Error:', JSON.stringify(error, null, 2));
        if (error.code === '23503') {
          throw new Error('User profile not found in database. Please sign up again.');
        }
        throw new Error(error.message || 'Failed to create post');
      }

      setContent('');
      setImage(null);
      Alert.alert('Success', 'Post created!');
      try {
        navigation.navigate('Home');
      } catch (navError) {
        console.error('Navigation Error:', navError);
        navigation.goBack();
      }
    } catch (error: any) {
      console.error('Post Catch:', JSON.stringify(error, null, 2));
      Alert.alert('Error', error.message || 'Failed to create post');
    }
  };

  // Basic UI and styles so the component returns a ReactNode
  return (
    <View style={styles.container}>
      <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
        <Ionicons name="arrow-back" size={20} color="#000" />
        <Text style={styles.backText}>Back</Text>
      </TouchableOpacity>

      <TextInput
        style={styles.input}
        placeholder="What's on your mind?"
        value={content}
        onChangeText={setContent}
        multiline
      />

      {image ? (
        <View style={styles.imageContainer}>
          <Image source={{ uri: image }} style={styles.image} />
          <TouchableOpacity style={styles.removeButton} onPress={removeImage}>
            <Text style={styles.removeButtonText}>Remove</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <Button title="Pick an image" onPress={pickImage} />
      )}

      <View style={styles.postButton}>
        <Button title="Post" onPress={handlePost} />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
    backgroundColor: '#fff',
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  backText: {
    marginLeft: 6,
    fontSize: 16,
  },
  input: {
    height: 100,
    borderColor: '#ddd',
    borderWidth: 1,
    borderRadius: 8,
    padding: 10,
    textAlignVertical: 'top',
    marginBottom: 12,
  },
  imageContainer: {
    alignItems: 'center',
    marginBottom: 12,
  },
  image: {
    width: 250,
    height: 250,
    borderRadius: 8,
    marginBottom: 8,
  },
  removeButton: {
    backgroundColor: '#ff6666',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
  },
  removeButtonText: {
    color: '#fff',
  },
  postButton: {
    marginTop: 8,
  },
});

export default CreatePostScreen;