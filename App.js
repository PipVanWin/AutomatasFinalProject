import React, { useState } from 'react';
import LoginScreen from './screens/LoginScreen';
import MainScreen  from './components/MainScreen';

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  if (!isAuthenticated) {
    return (
      <LoginScreen
        // FIX: antes solo ponía isAuthenticated=true y montaba MainScreen sin contexto.
        // Ahora le pasamos patternAuthenticated=true para que MainScreen sepa que
        // debe arrancar en q1 y enviar AUTH_OK al ESP32 inmediatamente.
        onLoginSuccess={() => setIsAuthenticated(true)}
      />
    );
  }

  return <MainScreen patternAuthenticated={true} />;
}
