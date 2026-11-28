import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  type Firestore,
} from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import firebaseAppletConfig from '../../firebase-applet-config.json';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || firebaseAppletConfig.apiKey,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || firebaseAppletConfig.authDomain,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || firebaseAppletConfig.projectId,
  storageBucket:
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || firebaseAppletConfig.storageBucket,
  messagingSenderId:
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID ||
    firebaseAppletConfig.messagingSenderId,
  appId: import.meta.env.VITE_FIREBASE_APP_ID || firebaseAppletConfig.appId,
};

const databaseId =
  import.meta.env.VITE_FIREBASE_FIRESTORE_DATABASE_ID ||
  firebaseAppletConfig.firestoreDatabaseId ||
  undefined;

// Prevent multiple Firebase app initializations across hot reloads or imports
export const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

function createFirestoreClient(): Firestore {
  const isBrowser = typeof window !== 'undefined';
  try {
    return initializeFirestore(
      app,
      isBrowser
        ? {
            experimentalForceLongPolling: true,
            ignoreUndefinedProperties: true,
          }
        : {
            ignoreUndefinedProperties: true,
          },
      databaseId
    );
  } catch {
    return getFirestore(app, databaseId);
  }
}

export const db = createFirestoreClient();
export const auth = getAuth(app);
export const storage = getStorage(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function verifyFirestoreRestConfig(): Promise<'ok' | 'network_unreachable' | 'invalid_config'> {
  if (!firebaseConfig.projectId || !firebaseConfig.apiKey || !firebaseConfig.appId) {
    return 'invalid_config';
  }
  if (typeof fetch !== 'function') {
    return 'ok';
  }
  const dbSegment = databaseId || '(default)';
  const endpoint = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    firebaseConfig.projectId
  )}/databases/${encodeURIComponent(
    dbSegment
  )}/documents/publicSettings/storefront?key=${encodeURIComponent(firebaseConfig.apiKey)}`;
  try {
    const res = await fetch(endpoint, { method: 'GET' });
    if (res.status === 200 || res.status === 403) {
      return 'ok';
    }
    if (res.status === 404) {
      const body = await res.text().catch(() => '');
      return body.includes('Database') && body.includes('does not exist')
        ? 'invalid_config'
        : 'ok';
    }
    if (res.status === 400 || res.status === 401) {
      const body = await res.text().catch(() => '');
      if (
        body.includes('API_KEY_INVALID') ||
        body.includes('API key not valid') ||
        body.includes('does not exist')
      ) {
        return 'invalid_config';
      }
      return 'network_unreachable';
    }
    return 'network_unreachable';
  } catch {
    return 'network_unreachable';
  }
}

export async function testConnection(): Promise<void> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return;
  }

  const probe = () => getDocFromServer(doc(db, 'test', 'connection'));
  const retryDelays = [1500, 3000];

  try {
    await probe();
    return;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (!message.includes('the client is offline')) {
      return;
    }
  }

  for (const delay of retryDelays) {
    await new Promise((resolve) => setTimeout(resolve, delay));
    try {
      await probe();
      return;
    } catch (retryError) {
      const retryMessage =
        retryError instanceof Error ? retryError.message : String(retryError);
      if (!retryMessage.includes('the client is offline')) {
        return;
      }
    }
  }

  const restStatus = await verifyFirestoreRestConfig();
  if (restStatus === 'invalid_config') {
    console.error(
      'Firestore connection failed: the client is offline. Verify Firebase config.'
    );
  } else if (restStatus === 'network_unreachable') {
    console.warn(
      'Firestore is temporarily unreachable from this browser; using cached or fallback catalog until connection resumes.'
    );
  }
}

void testConnection();
