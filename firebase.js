// Collegamento a Firebase (Auth anonima + Firestore + Storage)
const V = "10.14.1";
const base = "https://www.gstatic.com/firebasejs/" + V + "/";
function fail(msg) { window.FB_ERROR = msg; window.dispatchEvent(new Event("fb-ready")); }
try {
  const { firebaseConfig } = await import("./firebase-config.js");
  if (!firebaseConfig || String(firebaseConfig.apiKey || "").startsWith("INSERISCI")) {
    fail("App non ancora configurata: compila il file firebase-config.js.");
  } else {
    // Tutti i pezzi di Firebase scaricati insieme (prima uno dopo l'altro)
    const [A, Au, F, S] = await Promise.all(["firebase-app.js", "firebase-auth.js", "firebase-firestore.js", "firebase-storage.js"].map(f => import(base + f)));
    const { initializeApp } = A;
    const { getAuth, signInAnonymously, onAuthStateChanged, signOut } = Au;
    const { getFirestore, initializeFirestore, persistentLocalCache, persistentMultipleTabManager, doc, setDoc, updateDoc, deleteDoc, getDoc, getDocs, collection, onSnapshot, writeBatch, query, where } = F;
    const { getStorage, ref, uploadBytes, getDownloadURL } = S;

    const app = initializeApp(firebaseConfig);
    const auth = getAuth(app), st = getStorage(app);
    // Dati salvati sul dispositivo: dalla seconda apertura si vedono subito
    let fs;
    try { fs = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) }); }
    catch (e) { fs = getFirestore(app); }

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
