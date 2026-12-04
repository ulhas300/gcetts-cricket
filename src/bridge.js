/* Bundled by esbuild into www/bridge.js. Exposes window.FB (Firebase) and window.NativeBridge (Android PDF share). */
import {initializeApp} from 'firebase/app';
import {initializeFirestore,getFirestore,persistentLocalCache,persistentMultipleTabManager,collection,doc,setDoc,deleteDoc,deleteField,onSnapshot} from 'firebase/firestore';
import {getAuth,onAuthStateChanged,signInWithEmailAndPassword,signOut} from 'firebase/auth';
import {Capacitor} from '@capacitor/core';
import {Filesystem,Directory} from '@capacitor/filesystem';
import {Share} from '@capacitor/share';

const cfg=window.FIREBASE_CONFIG||{};
let db=null,auth=null;

window.FB={
  configured:()=>!!(cfg.apiKey&&cfg.projectId&&!/PASTE/.test(cfg.apiKey+cfg.projectId)),
  init(){
    if(db)return;
    const app=initializeApp(cfg);
    /* offline cache: the controller keeps scoring without signal and syncs later; viewers see last data */
    try{db=initializeFirestore(app,{localCache:persistentLocalCache(Capacitor.isNativePlatform()?{}:{tabManager:persistentMultipleTabManager()})})}catch(e){db=getFirestore(app)}
    auth=getAuth(app);
  },
  onAuth:cb=>onAuthStateChanged(auth,cb),
  signIn:(email,pw)=>signInWithEmailAndPassword(auth,email,pw),
  signOut:()=>signOut(auth),
  watchMatches(onData,onErr,withMeta){
    return onSnapshot(collection(db,'matches'),{includeMetadataChanges:!!withMeta},
      snap=>onData(snap.docs.map(d=>({...d.data(),id:d.id})),{pending:snap.metadata.hasPendingWrites,cache:snap.metadata.fromCache}),onErr);
  },
  saveMatch:m=>setDoc(doc(db,'matches',m.id),JSON.parse(JSON.stringify(m))),
  removeMatch:id=>Promise.all([deleteDoc(doc(db,'matches',id)),deleteDoc(doc(db,'photos',id))]),
  /* player photos: one small doc per match, keys like "0_3" = team 0, player 3 (96px JPEG data URLs) */
  watchPhotos:(id,cb,err)=>onSnapshot(doc(db,'photos',id),s=>cb(s.exists()?s.data():{}),err),
  savePhoto:(id,key,data)=>setDoc(doc(db,'photos',id),{[key]:data},{merge:true}),
  /* saved teams (controller only): doc id = slug of the team name */
  watchTeams:(cb,err)=>onSnapshot(collection(db,'teams'),sn=>cb(sn.docs.map(d=>({...d.data(),id:d.id}))),err),
  saveTeam:t=>setDoc(doc(db,'teams',t.id),{name:t.name,players:t.players}),
  removeTeam:id=>deleteDoc(doc(db,'teams',id)),
  removePhoto:(id,key)=>setDoc(doc(db,'photos',id),{[key]:deleteField()},{merge:true})
};

window.NativeBridge={
  isNative:Capacitor.isNativePlatform(),
  async sharePdf(base64,name){
    const r=await Filesystem.writeFile({path:name,data:base64,directory:Directory.Cache});
    await Share.share({title:name,dialogTitle:'Save or share PDF',files:[r.uri]});
  }
};
