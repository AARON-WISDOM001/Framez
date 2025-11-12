import React, { useState, useEffect } from 'react';
import { View, Text, FlatList, StyleSheet, Image, RefreshControl } from 'react-native';
import { supabase } from '../services/supabase';
import { useAuth } from '../context/AuthContext';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/types';

type Post = {
  id: string;
  author_id: string;
  author_name: string;
  content: string;
  image_url?: string;
  created_at: string;
};

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

const HomeScreen: React.FC = () => {
  const [posts, setPosts] = useState<Post[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const { user } = useAuth();
  const navigation = useNavigation<NavigationProp>();

  const fetchPosts = async () => {
    try {
      const { data, error } = await supabase
        .from('posts')
        .select('id, author_id, author_name, content, image_url, created_at')
        .order('created_at', { ascending: false });
      if (error) {
        console.error('Fetch Posts Error:', JSON.stringify(error, null, 2));
        return;
      }
      setPosts(data || []);
    } catch (error: any) {
      console.error('Fetch Posts Catch:', JSON.stringify(error, null, 2));
    }
  };

  useEffect(() => {
    fetchPosts();

    const subscription = supabase
      .channel('public:posts')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'posts' },
        (payload: { new: Post }) => {
          console.log('New Post:', payload.new);
          const newPost: Post = payload.new;
          setPosts((currentPosts) => {
            if (currentPosts.some((post) => post.id === newPost.id)) {
              return currentPosts;
            }
            return [newPost, ...currentPosts];
          });
        }
      )
      .subscribe((status) => {
        console.log('Subscription Status:', status);
      });

    return () => {
      supabase.removeChannel(subscription);
    };
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchPosts();
    setRefreshing(false);
  };

  const renderPost = ({ item }: { item: Post }) => (
    <View style={styles.postContainer}>
      <Text style={styles.author}>{item.author_name}</Text>
      <Text style={styles.content}>{item.content}</Text>
      {item.image_url && (
        <Image source={{ uri: item.image_url }} style={styles.image} />
      )}
      <Text style={styles.timestamp}>
        {new Date(item.created_at).toLocaleString()}
      </Text>
    </View>
  );

  return (
    <View style={styles.container}>
      <Text style={styles.header}>Framez</Text>
      <FlatList
        data={posts}
        renderItem={renderPost}
        keyExtractor={(item) => item.id}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        ListEmptyComponent={<Text>No posts yet.</Text>}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff', padding: 16 },
  header: {
    fontSize: 24,
    fontWeight: 'bold',
    textAlign: 'center',
    marginVertical: 16,
    color: '#000',
  },
  postContainer: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
    marginBottom: 8,
  },
  author: { fontWeight: 'bold', fontSize: 16, color: '#000' },
  content: { fontSize: 16, marginVertical: 8, color: '#333' },
  image: { width: '100%', height: 200, borderRadius: 8, marginVertical: 8 },
  timestamp: { fontSize: 12, color: '#666' },
});

export default HomeScreen;