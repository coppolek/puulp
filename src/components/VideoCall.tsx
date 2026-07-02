import { useState, useEffect, useRef } from 'react';
import { Camera, Mic, MicOff, PhoneOff, Video, VideoOff, User as UserIcon, Filter, Shuffle } from 'lucide-react';
import { motion } from 'motion/react';
import { useUsers } from '../hooks/useUsers';
import { useProfile } from '../hooks/useProfile';
import { db } from '../firebase';
import { collection, doc, setDoc, getDoc, getDocs, onSnapshot, deleteDoc, updateDoc, addDoc, serverTimestamp } from 'firebase/firestore';

const servers = {
  iceServers: [
    {
      urls: ['stun:stun1.l.google.com:19302', 'stun:stun2.l.google.com:19302'],
    },
  ],
  iceCandidatePoolSize: 10,
};

export function VideoCall({ currentUserId }: { currentUserId?: string }) {
  const [isCalling, setIsCalling] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [matchedUser, setMatchedUser] = useState<any | null>(null);
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);
  const [useFilters, setUseFilters] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);
  
  const { users, loading: usersLoading } = useUsers(currentUserId);
  const { profile, loading: profileLoading } = useProfile(currentUserId);

  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  
  const pc = useRef<RTCPeerConnection | null>(null);
  const currentCallId = useRef<string | null>(null);
  const unsubscribeCall = useRef<(() => void) | null>(null);
  const unsubscribeCandidates = useRef<(() => void) | null>(null);

  useEffect(() => {
    async function setupCamera() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        setLocalStream(stream);
        setMediaError(null);
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = stream;
        }
      } catch (err: any) {
        console.error("Error accessing media devices:", err);
        setMediaError(err.message || "Permission denied to access camera/microphone.");
      }
    }
    setupCamera();

    return () => {
      endCall();
      if (localStream) {
        localStream.getTracks().forEach(track => track.stop());
      }
    };
  }, []);

  useEffect(() => {
    if (localStream) {
      localStream.getAudioTracks().forEach(track => track.enabled = !isMuted);
      localStream.getVideoTracks().forEach(track => track.enabled = !isVideoOff);
    }
  }, [isMuted, isVideoOff, localStream]);

  useEffect(() => {
    if (remoteStream && remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = remoteStream;
    }
  }, [remoteStream]);

  const initPC = () => {
    const peerConnection = new RTCPeerConnection(servers);
    
    if (localStream) {
      localStream.getTracks().forEach(track => peerConnection.addTrack(track, localStream));
    }

    peerConnection.ontrack = (event) => {
      setRemoteStream(event.streams[0]);
    };

    pc.current = peerConnection;
    return peerConnection;
  };

  const createCall = async (otherUserId: string) => {
    if (!currentUserId) return;
    const peerConnection = initPC();
    
    const callDocRef = doc(collection(db, 'calls'));
    currentCallId.current = callDocRef.id;
    const offerCandidates = collection(callDocRef, 'callerCandidates');
    const answerCandidates = collection(callDocRef, 'calleeCandidates');

    peerConnection.onicecandidate = (event) => {
      if (event.candidate) {
        addDoc(offerCandidates, event.candidate.toJSON());
      }
    };

    const offerDescription = await peerConnection.createOffer();
    await peerConnection.setLocalDescription(offerDescription);
    
    const offer = {
      sdp: offerDescription.sdp,
      type: offerDescription.type,
    };

    await setDoc(callDocRef, {
      callerId: currentUserId,
      calleeId: otherUserId,
      offer
    });

    unsubscribeCall.current = onSnapshot(callDocRef, (snapshot) => {
      const data = snapshot.data();
      if (!peerConnection.currentRemoteDescription && data?.answer) {
        const answerDescription = new RTCSessionDescription(data.answer);
        peerConnection.setRemoteDescription(answerDescription);
      }
    });

    unsubscribeCandidates.current = onSnapshot(answerCandidates, (snapshot) => {
      snapshot.docChanges().forEach((change) => {
        if (change.type === 'added') {
          const candidate = new RTCIceCandidate(change.doc.data());
          peerConnection.addIceCandidate(candidate);
        }
      });
    });

    const userDoc = await getDoc(doc(db, 'users', otherUserId));
    setMatchedUser(userDoc.data());
    setIsSearching(false);
    setIsCalling(true);
  };

  const joinCall = async (callId: string, otherUserId: string) => {
    if (!currentUserId) return;
    const peerConnection = initPC();
    currentCallId.current = callId;

    const callDocRef = doc(db, 'calls', callId);
    const offerCandidates = collection(callDocRef, 'callerCandidates');
    const answerCandidates = collection(callDocRef, 'calleeCandidates');

    peerConnection.onicecandidate = (event) => {
      if (event.candidate) {
        addDoc(answerCandidates, event.candidate.toJSON());
      }
    };

    const callData = (await getDoc(callDocRef)).data();
    if (callData?.offer) {
      const offerDescription = new RTCSessionDescription(callData.offer);
      await peerConnection.setRemoteDescription(offerDescription);

      const answerDescription = await peerConnection.createAnswer();
      await peerConnection.setLocalDescription(answerDescription);

      const answer = {
        type: answerDescription.type,
        sdp: answerDescription.sdp,
      };

      await updateDoc(callDocRef, { answer });
    }

    unsubscribeCandidates.current = onSnapshot(offerCandidates, (snapshot) => {
      snapshot.docChanges().forEach((change) => {
        if (change.type === 'added') {
          const candidate = new RTCIceCandidate(change.doc.data());
          peerConnection.addIceCandidate(candidate);
        }
      });
    });

    const userDoc = await getDoc(doc(db, 'users', otherUserId));
    setMatchedUser(userDoc.data());
    setIsSearching(false);
    setIsCalling(true);
  };

  const startRandomCall = async () => {
    if (!currentUserId) return;
    setIsSearching(true);
    setMatchedUser(null);
    setRemoteStream(null);
    
    try {
      // Remove self from matchmaking if already there
      await deleteDoc(doc(db, 'matchmaking', currentUserId));
      
      const matchmakingRef = collection(db, 'matchmaking');
      const snapshot = await getDocs(matchmakingRef);
      
      let foundMatch = null;
      for (const d of snapshot.docs) {
        if (d.id !== currentUserId) {
          foundMatch = d.id;
          break;
        }
      }

      if (foundMatch) {
        // We are caller
        await deleteDoc(doc(db, 'matchmaking', foundMatch));
        await createCall(foundMatch);
      } else {
        // We are callee
        await setDoc(doc(db, 'matchmaking', currentUserId), { timestamp: serverTimestamp() });
        
        unsubscribeCall.current = onSnapshot(collection(db, 'calls'), (callsSnapshot) => {
          callsSnapshot.docChanges().forEach((change) => {
            if (change.type === 'added') {
              const data = change.doc.data();
              if (data.calleeId === currentUserId) {
                if (unsubscribeCall.current) unsubscribeCall.current();
                joinCall(change.doc.id, data.callerId);
              }
            }
          });
        });
      }
    } catch (err) {
      console.error("Matchmaking error:", err);
      setIsSearching(false);
    }
  };

  const endCall = async () => {
    if (unsubscribeCall.current) unsubscribeCall.current();
    if (unsubscribeCandidates.current) unsubscribeCandidates.current();
    
    if (pc.current) {
      pc.current.close();
      pc.current = null;
    }
    
    if (currentCallId.current) {
      try {
        await deleteDoc(doc(db, 'calls', currentCallId.current));
      } catch (err) {}
      currentCallId.current = null;
    }
    
    if (currentUserId) {
      try {
        await deleteDoc(doc(db, 'matchmaking', currentUserId));
      } catch (err) {}
    }
    
    setIsCalling(false);
    setIsSearching(false);
    setMatchedUser(null);
    setRemoteStream(null);
  };

  if (usersLoading || profileLoading) {
    return (
      <div className="relative w-full h-full bg-zinc-950 flex flex-col items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-amber-500"></div>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full bg-zinc-950 flex flex-col items-center justify-center overflow-hidden">
      
      {/* Remote Video Area */}
      {isCalling && matchedUser ? (
        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="absolute inset-0 z-0 bg-zinc-900"
        >
          {remoteStream ? (
            <video 
              ref={remoteVideoRef}
              autoPlay 
              playsInline
              className="w-full h-full object-cover blur-md grayscale transition-all duration-1000"
            />
          ) : (
            <div className="w-full h-full bg-zinc-900 flex items-center justify-center">
              <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-amber-500"></div>
            </div>
          )}
          
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
            {!remoteStream && (
              <>
                <div className="w-32 h-32 rounded-full border border-zinc-700 bg-zinc-900/50 backdrop-blur-md flex items-center justify-center mb-4">
                  <UserIcon size={48} className="text-zinc-600" />
                </div>
                <span className="text-zinc-400 font-bold tracking-widest text-sm uppercase">Connecting...</span>
              </>
            )}
          </div>
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-black/40" />
          
          <div className="absolute top-6 left-6 z-10 flex items-center gap-3">
            <div className="flex flex-col">
              <span className="text-zinc-100 font-bold text-xl drop-shadow-lg">{matchedUser.name}</span>
              <span className="text-amber-500 text-sm font-medium drop-shadow-md">Encrypted Call</span>
            </div>
          </div>
        </motion.div>
      ) : isSearching ? (
        <div className="absolute inset-0 z-0 flex flex-col items-center justify-center bg-zinc-950">
          <motion.div 
            animate={{ scale: [1, 1.2, 1], opacity: [0.5, 1, 0.5] }}
            transition={{ repeat: Infinity, duration: 1.5 }}
            className="w-32 h-32 rounded-full border-4 border-amber-500/30 flex items-center justify-center mb-6"
          >
            <div className="w-24 h-24 rounded-full bg-amber-500/20" />
          </motion.div>
          <p className="text-amber-500 font-medium animate-pulse tracking-wide">Searching for a match...</p>
          <button 
            onClick={endCall}
            className="mt-8 px-6 py-2 bg-zinc-800 text-zinc-300 font-bold rounded-full hover:bg-zinc-700 transition-colors"
          >
            Cancel
          </button>
        </div>
      ) : (
        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="absolute inset-0 z-0 flex flex-col items-center justify-center p-6 text-center"
        >
          <div className="w-24 h-24 rounded-full bg-zinc-900 border border-zinc-800 flex items-center justify-center mb-6 shadow-xl">
            <Video className="w-10 h-10 text-amber-500" />
          </div>
          <h2 className="text-2xl font-bold text-zinc-100 mb-3 tracking-tight">Secret Match</h2>
          <p className="text-zinc-500 mb-8 max-w-[260px] text-sm leading-relaxed">
            Connect anonymously via video. Faces are blurred until you both agree to reveal.
          </p>
          
          {mediaError && (
            <div className="bg-red-500/10 border border-red-500/30 text-red-400 p-4 rounded-xl mb-6 max-w-xs text-sm font-medium">
              <p className="font-bold mb-1">Camera/Mic Access Denied</p>
              <p>{mediaError}</p>
              <p className="mt-2 text-xs opacity-80">Please check your browser permissions to enable video calling.</p>
            </div>
          )}
          
          <button 
            onClick={startRandomCall}
            disabled={!!mediaError}
            className="px-8 py-4 bg-gradient-to-r from-amber-500 to-orange-500 text-black font-bold rounded-full shadow-[0_0_20px_rgba(245,158,11,0.3)] hover:shadow-[0_0_30px_rgba(245,158,11,0.5)] hover:scale-105 transition-all active:scale-95 disabled:opacity-50 disabled:pointer-events-none mb-6"
          >
            Start Matching
          </button>
          
          <div className="flex bg-zinc-900 border border-zinc-800 rounded-full p-1 shadow-inner">
            <button
              onClick={() => setUseFilters(false)}
              className={`flex items-center gap-2 px-4 py-2 rounded-full text-xs font-bold uppercase tracking-widest transition-colors ${
                !useFilters ? 'bg-amber-500 text-black shadow' : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              <Shuffle size={14} />
              Random
            </button>
            <button
              onClick={() => setUseFilters(true)}
              className={`flex items-center gap-2 px-4 py-2 rounded-full text-xs font-bold uppercase tracking-widest transition-colors ${
                useFilters ? 'bg-amber-500 text-black shadow' : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              <Filter size={14} />
              Filtered
            </button>
          </div>
        </motion.div>
      )}

      {/* Local Video Picture-in-Picture */}
      <div className={`absolute bottom-28 right-4 w-28 h-40 bg-zinc-800 rounded-xl overflow-hidden shadow-2xl border border-zinc-700 z-20 transition-all duration-500 ${isCalling || isSearching ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10 pointer-events-none'}`}>
        <div className="absolute top-2 left-2 z-30 bg-black/50 backdrop-blur rounded px-1.5 py-0.5">
          <span className="text-[8px] font-bold text-zinc-300 uppercase tracking-widest">You</span>
        </div>
        <video 
          ref={localVideoRef} 
          autoPlay 
          playsInline 
          muted 
          className={`w-full h-full object-cover scale-x-[-1] blur-md grayscale opacity-70 ${isVideoOff ? 'hidden' : 'block'}`}
        />
        {isVideoOff && (
          <div className="w-full h-full flex items-center justify-center bg-zinc-800">
            <UserIcon className="w-10 h-10 text-zinc-500" />
          </div>
        )}
      </div>

      {/* Call Controls */}
      {isCalling && (
        <motion.div 
          initial={{ opacity: 0, y: 50 }}
          animate={{ opacity: 1, y: 0 }}
          className="absolute bottom-6 left-0 right-0 flex items-center justify-center gap-6 z-30"
        >
          <button 
            onClick={() => setIsMuted(!isMuted)}
            className={`w-14 h-14 rounded-full flex items-center justify-center transition-colors shadow-lg ${isMuted ? 'bg-zinc-100 text-black' : 'bg-zinc-800/80 backdrop-blur-md text-zinc-100 border border-zinc-700/50 hover:bg-zinc-700'}`}
          >
            {isMuted ? <MicOff size={24} /> : <Mic size={24} />}
          </button>
          
          <button 
            onClick={endCall}
            className="w-16 h-16 rounded-full bg-red-500 text-white flex items-center justify-center hover:bg-red-600 transition-colors shadow-[0_0_15px_rgba(239,68,68,0.4)]"
          >
            <PhoneOff size={28} />
          </button>
          
          <button 
            onClick={() => setIsVideoOff(!isVideoOff)}
            className={`w-14 h-14 rounded-full flex items-center justify-center transition-colors shadow-lg ${isVideoOff ? 'bg-zinc-100 text-black' : 'bg-zinc-800/80 backdrop-blur-md text-zinc-100 border border-zinc-700/50 hover:bg-zinc-700'}`}
          >
            {isVideoOff ? <VideoOff size={24} /> : <Video size={24} />}
          </button>
        </motion.div>
      )}
    </div>
  );
}
