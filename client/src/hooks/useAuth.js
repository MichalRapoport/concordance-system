import { useCallback, useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { api } from '../services/api';
import { notifySessionEnded } from '../services/feedback';

export function useAuth() {
  const [user, setUser] = useState(undefined);
  const [isLoading, setIsLoading] = useState(true);
  // Read inside the 401 handler, which is registered once.
  const signedInRef = useRef(false);
  signedInRef.current = Boolean(user);

  const checkSession = useCallback(() => {
    return axios
      .get('/auth/me', { withCredentials: true })
      .then((res) => setUser(res.data.user))
      .catch(() => setUser(null))
      .finally(() => setIsLoading(false));
  }, []);

  useEffect(() => {
    checkSession();

    // A page restored from the back/forward cache keeps its old React state,
    // so ask the server again whether the session is still alive.
    const onPageShow = (event) => {
      if (event.persisted) checkSession();
    };
    window.addEventListener('pageshow', onPageShow);

    // Any 401 from the API means the session is gone: drop to the login page.
    const interceptorId = api.interceptors.response.use(
      (response) => response,
      (error) => {
        if (error.response?.status === 401) {
          if (signedInRef.current) notifySessionEnded();
          setUser(null);
        }
        return Promise.reject(error);
      },
    );

    return () => {
      window.removeEventListener('pageshow', onPageShow);
      api.interceptors.response.eject(interceptorId);
    };
  }, [checkSession]);

  // replace() swaps the dashboard out of history, so Back cannot return to it.
  const logout = () =>
    axios
      .post('/auth/logout', {}, { withCredentials: true })
      .finally(() => window.location.replace('/'));

  return { user, isLoading, logout };
}
