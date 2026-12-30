import { initializeApp, getApps, getApp, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import firebaseConfig from '../../firebase-applet-config.json' with { type: 'json' };

function getOptionalCredential() {
  const raw = process.env['FIREBASE_SERVICE_ACCOUNT_JSON']?.trim();
  if (!raw) return undefined;
  try {
    const serviceAccount = JSON.parse(raw) as {
      project_id?: string;
      client_email?: string;
      private_key?: string;
    };
    if (!serviceAccount.project_id || !serviceAccount.client_email || !serviceAccount.private_key) {
      throw new Error('Service account JSON is missing required fields.');
    }
    return cert({
      projectId: serviceAccount.project_id,
      clientEmail: serviceAccount.client_email,
      privateKey: serviceAccount.private_key.replace(/\\n/g, '\n'),
    });
  } catch (error) {
    throw new Error('FIREBASE_SERVICE_ACCOUNT_JSON is invalid: ' + (error instanceof Error ? error.message : 'invalid JSON'));
  }
}

// ID-token verification uses the project's public signing certificates and project ID.
// A service-account key is optional here; provide it only for Admin SDK operations that
// require privileged Google credentials.
const optionalCredential = getOptionalCredential();
const adminApp = getApps().length
  ? getApp()
  : initializeApp({
      projectId: firebaseConfig.projectId,
      ...(optionalCredential ? { credential: optionalCredential } : {}),
    });

export const adminAuth = getAuth(adminApp);
