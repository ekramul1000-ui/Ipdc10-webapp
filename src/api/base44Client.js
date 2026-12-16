import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  GoogleAuthProvider
} from "firebase/auth";
import {
  collection,
  doc,
  getDocs,
  getDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where
} from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { auth, db, storage } from "./firebaseConfig";

// Helper to remove undefined properties to prevent Firestore errors
function cleanData(data) {
  const cleaned = {};
  for (const [k, v] of Object.entries(data || {})) {
    if (v !== undefined) {
      cleaned[k] = v;
    }
  }
  return cleaned;
}

function formatUser(user) {
  if (!user) return null;
  return {
    id: user.uid,
    email: user.email,
    full_name: user.displayName || user.email,
    role: 'admin'
  };
}

function mapFirebaseAuthError(err) {
  const code = err?.code || '';
  const host = typeof window !== 'undefined' ? window.location.hostname : '';
  if (code === 'auth/unauthorized-domain') {
    return new Error(
      `Google sign-in is blocked on "${host}" because this domain is not in Firebase Authorized Domains (project: ipdc10). Add "${host}" in Firebase Console → Authentication → Settings → Authorized domains, or sign in with email and password.`
    );
  }
  if (code === 'auth/popup-blocked') {
    return new Error(
      'The Google sign-in popup was blocked by your browser or preview pane. Allow popups, open the app in a standalone tab, or sign in with email and password.'
    );
  }
  if (code === 'auth/popup-closed-by-user') {
    return new Error('Google sign-in was cancelled before completing.');
  }
  if (code === 'auth/operation-not-allowed') {
    return new Error('Google sign-in is not enabled in Firebase Authentication for this project.');
  }
  return err;
}

// Create a compatibility layer replacing base44 with Firebase
export const base44 = {
  auth: {
    me: async () => {
      return new Promise((resolve) => {
        const unsubscribe = onAuthStateChanged(auth, (user) => {
          unsubscribe();
          resolve(formatUser(user));
        });
      });
    },
    onAuthStateChange: (callback) => {
      return onAuthStateChanged(auth, (user) => {
        callback(formatUser(user));
      });
    },
    getRedirectResult: async () => {
      try {
        const result = await getRedirectResult(auth);
        return result ? formatUser(result.user) : null;
      } catch (err) {
        throw mapFirebaseAuthError(err);
      }
    },
    loginViaEmailPassword: async (email, password) => {
      const cred = await signInWithEmailAndPassword(auth, email, password);
      return cred.user;
    },
    register: async ({ email, password }) => {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      return cred.user;
    },
    loginWithProvider: async (providerName, returnTo) => {
      if (providerName === 'google') {
        const provider = new GoogleAuthProvider();
        provider.setCustomParameters({ prompt: 'select_account' });
        try {
          const cred = await signInWithPopup(auth, provider);
          return formatUser(cred.user);
        } catch (err) {
          const inIframe = typeof window !== 'undefined' && window.self !== window.top;
          if (err?.code === 'auth/popup-blocked' && !inIframe) {
            if (returnTo) {
              try {
                sessionStorage.setItem('auth_return_to', returnTo);
              } catch {
                // ignore storage errors
              }
            }
            await signInWithRedirect(auth, provider);
            return null;
          }
          throw mapFirebaseAuthError(err);
        }
      }
      throw new Error(`Unsupported auth provider: ${providerName}`);
    },
    logout: async (returnTo) => {
      await signOut(auth);
      if (returnTo) window.location.href = returnTo;
    },
    resetPasswordRequest: async (email) => {
      await sendPasswordResetEmail(auth, email);
    },
    redirectToLogin: (returnTo) => {
      window.location.href = '/login';
    }
  },
  entities: new Proxy({}, {
    get(target, modelName) {
      const colRef = collection(db, modelName);
      return {
        list: async (sortField, limitCount) => {
          const snapshot = await getDocs(colRef);
          return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        },
        get: async (id) => {
          const docRef = doc(db, modelName, id);
          const snapshot = await getDoc(docRef);
          if (snapshot.exists()) {
            return { id: snapshot.id, ...snapshot.data() };
          }
          throw new Error("Document not found");
        },
        create: async (data) => {
          const payload = cleanData(data);
          const docRef = await addDoc(colRef, {
            ...payload,
            created_date: new Date().toISOString()
          });
          return { id: docRef.id, ...payload };
        },
        bulkCreate: async (items) => {
          const results = [];
          for (const item of items) {
            const payload = cleanData(item);
            const docRef = await addDoc(colRef, {
              ...payload,
              created_date: new Date().toISOString()
            });
            results.push({ id: docRef.id, ...payload });
          }
          return results;
        },
        update: async (id, data) => {
          const payload = cleanData(data);
          const docRef = doc(db, modelName, id);
          await updateDoc(docRef, payload);
          return { id, ...payload };
        },
        bulkUpdate: async (items) => {
          const results = [];
          for (const item of items) {
            const { id, ...data } = item;
            const payload = cleanData(data);
            const docRef = doc(db, modelName, id);
            await updateDoc(docRef, payload);
            results.push({ id, ...payload });
          }
          return results;
        },
        delete: async (id) => {
          const docRef = doc(db, modelName, id);
          await deleteDoc(docRef);
          return true;
        },
        deleteMany: async (queryObj) => {
          const entries = Object.entries(queryObj || {});
          let snapshot;
          if (entries.length === 0) {
            snapshot = await getDocs(colRef);
          } else {
            const [field, condition] = entries[0];
            if (condition && typeof condition === 'object' && condition.$in) {
              const allSnap = await getDocs(colRef);
              const docsToDelete = allSnap.docs.filter(d => {
                const data = d.data();
                return condition.$in.includes(data[field]);
              });
              for (const d of docsToDelete) {
                await deleteDoc(doc(db, modelName, d.id));
              }
              return true;
            } else {
              const q = query(colRef, where(field, "==", condition));
              snapshot = await getDocs(q);
            }
          }
          if (snapshot) {
            for (const d of snapshot.docs) {
              await deleteDoc(doc(db, modelName, d.id));
            }
          }
          return true;
        },
        filter: async (queryObj) => {
          const entries = Object.entries(queryObj || {});
          if (entries.length === 0) {
            const snapshot = await getDocs(colRef);
            return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
          }
          const [field, value] = entries[0];
          const q = query(colRef, where(field, "==", value));
          const snapshot = await getDocs(q);
          return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        }
      };
    }
  }),
  integrations: {
    Core: {
      UploadFile: async ({ file }) => {
        const storageRef = ref(storage, `uploads/${Date.now()}_${file.name}`);
        await uploadBytes(storageRef, file);
        const downloadUrl = await getDownloadURL(storageRef);
        return { file_url: downloadUrl };
      },
      SendEmail: async (payload) => {
        console.log("Mock email sent:", payload);
        return { success: true };
      }
    }
  },
  functions: {
    invoke: async (name, payload) => {
      console.log(`Invoked function ${name}:`, payload);
      return { success: true };
    }
  }
};
