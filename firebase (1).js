// Collegamento a Firebase (Auth anonima + Firestore + Storage)
const V = "10.14.1";
const base = "https://www.gstatic.com/firebasejs/" + V + "/";
function fail(msg) { window.FB_ERROR = msg; window.dispatchEvent(new Event("fb-ready")); }
try {
  const { firebaseConfig } = await import("./firebase-config.js");
  if (!firebaseConfig || String(firebaseConfig.apiKey || "").startsWith("INSERISCI")) {
    fail("App non ancora configurata: compila il file firebase-config.js.");
  } else {
    const { initializeApp } = await import(base + "firebase-app.js");
    const { getAuth, signInAnonymously, onAuthStateChanged, signOut } = await import(base + "firebase-auth.js");
    const { getFirestore, doc, setDoc, updateDoc, deleteDoc, getDoc, getDocs, collection, onSnapshot, writeBatch, query, where } = await import(base + "firebase-firestore.js");
    const { getStorage, ref, uploadBytes, getDownloadURL } = await import(base + "firebase-storage.js");

    const app = initializeApp(firebaseConfig);
    const auth = getAuth(app), fs = getFirestore(app), st = getStorage(app);

    const db = {
      doc: p => ({
        set: d => setDoc(doc(fs, p), d),
        update: d => updateDoc(doc(fs, p), d),
        delete: () => deleteDoc(doc(fs, p)),
        get: async () => { const s = await getDoc(doc(fs, p)); return { exists: s.exists(), data: () => s.data() }; }
      }),
      collection: c => ({ onSnapshot: (cb, err) => onSnapshot(collection(fs, c), cb, err) }),
      query: (c, field, val) => ({ onSnapshot: (cb, err) => onSnapshot(query(collection(fs, c), where(field, "==", val)), cb, err) }),
      list: async c => (await getDocs(collection(fs, c))).docs.map(x => Object.assign({ id: x.id }, x.data())),
      batchSet: async items => {
        for (let i = 0; i < items.length; i += 400) {
          const b = writeBatch(fs);
          items.slice(i, i + 400).forEach(([p, d]) => b.set(doc(fs, p), d));
          await b.commit();
        }
      }
    };
    const assets = {
      upload: async f => {
        const safe = String(f.name || "file").replace(/[^\w.\-]+/g, "_").slice(-80);
        const r = ref(st, "files/" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6) + "-" + safe);
        await uploadBytes(r, f, { contentType: f.type || "application/octet-stream" });
        return { id: await getDownloadURL(r), contentType: f.type, sizeBytes: f.size };
      }
    };
    const fbAuth = {
      uid: () => auth.currentUser && auth.currentUser.uid,
      signIn: async () => auth.currentUser || (await signInAnonymously(auth)).user,
      signOut: async () => { const u = auth.currentUser; if (u && u.isAnonymous) { try { await u.delete(); return; } catch (e) {} } await signOut(auth); },
      onChange: cb => onAuthStateChanged(auth, cb)
    };
    window.FB = { db, assets, auth: fbAuth };
    window.dispatchEvent(new Event("fb-ready"));
  }
} catch (e) {
  fail("Impossibile collegarsi a Firebase: " + (e && e.message || e));
}
