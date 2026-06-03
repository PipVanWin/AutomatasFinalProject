// firebaseConfig.js
// ─────────────────────────────────────────────────────────────────────────────
// Coloca este archivo en la raíz del proyecto (junto a app.json)
// Reemplaza los valores de firebaseConfig con los de tu proyecto en Firebase Console
// ─────────────────────────────────────────────────────────────────────────────

import { initializeApp, getApps, getApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';

// ──────────────────────────────────────────────────
// PASO 1: Ve a https://console.firebase.google.com
// PASO 2: Crea un proyecto → "AutomataCamaraTermica" (o el nombre que prefieras)
// PASO 3: Agrega una app Web (</>)
// PASO 4: Copia los valores que te da Firebase aquí abajo
// ──────────────────────────────────────────────────
const firebaseConfig = {
  apiKey:            "AIzaSyDfePWGJXjI4PXNi-MHmFFsNrkupCaWNnM",
  authDomain:        "automatacamaratermica.firebaseapp.com",
  projectId:         "automatacamaratermica",
  storageBucket:     "automatacamaratermica.firebasestorage.app",
  messagingSenderId: "233920547548",
  appId:             "1:233920547548:web:b0b680608b727c2750c219",
};
// Evita inicializar Firebase más de una vez (hot reload en Expo)
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

export const db = getFirestore(app);
export default app;
