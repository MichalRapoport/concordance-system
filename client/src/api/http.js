import axios from 'axios';

// The one axios instance the app talks to the server through. Components and
// hooks never import axios directly; they call the functions in src/api/*.
export const http = axios.create({ baseURL: '/api' });

// True for requests aborted by an effect cleanup, which callers should ignore.
export const isCancel = axios.isCancel;
