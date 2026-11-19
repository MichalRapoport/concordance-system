import { useEffect, useState } from 'react';
import axios from 'axios';

export function useAuth() {
  const [user, setUser] = useState(undefined);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    axios
      .get('/auth/me', { withCredentials: true })
      .then((res) => setUser(res.data.user))
      .catch(() => setUser(null))
      .finally(() => setIsLoading(false));
  }, []);

  function logout() {
    axios.post('/auth/logout', {}, { withCredentials: true }).then(() => setUser(null));
  }

  return { user, isLoading, logout };
}
