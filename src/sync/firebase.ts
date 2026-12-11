import { initializeApp } from 'firebase/app'
import { GoogleAuthProvider, getAuth, onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth'
import { initializeFirestore } from 'firebase/firestore'

/** 網頁版設定值本來就公開；資料由 Firestore 規則限制只有本人能讀寫 */
const app = initializeApp({
  apiKey: 'AIzaSyDozabErZOZX2mFasXEbzqH1368nfq15Tc',
  authDomain: 'sprout-e8f59.firebaseapp.com',
  projectId: 'sprout-e8f59',
  storageBucket: 'sprout-e8f59.firebasestorage.app',
  messagingSenderId: '371943457838',
  appId: '1:371943457838:web:a0729d68f7db0e61b40bbf',
})

const auth = getAuth(app)

export const firestore = initializeFirestore(app, { ignoreUndefinedProperties: true })

export async function signIn() {
  await signInWithPopup(auth, new GoogleAuthProvider())
}

export const signOutUser = () => signOut(auth)

export const watchUser = (callback: (user: User | null) => void) => onAuthStateChanged(auth, callback)
