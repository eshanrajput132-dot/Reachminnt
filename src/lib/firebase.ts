import { getApp, getApps, initializeApp } from 'firebase/app';
import { GoogleAuthProvider, getAuth } from 'firebase/auth';

const firebaseConfig = {
  apiKey: 'AIzaSyBbwMw7-jmjsPbdUbbOhJVSeyoSaZJ6BLc',
  authDomain: 'reachminntsmm.firebaseapp.com',
  projectId: 'reachminntsmm',
  storageBucket: 'reachminntsmm.firebasestorage.app',
  messagingSenderId: '394032647156',
  appId: '1:394032647156:web:e65765ced95b2e5cdfc7a1',
};

export const firebaseApp =
  getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

export const auth = getAuth(firebaseApp);

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });
