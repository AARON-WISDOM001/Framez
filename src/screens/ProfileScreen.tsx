import React, { useEffect, useState } from 'react';
import { View, Text, Button, FlatList, StyleSheet, Image, Modal, TouchableOpacity, Alert } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { supabase } from '../services/supabase';
import { useAuth } from '../context/AuthContext';
import { Post } from '../types';
import { Ionicons } from '@expo/vector-icons';

const ProfileScreen: React.FC = () => {
  const { user, signOut } = useAuth();
  const [posts, setPosts] = useState<Post[]>([]);
  const [modalVisible, setModalVisible] = useState(false);

  useEffect(() => {
    if (!user) {
      console.log('No authenticated user');
      return;
    }

    console.log('Authenticated User ID:', user.id);
    const fetchPosts = async () => {
      const { data, error } = await supabase
        .from('posts')
        .select('*')
        .eq('author_id', user.id)
        .order('created_at', { ascending: false });
      if (error) {
        console.error('Fetch Posts Error:', JSON.stringify(error, null, 2));
        Alert.alert('Error', 'Failed to fetch posts');
        return;
      }
      setPosts(data);
    };
    fetchPosts();

    const subscription = supabase
      .channel('posts')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'posts', filter: `author_id=eq.${user.id}` }, (payload) => {
        fetchPosts();
      })
      .subscribe();

    return () => {
      subscription.unsubscribe();
    };
  }, [user]);

  const pickProfileImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Error', 'Permission to access gallery is required');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 1,
    });

    if (!result.canceled) {
      const uri = result.assets[0].uri;
      await uploadProfileImage(uri);
    }
  };

  const uploadProfileImage = async (uri: string) => {
    try {
      if (!user) {
        throw new Error('User not authenticated');
      }

      const response = await fetch(uri);
      const blob = await response.blob();
      const fileExtension = uri.split('.').pop()?.toLowerCase() || 'jpg';
      const contentType = fileExtension === 'png' ? 'image/png' : 'image/jpeg';
      const fileName = `profile-${user.id}.${fileExtension}`;

      const { error: uploadError } = await supabase.storage
        .from('profile-images')
        .upload(fileName, blob, {
          contentType,
          upsert: true,
        });

      if (uploadError) {
        console.error('Profile Image Upload Error:', JSON.stringify(uploadError, null, 2));
        if (uploadError.message.includes('row-level security policy')) {
          throw new Error('Permission denied: Unable to upload profile image due to security settings.');
        }
        if (uploadError.message === 'Bucket not found') {
          throw new Error('Profile image storage is not set up correctly. Please contact support.');
        }
        throw new Error(uploadError.message || 'Failed to upload profile image');
      }

      const { data: publicUrlData } = supabase.storage.from('profile-images').getPublicUrl(fileName);
      if (!publicUrlData.publicUrl) {
        throw new Error('Failed to get public URL');
      }

      const { error: authError } = await supabase.auth.updateUser({
        data: { ...user.user_metadata, avatar_url: publicUrlData.publicUrl },
      });

      if (authError) {
        console.error('Auth Update Error:', JSON.stringify(authError, null, 2));
        throw new Error(authError.message || 'Failed to update profile');
      }

      const { error: dbError } = await supabase
        .from('users')
        .update({ profile_image_url: publicUrlData.publicUrl })
        .eq('id', user.id);

      if (dbError) {
        console.error('DB Update Error:', JSON.stringify(dbError, null, 2));
        throw new Error(dbError.message || 'Failed to update profile in database');
      }

      Alert.alert('Success', 'Profile image updated!');
    } catch (error: any) {
      console.error('Upload Profile Catch:', JSON.stringify(error, null, 2));
      Alert.alert('Error', error.message || 'Failed to update profile image');
    }
  };

  const handleLogout = async () => {
    try {
      await signOut();
      setModalVisible(false);
    } catch (error: any) {
      console.error('Logout Error:', error);
      Alert.alert('Error', error.message || 'Failed to log out');
    }
  };

  const renderPost = ({ item }: { item: Post }) => (
    <View style={styles.post}>
      <Text>{item.content}</Text>
      {item.image_url && <Image source={{ uri: item.image_url }} style={styles.image} />}
      <Text style={styles.timestamp}>
        {new Date(item.created_at).toLocaleString()}
      </Text>
    </View>
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={pickProfileImage}>
          {user?.user_metadata?.avatar_url ? (
            <Image
              source={{ uri: user.user_metadata.avatar_url }}
              style={styles.profileImage}
            />
          ) : (
            <Ionicons name="person-circle-outline" size={80} color="#666" />
          )}
        </TouchableOpacity>
        <Text style={styles.name}>{user?.user_metadata?.name || 'Anonymous'}</Text>
        <Text style={styles.email}>{user?.email}</Text>
        <Button
          title="Logout"
          onPress={() => setModalVisible(true)}
          color="#0095f6"
        />
      </View>
      <FlatList
        data={posts}
        renderItem={renderPost}
        keyExtractor={(item) => item.id}
      />

      <Modal
        animationType="fade"
        transparent={true}
        visible={modalVisible}
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <Text style={styles.modalTitle}>Are you sure you want to log out?</Text>
            <View style={styles.modalButtonContainer}>
              <TouchableOpacity
                style={[styles.modalButton, styles.cancelButton]}
                onPress={() => setModalVisible(false)}
                accessibilityLabel="Cancel logout"
              >
                <Text style={styles.buttonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, styles.logoutButton]}
                onPress={handleLogout}
                accessibilityLabel="Confirm logout"
              >
                <Text style={styles.buttonText}>Log Out</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  header: {
    padding: 16,
    borderBottomWidth: 1,
    borderColor: '#eee',
    alignItems: 'center',
  },
  profileImage: {
    width: 80,
    height: 80,
    borderRadius: 40,
    marginBottom: 8,
  },
  name: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  email: {
    fontSize: 16,
    color: '#666',
    marginBottom: 16,
  },
  post: {
    padding: 16,
    borderBottomWidth: 1,
    borderColor: '#eee',
  },
  image: {
    width: '100%',
    height: 200,
    marginVertical: 8,
    borderRadius: 8,
  },
  timestamp: {
    color: '#666',
    fontSize: 12,
    marginTop: 4,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContainer: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    width: '80%',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 16,
    textAlign: 'center',
  },
  modalButtonContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
  },
  modalButton: {
    flex: 1,
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginHorizontal: 8,
  },
  cancelButton: {
    backgroundColor: '#eee',
  },
  logoutButton: {
    backgroundColor: '#0095f6',
  },
  buttonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
});

export default ProfileScreen;