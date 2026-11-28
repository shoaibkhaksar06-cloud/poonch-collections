import {
  EmailAuthProvider,
  linkWithCredential,
  onAuthStateChanged,
  reauthenticateWithPopup,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
  type User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import { BOOTSTRAPPED_ADMIN_EMAIL } from '../data/seedCatalog';
import type { AdminUserRecord } from '../types/store';

export const authService = {
  subscribe(callback: (user: User | null) => void) {
    return onAuthStateChanged(auth, callback);
  },

  async signInWithEmail(email: string, password: string) {
    return signInWithEmailAndPassword(auth, email.trim(), password);
  },

  async signInWithGoogle() {
    return signInWithPopup(auth, googleProvider);
  },

  async sendPasswordReset(email: string) {
    return sendPasswordResetEmail(auth, email.trim());
  },

  async resendVerification() {
    if (auth.currentUser && !auth.currentUser.emailVerified) {
      await sendEmailVerification(auth.currentUser);
    }
  },

  async logout() {
    return signOut(auth);
  },

  hasPasswordProvider(currentUser: User | null): boolean {
    if (!currentUser) return false;
    return currentUser.providerData.some((p) => p.providerId === 'password');
  },

  async createOrUpdatePasswordWithGmail(newPassword: string): Promise<{
    email: string;
    mode: 'linked' | 'updated';
  }> {
    if (newPassword.length < 8) {
      throw new Error('Password must be at least 8 characters long.');
    }

    let targetUser = auth.currentUser;
    if (!targetUser) {
      const credResult = await signInWithPopup(auth, googleProvider);
      targetUser = credResult.user;
    }

    if (!targetUser || !targetUser.email) {
      throw new Error('Could not verify your Gmail account. Please sign in with Google.');
    }

    const access = await this.verifyOwnerAccess(targetUser);
    if (!access.isAdmin) {
      await signOut(auth);
      throw new Error(
        `Account ${targetUser.email} is not authorized as store owner. Please sign in with ${BOOTSTRAPPED_ADMIN_EMAIL}.`
      );
    }

    const applyPassword = async (u: User): Promise<'linked' | 'updated'> => {
      if (this.hasPasswordProvider(u)) {
        await updatePassword(u, newPassword);
        return 'updated';
      }
      if (!u.email) {
        throw new Error('Missing Gmail address on authenticated user.');
      }
      const emailCred = EmailAuthProvider.credential(u.email, newPassword);
      await linkWithCredential(u, emailCred);
      return 'linked';
    };

    try {
      const mode = await applyPassword(targetUser);
      await targetUser.reload();
      return { email: targetUser.email, mode };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('auth/requires-recent-login')) {
        await reauthenticateWithPopup(targetUser, googleProvider);
        const mode = await applyPassword(targetUser);
        await targetUser.reload();
        return { email: targetUser.email, mode };
      }
      if (msg.includes('auth/provider-already-linked')) {
        await updatePassword(targetUser, newPassword);
        await targetUser.reload();
        return { email: targetUser.email, mode: 'updated' };
      }
      if (msg.includes('auth/operation-not-allowed')) {
        throw new Error(
          'Email/Password authentication is currently disabled in Firebase Console. Open Firebase Console → Authentication → Sign-in method → Enable "Email/Password", then try again.'
        );
      }
      throw err;
    }
  },

  async verifyOwnerAccess(currentUser: User): Promise<{
    isAdmin: boolean;
    isBootstrappedAdmin: boolean;
    adminRecord: AdminUserRecord | null;
  }> {
    const bootstrapped =
      currentUser.emailVerified &&
      currentUser.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();

    try {
      const adminRef = doc(db, 'adminUsers', currentUser.uid);
      const snap = await getDoc(adminRef);

      if (snap.exists()) {
        const record = snap.data() as AdminUserRecord;
        return {
          isAdmin: currentUser.emailVerified || bootstrapped,
          isBootstrappedAdmin: bootstrapped,
          adminRecord: record,
        };
      }

      if (bootstrapped && currentUser.email) {
        const record: AdminUserRecord = {
          uid: currentUser.uid,
          email: currentUser.email,
          role: 'owner',
        };
        await setDoc(adminRef, {
          ...record,
          createdAt: serverTimestamp(),
        });
        return {
          isAdmin: true,
          isBootstrappedAdmin: true,
          adminRecord: record,
        };
      }

      return { isAdmin: false, isBootstrappedAdmin: false, adminRecord: null };
    } catch (err) {
      if (!bootstrapped) {
        try {
          handleFirestoreError(err, OperationType.GET, `adminUsers/${currentUser.uid}`);
        } catch {
          // Return unauthorized gracefully
        }
      }
      return {
        isAdmin: bootstrapped,
        isBootstrappedAdmin: bootstrapped,
        adminRecord: null,
      };
    }
  },
};
