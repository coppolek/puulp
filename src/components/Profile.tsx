import { Settings, RefreshCw, Save, LogOut } from 'lucide-react';
import { motion } from 'motion/react';
import { useState, useEffect } from 'react';
import { useProfile } from '../hooks/useProfile';
import { auth } from '../firebase';
import { signOut } from 'firebase/auth';

export function Profile({ currentUserId }: { currentUserId?: string }) {
  const { profile, loading, updateProfile } = useProfile(currentUserId);
  const [seed, setSeed] = useState('');
  const [name, setName] = useState('');
  const [about, setAbout] = useState('');
  const [gender, setGender] = useState('other');
  const [lookingFor, setLookingFor] = useState('both');
  const [maxDistance, setMaxDistance] = useState<number>(50);
  const [interests, setInterests] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const AVAILABLE_INTERESTS = [
    'Music', 'Movies', 'Sports', 'Gaming', 'Travel', 'Reading', 'Art', 'Fitness', 'Cooking', 'Photography', 'Dancing', 'Outdoors'
  ];

  useEffect(() => {
    if (profile) {
      setSeed(profile.seed);
      setName(profile.name);
      setAbout(profile.about);
      setGender(profile.gender || 'other');
      setLookingFor(profile.lookingFor || 'both');
      setMaxDistance(profile.maxDistance || 50);
      setInterests(profile.interests || []);
    }
  }, [profile]);

  const generateNewAvatar = () => {
    setSeed(Math.random().toString(36).substring(7));
  };

  const handleSave = async () => {
    setSaving(true);
    await updateProfile({
      seed,
      name,
      about,
      gender,
      lookingFor,
      maxDistance,
      interests
    });
    setSaving(false);
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
    } catch (err) {
      console.error('Failed to log out', err);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col h-full bg-zinc-950 p-4 overflow-y-auto items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-amber-500"></div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-zinc-950 p-4 overflow-y-auto">
      <div className="flex justify-between items-center mb-8">
        <h2 className="text-xl font-bold text-zinc-100 tracking-tight">My Profile</h2>
        <button onClick={handleLogout} className="text-zinc-500 hover:text-red-500 transition-colors" title="Logout">
          <LogOut size={24} />
        </button>
      </div>

      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col items-center"
      >
        <div className="relative mb-4">
          <div className="w-32 h-32 rounded-full overflow-hidden border-4 border-zinc-800 shadow-xl bg-zinc-900 relative">
            <img 
              src={`https://api.dicebear.com/9.x/shapes/svg?seed=${seed}&backgroundColor=18181b`}
              alt="My Profile" 
              className="w-full h-full object-cover"
            />
          </div>
          <button 
            onClick={generateNewAvatar}
            className="absolute bottom-0 right-0 w-10 h-10 bg-amber-500 rounded-full flex items-center justify-center text-black hover:bg-amber-400 transition-colors shadow-lg"
          >
            <RefreshCw size={18} />
          </button>
        </div>

        <input 
          type="text" 
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="text-2xl font-bold text-zinc-100 mb-1 bg-transparent border-b border-zinc-800 text-center focus:outline-none focus:border-amber-500"
        />
        <p className="text-zinc-500 text-sm mb-6 font-medium">Discreet • Nearby</p>

        <div className="w-full bg-zinc-900 rounded-2xl p-4 mb-4 border border-zinc-800/50 flex flex-col gap-4">
          <div>
            <h4 className="text-sm font-bold text-zinc-300 mb-2 uppercase tracking-wider">About Me</h4>
            <textarea 
              value={about}
              onChange={(e) => setAbout(e.target.value)}
              className="w-full text-sm text-zinc-400 leading-relaxed bg-zinc-950 rounded-xl p-3 border border-zinc-800 focus:outline-none focus:border-amber-500 resize-none h-24"
            />
          </div>
          
          <div className="flex gap-4">
            <div className="flex-1">
              <h4 className="text-sm font-bold text-zinc-300 mb-2 uppercase tracking-wider">Gender</h4>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:border-amber-500 transition-colors appearance-none"
              >
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div className="flex-1">
              <h4 className="text-sm font-bold text-zinc-300 mb-2 uppercase tracking-wider">Looking For</h4>
              <select
                value={lookingFor}
                onChange={(e) => setLookingFor(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:border-amber-500 transition-colors appearance-none"
              >
                <option value="males">Men</option>
                <option value="females">Women</option>
                <option value="both">Both</option>
              </select>
            </div>
          </div>

          <div>
            <h4 className="text-sm font-bold text-zinc-300 mb-2 mt-2 uppercase tracking-wider">Interests</h4>
            <div className="flex flex-wrap gap-2">
              {AVAILABLE_INTERESTS.map(interest => (
                <button
                  key={interest}
                  onClick={() => {
                    if (interests.includes(interest)) {
                      setInterests(interests.filter(i => i !== interest));
                    } else if (interests.length < 5) {
                      setInterests([...interests, interest]);
                    }
                  }}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors ${
                    interests.includes(interest)
                      ? 'bg-amber-500 text-black shadow-md'
                      : 'bg-zinc-950 border border-zinc-800 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {interest}
                </button>
              ))}
            </div>
            <p className="text-[10px] text-zinc-500 mt-2 font-medium">Select up to 5 interests</p>
          </div>

          <div>
            <div className="flex justify-between items-center mb-2 mt-2">
              <h4 className="text-sm font-bold text-zinc-300 uppercase tracking-wider">Maximum Distance</h4>
              <span className="text-sm font-bold text-amber-500">{maxDistance} km</span>
            </div>
            <input
              type="range"
              min="1"
              max="100"
              value={maxDistance}
              onChange={(e) => setMaxDistance(parseInt(e.target.value))}
              className="w-full accent-amber-500"
            />
            <div className="flex justify-between text-[10px] text-zinc-500 mt-1 font-medium">
              <span>1 km</span>
              <span>100 km</span>
            </div>
          </div>
        </div>

        <button 
          onClick={handleSave}
          disabled={saving}
          className="w-full py-4 rounded-xl bg-amber-500 text-black font-bold flex items-center justify-center gap-2 hover:bg-amber-400 transition-colors disabled:opacity-50"
        >
          {saving ? 'Saving...' : (
            <>
              <Save size={20} /> Save Changes
            </>
          )}
        </button>
      </motion.div>
    </div>
  );
}
