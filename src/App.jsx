import React, { useEffect, useRef, useState } from 'react';
import * as tf from '@tensorflow/tfjs';
import * as mobilenet from '@tensorflow-models/mobilenet';
import {
  Camera, RefreshCw, Volume2, VolumeX, Leaf, Recycle,
  Trash2, Settings, Wifi, WifiOff, CheckCircle2, Sparkles
} from 'lucide-react';

const BIO_KEYWORDS = [
  'banana', 'apple', 'orange', 'lemon', 'pineapple', 'strawberry', 'mango',
  'vegetable', 'broccoli', 'carrot', 'cabbage', 'potato', 'tomato', 'onion',
  'garlic', 'ginger', 'root', 'corn', 'mushroom', 'bread', 'pizza', 'burger',
  'rice', 'meat', 'chicken', 'fish', 'egg', 'leaf', 'flower', 'plant', 'wood',
  'paper', 'cardboard', 'carton', 'tissue', 'napkin', 'envelope', 'book', 'food',
  'fruit', 'peel', 'seed', 'bean', 'nut', 'squash', 'cucumber', 'pepper'
];

const NON_BIO_KEYWORDS = [
  'bottle', 'water bottle', 'pill bottle', 'plastic', 'bag', 'cup', 'can',
  'tin', 'soda', 'beer', 'glass', 'jar', 'mug', 'plate', 'bowl', 'fork',
  'spoon', 'knife', 'pen', 'pencil', 'phone', 'mouse', 'keyboard', 'battery',
  'wrapper', 'packet', 'tube', 'container', 'bucket', 'pail', 'shoe', 'sandal',
  'cloth', 'shirt', 'towel', 'mask', 'styrofoam', 'foil', 'metal', 'wire', 'canister'
];

export default function App() {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);

  const [apiKey, setApiKey] = useState(() => localStorage.getItem('gemini_api_key') || '');
  const [showSettings, setShowSettings] = useState(false);
  const [tempKey, setTempKey] = useState('');

  const [offlineModel, setOfflineModel] = useState(null);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [cameraError, setCameraError] = useState('');
  const [result, setResult] = useState(null);
  const [scanning, setScanning] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [facingMode, setFacingMode] = useState('environment');
  const [counts, setCounts] = useState({ nabubulok: 0, diNabubulok: 0 });

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    async function loadBackupModel() {
      try {
        await tf.ready();
        const loaded = await mobilenet.load({ version: 2, alpha: 1.0 });
        setOfflineModel(loaded);
      } catch (e) {
        console.warn('Offline model backup skipped:', e);
      }
    }
    loadBackupModel();
  }, []);

  useEffect(() => {
    let stream = null;
    async function startCamera() {
      setCameraError('');
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false
        });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      } catch (err) {
        setCameraError('Hindi mabuksan ang camera. I-allow ang Camera permission sa browser.');
      }
    }
    startCamera();
    return () => {
      if (stream) stream.getTracks().forEach((t) => t.stop());
    };
  }, [facingMode]);

  const speakResult = (text) => {
    if (!voiceEnabled || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'tl-PH';
    utterance.rate = 1.05;
    window.speechSynthesis.speak(utterance);
  };

  const captureFrameBase64 = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return null;

    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
    return dataUrl.split(',')[1];
  };

  const scanWithGemini = async (base64Image) => {
    const cleanKey = apiKey.trim();
    const prompt = `Suriin ang bagay o basura na nasa gitna ng image na ito.
Tukuyin kung ito ay NABUBULOK (Biodegradable: pagkain, gulay, prutas, luya, balat, dahon, papel, karton, tirang ulam, kahoy) o DI-NABUBULOK (Non-Biodegradable: plastic, bote, lata, styrofoam, wrapper, salamin, metal, tela, diaper, electronics).
Sumagot GAMIT LAMANG ang valid JSON format na ito (walang markdown):
{
  "category": "NABUBULOK" o "DI-NABUBULOK",
  "item_name": "Pangalan ng bagay sa Tagalog/English (hal. Luya / Ginger)",
  "reason": "Maikling paliwanag sa Tagalog kung bakit (1 sentence)"
}`;

    const payload = {
      contents: [
        {
          parts: [
            { text: prompt },
            { inline_data: { mime_type: 'image/jpeg', data: base64Image } }
          ]
        }
      ],
      generationConfig: {
        temperature: 0.1,
        responseMimeType: 'application/json'
      }
    };

    // Subukan muna gamit ang x-goog-api-key header (compatible sa bagong AI Studio keys)
    let response = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': cleanKey
        },
        body: JSON.stringify(payload)
      }
    );

    // Fallback sa query param kung kailangan
    if (!response.ok) {
      response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(cleanKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        }
      );
    }

    const data = await response.json();

    if (!response.ok) {
      const apiMsg = data?.error?.message || `HTTP ${response.status}`;
      throw new Error(apiMsg);
    }

    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
    const parsed = JSON.parse(rawText);

    const isBio = parsed.category?.toUpperCase() === 'NABUBULOK';
    return {
      type: isBio ? 'NABUBULOK' : 'DI-NABUBULOK',
      title: isBio ? '🟢 NABUBULOK (Biodegradable)' : '🔵 DI-NABUBULOK (Non-Biodegradable)',
      sack: isBio ? 'Ilagay sa SAKO NG NABUBULOK (Berde)' : 'Ilagay sa SAKO NG DI-NABUBULOK (Asul)',
      detected: parsed.item_name || 'Basura',
      reason: parsed.reason || '',
      mode: 'Online AI Vision'
    };
  };

  const scanOfflineBackup = async () => {
    if (!offlineModel || !videoRef.current) {
      throw new Error('Walang internet at hindi pa ready ang offline backup.');
    }
    const predictions = await offlineModel.classify(videoRef.current);
    const top = predictions[0];
    const label = (top?.className || '').toLowerCase();
    const isBio = BIO_KEYWORDS.some((kw) => label.includes(kw));
    const isNonBio = NON_BIO_KEYWORDS.some((kw) => label.includes(kw));

    const finalBio = isBio && !isNonBio;
    return {
      type: finalBio ? 'NABUBULOK' : 'DI-NABUBULOK',
      title: finalBio ? '🟢 NABUBULOK (Offline Backup)' : '🔵 DI-NABUBULOK (Offline Backup)',
      sack: finalBio ? 'Ilagay sa SAKO NG NABUBULOK (Berde)' : 'Ilagay sa SAKO NG DI-NABUBULOK (Asul)',
      detected: top?.className?.split(',')[0] || 'Hindi sigurado',
      reason: 'Naka-offline mode ka ngayon (mas accurate kapag online).',
      mode: 'Offline Backup'
    };
  };

  const handleScan = async () => {
    if (!videoRef.current || scanning) return;
    setScanning(true);

    try {
      let classification;
      if (isOnline && apiKey.trim()) {
        const base64Img = captureFrameBase64();
        classification = await scanWithGemini(base64Img);
      } else {
        classification = await scanOfflineBackup();
      }

      setResult(classification);

      if (classification.type === 'NABUBULOK') {
        setCounts((prev) => ({ ...prev, nabubulok: prev.nabubulok + 1 }));
        speakResult(`Nabubulok. ${classification.detected}. Ilagay sa sako ng nabubulok.`);
      } else {
        setCounts((prev) => ({ ...prev, diNabubulok: prev.diNabubulok + 1 }));
        speakResult(`Di-nabubulok. ${classification.detected}. Ilagay sa sako ng di-nabubulok.`);
      }
    } catch (err) {
      console.error(err);
      alert(`API Error: ${err.message}`);
    } finally {
      setScanning(false);
    }
  };

  const saveApiKey = () => {
    localStorage.setItem('gemini_api_key', tempKey.trim());
    setApiKey(tempKey.trim());
    setShowSettings(false);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col items-center p-4">
      <canvas ref={canvasRef} className="hidden" />

      <header className="w-full max-w-md flex items-center justify-between py-2 mb-3">
        <div className="flex items-center gap-2">
          <Trash2 className="w-6 h-6 text-emerald-400" />
          <div>
            <h1 className="text-lg font-bold leading-none">AI Basura Scanner</h1>
            <span className="text-[11px] flex items-center gap-1 mt-1 text-slate-400">
              {isOnline && apiKey ? (
                <><Wifi className="w-3 h-3 text-emerald-400" /> Online High-Accuracy AI</>
              ) : (
                <><WifiOff className="w-3 h-3 text-amber-400" /> Offline Backup Mode</>
              )}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setVoiceEnabled(!voiceEnabled)}
            className="p-2 rounded-full bg-slate-800 hover:bg-slate-700"
            title="Voice Alert"
          >
            {voiceEnabled ? <Volume2 className="w-5 h-5 text-emerald-400" /> : <VolumeX className="w-5 h-5 text-slate-400" />}
          </button>
          <button
            onClick={() => setFacingMode((p) => (p === 'environment' ? 'user' : 'environment'))}
            className="p-2 rounded-full bg-slate-800 hover:bg-slate-700"
            title="Switch Camera"
          >
            <RefreshCw className="w-5 h-5 text-sky-400" />
          </button>
          <button
            onClick={() => {
              setTempKey(apiKey);
              setShowSettings(true);
            }}
            className={`p-2 rounded-full ${!apiKey ? 'bg-amber-500 text-slate-950 animate-pulse' : 'bg-slate-800 hover:bg-slate-700'}`}
            title="API Key Settings"
          >
            <Settings className="w-5 h-5" />
          </button>
        </div>
      </header>

      {!apiKey && (
        <button
          onClick={() => {
            setTempKey('');
            setShowSettings(true);
          }}
          className="w-full max-w-md mb-3 p-2.5 rounded-xl bg-amber-500/20 border border-amber-500/50 text-amber-200 text-xs text-left flex items-center justify-between"
        >
          <span>⚠️ I-tap ito para ilagay ang Gemini API Key para sa 99% accuracy!</span>
          <span className="font-bold underline ml-2">Setup</span>
        </button>
      )}

      <div className="w-full max-w-md grid grid-cols-2 gap-3 mb-4">
        <div className="bg-emerald-950/60 border border-emerald-700/50 rounded-xl p-3 flex items-center justify-between">
          <div>
            <p className="text-xs text-emerald-300">Nabubulok</p>
            <p className="text-2xl font-extrabold text-emerald-400">{counts.nabubulok}</p>
          </div>
          <Leaf className="w-7 h-7 text-emerald-400 opacity-80" />
        </div>
        <div className="bg-sky-950/60 border border-sky-700/50 rounded-xl p-3 flex items-center justify-between">
          <div>
            <p className="text-xs text-sky-300">Di-Nabubulok</p>
            <p className="text-2xl font-extrabold text-sky-400">{counts.diNabubulok}</p>
          </div>
          <Recycle className="w-7 h-7 text-sky-400 opacity-80" />
        </div>
      </div>

      <div className="relative w-full max-w-md aspect-[3/4] bg-slate-900 rounded-2xl overflow-hidden border-2 border-slate-800 shadow-xl">
        <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />

        <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
          <div className="w-56 h-56 border-2 border-dashed border-white/60 rounded-2xl" />
        </div>

        {cameraError && (
          <div className="absolute inset-0 bg-red-950/90 flex items-center justify-center p-6 text-center">
            <p className="text-sm font-medium text-red-200">{cameraError}</p>
          </div>
        )}

        {result && (
          <div
            className={`absolute bottom-3 left-3 right-3 p-4 rounded-xl shadow-lg border backdrop-blur-md transition-all ${
              result.type === 'NABUBULOK'
                ? 'bg-emerald-950/90 border-emerald-400 text-white'
                : 'bg-sky-950/90 border-sky-400 text-white'
            }`}
          >
            <div className="flex items-center justify-between">
              <p className="text-lg font-black tracking-wide">{result.title}</p>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/15 font-semibold flex items-center gap-1">
                <Sparkles className="w-3 h-3" /> {result.mode}
              </span>
            </div>
            <p className="text-sm font-bold mt-1">{result.sack}</p>
            <p className="text-xs mt-2 text-slate-200">
              <span className="font-bold text-white">Nakita:</span> {result.detected}
            </p>
            {result.reason && (
              <p className="text-xs mt-1 opacity-90 italic">"{result.reason}"</p>
            )}
          </div>
        )}
      </div>

      <button
        onClick={handleScan}
        disabled={scanning || !!cameraError}
        className="w-full max-w-md mt-4 py-4 rounded-2xl bg-emerald-500 hover:bg-emerald-400 active:scale-[0.99] disabled:bg-slate-700 disabled:text-slate-400 text-slate-950 font-extrabold text-lg flex items-center justify-center gap-2 shadow-lg transition"
      >
        <Camera className="w-6 h-6" />
        {scanning ? 'Sinusuri ng AI...' : 'I-SCAN ANG BASURA'}
      </button>

      {showSettings && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl p-5 w-full max-w-sm">
            <h2 className="text-lg font-bold mb-1">Gemini AI Vision Setup</h2>
            <p className="text-xs text-slate-400 mb-3">
              I-paste ang free API key mula sa <b>aistudio.google.com</b>. Naka-save lang ito sa phone mo.
            </p>
            <input
              type="text"
              value={tempKey}
              onChange={(e) => setTempKey(e.target.value)}
              placeholder="I-paste ang API Key dito..."
              className="w-full p-3 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white mb-4 focus:outline-none focus:border-emerald-400"
            />
            <div className="flex gap-2">
              <button
                onClick={() => setShowSettings(false)}
                className="flex-1 py-2.5 rounded-xl bg-slate-800 text-sm font-semibold"
              >
                Cancel
              </button>
              <button
                onClick={saveApiKey}
                className="flex-1 py-2.5 rounded-xl bg-emerald-500 text-slate-950 text-sm font-bold flex items-center justify-center gap-1"
              >
                <CheckCircle2 className="w-4 h-4" /> I-Save
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}