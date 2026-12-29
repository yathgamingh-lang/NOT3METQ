import { initializeApp, getApps, getApp, cert, applicationDefault } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import firebaseConfig from '../../firebase-applet-config.json';

function getCredential() {
  const raw = process.env['FIREBASE_SERVICE_ACCOUNT_JSON']?.trim();
  if (!raw) return applicationDefault();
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

const adminApp = getApps().length
  ? getApp()
  : initializeApp({
      projectId: firebaseConfig.projectId,
      credential: getCredential(),
    });

export const adminAuth = getAuth(adminApp);
