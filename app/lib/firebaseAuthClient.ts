import { getApp, getApps, initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyCGDphstRMJlQyXoozX7MB8yd0QeuH0lkY",
  authDomain: "evplseweb.firebaseapp.com",
  projectId: "evplseweb",
  storageBucket: "evplseweb.firebasestorage.app",
  messagingSenderId: "890087562093",
  appId: "1:890087562093:web:4ddc67f8e2123cbffb1864",
};

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

export const auth = getAuth(app);
