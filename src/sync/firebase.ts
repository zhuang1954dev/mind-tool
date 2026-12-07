import { initializeApp } from 'firebase/app'
import { GoogleAuthProvider, getAuth, onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth'
import { initializeFirestore } from 'firebase/firestore'

/** 網頁版設定值本來就公開；資料由 Firestore 規則限制只有本人能讀寫 */
const app = initializeApp({
  apiKey: 'AIzaSyBkOQLxqiy6qZkfviOFFa3IlN8Q5vN2n-8',
  authDomain: 'mind-tool-dfaa2.firebaseapp.com',
  projectId: 'mind-tool-dfaa2',
  storageBucket: 'mind-tool-dfaa2.firebasestorage.app',
  messagingSenderId: '694236878956',
  appId: '1:694236878956:web:e4a251e68dd94c53ee6049',
})

const auth = getAuth(app)

export const firestore = initializeFirestore(app, { ignoreUndefinedProperties: true })

export async function signIn() {
  await signInWithPopup(auth, new GoogleAuthProvider())
}

export const signOutUser = () => signOut(auth)

export const watchUser = (callback: (user: User | null) => void) => onAuthStateChanged(auth, callback)
