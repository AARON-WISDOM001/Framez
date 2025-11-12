# Framez - Mobile Social App

A React Native mobile app built with TypeScript, Supabase, and Expo. Users can sign up, log in, create posts (text/image), view a feed, and check their profile.


## Features
- Authentication (Supabase Auth)
- Real-time post feed (PostgreSQL with Supabase)
- User profile with posts
- Image upload (Supabase Storage)
- Instagram-inspired UI with:
  - Home tab with home icon
  - Profile tab with avatar icon
  - Floating Create Post button with plus (+) icon

## Setup
1. Clone the repo: `git clone https://github.com/yourusername/framez.git`
2. Install dependencies: `npm install`
3. Set up Supabase:
   - Create a Supabase project and add your URL/Key to `src/services/supabase.ts`.
   - Run the SQL schema for `users` and `posts` tables.
   - Create a `post-images` bucket in Supabase Storage.
4. Run the app: `npx expo start`
5. Test on Expo Go or simulators.

## Backend
- **Supabase**: Chosen for its PostgreSQL database, real-time subscriptions, and simple auth/storage APIs.

## Demo
- Appetize.io: [Insert Link]
- Video: [Insert Link to 2–3 min demo]

## Dependencies
- React Native, Expo, Supabase, React Navigation, Expo Image Picker