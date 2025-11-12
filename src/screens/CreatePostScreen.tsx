import React, { useState } from 'react';
import { View, TextInput, Button, StyleSheet, Alert, Image, TouchableOpacity, Text } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { supabase } from '../services/supabase';
import { useAuth } from '../context/AuthContext';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/AppNavigator';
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
      const response = await fetch(uri);
      const blob = await response.blob();
      const fileExtension = uri.split('.').pop()?.toLowerCase() || 'jpg';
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
        navigation.navigate('Main');
      } catch (navError) {
        console.error('Navigation Error:', navError);
        navigation.goBack(); // Fallback
      }
    } catch (error: any) {
      console.error('Post Catch:', JSON.stringify(error, null, 2));
      Alert.alert('Error', error.message || 'Failed to create post');
    }
  };

  const handleBackToFeed = () => {
    console.log('Navigating to Main');
    try {
      navigation.navigate('Main');
    } catch (navError) {
      console.error('Navigation Error:', navError);
      navigation.goBack(); // Fallback
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.headerContainer}>
        <TouchableOpacity onPress={handleBackToFeed} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#0095f6" />
          <Text style={styles.backText}>Back to Feed</Text>
        </TouchableOpacity>
      </View>
      <TextInput
        style={styles.input}
        placeholder="What's on your mind?"
        value={content}
        onChangeText={setContent}
        multiline
        placeholderTextColor="#666"
      />
      {image && (
        <View style={styles.imageContainer}>
          <Image source={{ uri: image }} style={styles.image} />
          <TouchableOpacity
            style={styles.removeButton}
            onPress={removeImage}
            accessibilityLabel="Remove selected image"
          >
            <Ionicons name="close-circle" size={24} color="#fff" />
          </TouchableOpacity>
        </View>
      )}
      <View style={styles.buttonContainer}>
        <Button title="Pick Image" onPress={pickImage} color="#0095f6" />
        <Button title="Post" onPress={handlePost} color="#0095f6" />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, backgroundColor: '#fff' },
  headerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  backText: {
    fontSize: 16,
    color: '#0095f6',
    marginLeft: 8,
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
  imageContainer: {
    position: 'relative',
    marginVertical: 8,
  },
  image: {
    width: '100%',
    height: 200,
    borderRadius: 8,
  },
  removeButton: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    borderRadius: 12,
    width: 24,
  },
  buttonContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 16,
  },
});

export default CreatePostScreen;