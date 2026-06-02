import React, { useState } from 'react';
import LoginScreen from './screens/LoginScreen';
import MainScreen  from './components/MainScreen';

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  // Guardamos la IP para que no tenga que escribirla de nuevo al volver al login
  const [savedIp, setSavedIp] = useState('192.168.1.100');

  if (!isAuthenticated) {
    return (
      <LoginScreen
        onLoginSuccess={() => setIsAuthenticated(true)}
      />
    );
  }

  return (
    <MainScreen
      patternAuthenticated={true}
      initialIp={savedIp}
      // Al desconectar sesión: guarda la IP y vuelve al login
      onSessionEnd={(ip) => {
        if (ip) setSavedIp(ip);
        setIsAuthenticated(false);
      }}
    />
  );
}
